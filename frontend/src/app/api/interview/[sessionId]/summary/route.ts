import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { withAuth } from "@/lib/auth-guard";
import { InterviewSession } from "@/lib/models/interview-session";
import { Question } from "@/lib/models/question";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const { sessionId } = await params;
    if (!isValidObjectId(sessionId)) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const session = await InterviewSession.findOne({
      _id: sessionId,
      userId: auth.userId,
    });

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Fetch all questions for this session
    const questions = await Question.find({
      _id: { $in: session.questionIds },
    });

    const questionMap = new Map(
      questions.map((q) => [q._id.toString(), q])
    );

    type AnswerDoc = { questionId: { toString(): string }; transcript: string; score: number | null; strengths: string[]; improvements: string[]; sampleAnswer: string; answeredAt: Date | null };
    const answersWithQuestions = (session.answers as AnswerDoc[]).map((answer) => {
      const question = questionMap.get(answer.questionId.toString());
      return {
        question: question
          ? {
              text: question.question,
              category: question.category,
              competency: question.competency,
            }
          : null,
        transcript: answer.transcript,
        score: answer.score,
        strengths: answer.strengths,
        improvements: answer.improvements,
        sampleAnswer: answer.sampleAnswer,
        answeredAt: answer.answeredAt,
      };
    });

    return NextResponse.json({
      sessionId: session._id.toString(),
      status: session.status,
      difficulty: session.difficulty,
      categories: session.categories,
      overallScore: session.overallScore,
      totalQuestions: session.questionIds.length,
      answeredQuestions: (session.answers as AnswerDoc[]).filter((a) => a.answeredAt !== null)
        .length,
      durationMinutes: session.durationMinutes,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      answers: answersWithQuestions,
    });
  } catch (error) {
    console.error("Get summary error:", error);
    return NextResponse.json(
      { error: "Failed to get session summary" },
      { status: 500 }
    );
  }
}
