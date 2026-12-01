import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { withAuth } from "@/lib/auth-guard";
import { rateLimit } from "@/lib/rate-limit";
import { finalizeSession } from "@/lib/finalize-session";
import { InterviewSession } from "@/lib/models/interview-session";
import { Question } from "@/lib/models/question";
import {
  streamEvaluateAnswer,
  keywordScore,
  toEvaluationResult,
  type EvaluationResult,
} from "@/lib/evaluate-answer";

export const dynamic = "force-dynamic";

const answerSchema = z.object({
  transcript: z
    .string()
    .min(1, "Answer transcript is required")
    .max(10000, "Answer is too long"),
  questionIndex: z.number().int().min(0),
});

/**
 * Response: pre-stream failures are JSON with a non-2xx status. Otherwise NDJSON:
 * zero or more {"type":"partial","data"} lines, then exactly one terminal line,
 * {"type":"done","data":{evaluation,nextStatus,progress}} or {"type":"error","error"}.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const limited = await rateLimit("answer", auth.userId);
    if (limited) return limited;

    const { sessionId } = await params;
    if (!isValidObjectId(sessionId)) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const parsed = answerSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }
    const { transcript, questionIndex: idx } = parsed.data;

    // Claim the question atomically: a double-submit or retry can't bill twice
    // or land on the wrong question.
    const session = await InterviewSession.findOneAndUpdate(
      {
        _id: sessionId,
        userId: auth.userId,
        status: "active",
        currentIndex: idx,
        [`questionIds.${idx}`]: { $exists: true },
      },
      { $inc: { currentIndex: 1 } },
      { returnDocument: "after" }
    );

    if (!session) {
      const exists = await InterviewSession.exists({ _id: sessionId, userId: auth.userId });
      return exists
        ? NextResponse.json(
            { error: "This question was already answered or the session is no longer active" },
            { status: 409 }
          )
        : NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Hand the question back (e.g. the client left before it was scored).
    const releaseClaim = () =>
      InterviewSession.updateOne(
        { _id: session._id, status: "active", currentIndex: idx + 1 },
        { $inc: { currentIndex: -1 } }
      );

    const question = await Question.findById(session.questionIds[idx]);
    if (!question) {
      await releaseClaim();
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const total = session.questionIds.length;
    const isCompleted = idx + 1 >= total;
    const encoder = new TextEncoder();
    const ac = new AbortController();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        // The client may be gone; a failed write must never change what we save.
        const send = (line: object) => {
          try {
            controller.enqueue(encoder.encode(JSON.stringify(line) + "\n"));
          } catch {}
        };

        let evaluation: EvaluationResult;
        if (!process.env.OPENAI_API_KEY) {
          evaluation = keywordScore(transcript, question.expectedKeywords);
        } else {
          try {
            const result = streamEvaluateAnswer(
              { question: question.question, expectedKeywords: question.expectedKeywords, transcript },
              ac.signal
            );
            for await (const partial of result.partialObjectStream) {
              send({ type: "partial", data: partial });
            }
            if (ac.signal.aborted) throw ac.signal.reason;
            evaluation = toEvaluationResult(await result.object);
          } catch (error) {
            if (ac.signal.aborted) {
              // Client left mid-evaluation: nothing was scored, so let them answer it again.
              await releaseClaim().catch((e) => console.error("Release claim failed:", e));
              return;
            }
            console.error("AI evaluation failed, using keyword scoring:", error);
            evaluation = keywordScore(transcript, question.expectedKeywords);
          }
        }

        try {
          await InterviewSession.updateOne(
            { _id: session._id },
            {
              $set: {
                [`answers.${idx}`]: {
                  questionId: session.questionIds[idx],
                  transcript,
                  score: evaluation.score,
                  strengths: evaluation.strengths,
                  improvements: evaluation.improvements,
                  sampleAnswer: evaluation.sampleAnswer,
                  answeredAt: new Date(),
                },
              },
            }
          );
          if (isCompleted) {
            const fresh = await InterviewSession.findById(session._id);
            if (fresh) await finalizeSession(fresh);
          }
          send({
            type: "done",
            data: {
              evaluation,
              nextStatus: isCompleted ? "completed" : "has_next",
              progress: { current: idx + 1, total },
            },
          });
        } catch (error) {
          console.error("Saving answer failed:", error);
          send({ type: "error", error: "Failed to save your answer" });
        }

        try {
          controller.close();
        } catch {}
      },
      cancel() {
        ac.abort(); // stop the OpenAI call (and its billing) when the client goes away
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-cache",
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
