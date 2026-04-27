import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth-guard";
import { InterviewSession } from "@/lib/models/interview-session";
import { Session } from "@/lib/models/session";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const { sessionId } = await params;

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

    if (session.status !== "active") {
      return NextResponse.json(
        { error: "Session is already ended" },
        { status: 400 }
      );
    }

    const answers = session.answers as { answeredAt: Date | null; score: number | null }[];
    const answeredCount = answers.filter(
      (a) => a.answeredAt !== null
    ).length;

    session.status =
      answeredCount === session.questionIds.length ? "completed" : "abandoned";
    session.completedAt = new Date();
    session.durationMinutes = Math.round(
      (session.completedAt.getTime() - session.startedAt.getTime()) / 60000
    );

    // Calculate overall score from answered questions
    const answeredScores = answers
      .filter((a) => a.score !== null)
      .map((a) => a.score as number);
    session.overallScore =
      answeredScores.length > 0
        ? Math.round(
            answeredScores.reduce((sum: number, s: number) => sum + s, 0) /
              answeredScores.length
          )
        : 0;

    await session.save();

    // Create summary Session record for dashboard
    const primaryCategory = session.categories[0] || "general";
    await Session.create({
      userId: auth.userId,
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

    return NextResponse.json({
      summary: {
        overallScore: session.overallScore,
        totalQuestions: session.questionIds.length,
        answeredQuestions: answeredCount,
        durationMinutes: session.durationMinutes,
        status: session.status,
      },
    });
  } catch (error) {
    console.error("End session error:", error);
    return NextResponse.json(
      { error: "Failed to end session" },
      { status: 500 }
    );
  }
}
