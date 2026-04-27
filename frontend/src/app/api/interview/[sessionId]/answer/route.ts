import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/auth-guard";
import { InterviewSession } from "@/lib/models/interview-session";
import { Question } from "@/lib/models/question";
import { Session } from "@/lib/models/session";
import {
  streamEvaluateAnswer,
  keywordScore,
  toEvaluationResult,
  type EvaluationResult,
} from "@/lib/evaluate-answer";

export const dynamic = "force-dynamic";

const answerSchema = z.object({
  transcript: z.string().min(1, "Answer transcript is required"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const { sessionId } = await params;

    const session = await InterviewSession.findOne({
      _id: sessionId,
      userId: auth.userId,
      status: "active",
    });

    if (!session) {
      return NextResponse.json(
        { error: "Active session not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = answerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }

    const { transcript } = parsed.data;
    const idx = session.currentIndex;

    if (idx >= session.questionIds.length) {
      return NextResponse.json(
        { error: "All questions already answered" },
        { status: 400 }
      );
    }

    const question = await Question.findById(session.questionIds[idx]);
    if (!question) {
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404 }
      );
    }

    // Pre-compute metadata (we know this before AI runs)
    const nextIndex = idx + 1;
    const isCompleted = nextIndex >= session.questionIds.length;

    // If no API key, fall back to keyword scoring (no streaming)
    if (!process.env.OPENAI_API_KEY) {
      const evaluation = keywordScore(transcript, question.expectedKeywords);
      await saveAnswer(session, idx, transcript, evaluation, isCompleted, auth.userId);

      return NextResponse.json({
        evaluation,
        nextStatus: isCompleted ? "completed" : "has_next",
        progress: { current: nextIndex, total: session.questionIds.length },
      });
    }

    // Stream the AI evaluation via NDJSON
    const result = streamEvaluateAnswer({
      question: question.question,
      expectedKeywords: question.expectedKeywords,
      transcript,
    });

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Stream partial evaluation objects as they build up
          for await (const partial of result.partialObjectStream) {
            controller.enqueue(
              encoder.encode(
                JSON.stringify({ type: "partial", data: partial }) + "\n"
              )
            );
          }

          // Get the final complete object and compute score from sub-scores
          const finalEvaluation = await result.object;
          const evaluation = toEvaluationResult(finalEvaluation);

          // Save to DB
          await saveAnswer(session, idx, transcript, evaluation, isCompleted, auth.userId);

          // Send final message with evaluation + metadata
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "done",
                data: {
                  evaluation,
                  nextStatus: isCompleted ? "completed" : "has_next",
                  progress: {
                    current: nextIndex,
                    total: session.questionIds.length,
                  },
                },
              }) + "\n"
            )
          );

          controller.close();
        } catch (error) {
          console.error("Streaming evaluation failed:", error);

          // Fallback to keyword scoring
          const evaluation = keywordScore(transcript, question.expectedKeywords);
          await saveAnswer(session, idx, transcript, evaluation, isCompleted, auth.userId);

          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "done",
                data: {
                  evaluation,
                  nextStatus: isCompleted ? "completed" : "has_next",
                  progress: {
                    current: nextIndex,
                    total: session.questionIds.length,
                  },
                },
              }) + "\n"
            )
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Submit answer error:", error);
    return NextResponse.json(
      { error: "Failed to submit answer" },
      { status: 500 }
    );
  }
}

// ── Helper: save answer + handle session completion ──────────────────

async function saveAnswer(
  session: any,
  idx: number,
  transcript: string,
  evaluation: EvaluationResult,
  isCompleted: boolean,
  userId: string
) {
  session.answers[idx] = {
    questionId: session.questionIds[idx],
    transcript,
    score: evaluation.score,
    strengths: evaluation.strengths,
    improvements: evaluation.improvements,
    sampleAnswer: evaluation.sampleAnswer,
    answeredAt: new Date(),
  };

  session.currentIndex = idx + 1;

  if (isCompleted) {
    session.status = "completed";
    session.completedAt = new Date();

    const answeredScores = (session.answers as { score: number | null }[])
      .filter((a) => a.score !== null)
      .map((a) => a.score as number);
    session.overallScore =
      answeredScores.length > 0
        ? Math.round(
            answeredScores.reduce((sum: number, s: number) => sum + s, 0) /
              answeredScores.length
          )
        : 0;

    session.durationMinutes = Math.round(
      (session.completedAt.getTime() - session.startedAt.getTime()) / 60000
    );

    const primaryCategory = session.categories[0] || "general";
    await Session.create({
      userId,
      interviewSessionId: session._id,
      type: "practice",
      interviewType: "phone",
      title: `Practice Session - ${session.difficulty}`,
      score: session.overallScore,
      durationMinutes: session.durationMinutes,
      category:
        primaryCategory === "technical" || primaryCategory === "behavioural"
          ? primaryCategory
          : "general",
    });
  }

  await session.save();
}
