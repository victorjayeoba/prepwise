import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { withAuth } from "@/lib/auth-guard";
import { finalizeSession } from "@/lib/finalize-session";
import { InterviewSession } from "@/lib/models/interview-session";

export const dynamic = "force-dynamic";

export async function POST(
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

    if (session.status !== "active") {
      return NextResponse.json(
        { error: "Session is already ended" },
        { status: 400 }
      );
    }

    // Writes the dashboard row only if at least one question was answered.
    const { overallScore, totalQuestions, answeredQuestions, durationMinutes, status } =
      await finalizeSession(session);

    return NextResponse.json({
      summary: { overallScore, totalQuestions, answeredQuestions, durationMinutes, status },
    });
  } catch (error) {
    console.error("End session error:", error);
    return NextResponse.json(
      { error: "Failed to end session" },
      { status: 500 }
    );
  }
}
