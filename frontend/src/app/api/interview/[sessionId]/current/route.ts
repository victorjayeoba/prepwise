import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { withAuth } from "@/lib/auth-guard";
import { InterviewSession } from "@/lib/models/interview-session";
import { Question } from "@/lib/models/question";
import { User } from "@/lib/models/user";
import { generateGuidance } from "@/lib/evaluate-answer";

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

    if (session.status !== "active") {
      return NextResponse.json(
        { error: "Session is no longer active", status: session.status },
        { status: 400 }
      );
    }

    if (session.currentIndex >= session.questionIds.length) {
      return NextResponse.json(
        { error: "All questions have been answered", status: "completed" },
        { status: 400 }
      );
    }

    const questionId = session.questionIds[session.currentIndex];
    const question = await Question.findById(questionId);

    if (!question) {
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404 }
      );
    }

    // Auto-generate guidance if missing, then cache it in the DB
    if (!question.lookingFor || question.pointsToCover.length === 0) {
      const guidance = await generateGuidance(
        question.question,
        question.competency,
        question.category
      );
      if (guidance.lookingFor) question.lookingFor = guidance.lookingFor;
      if (guidance.pointsToCover.length > 0) question.pointsToCover = guidance.pointsToCover;
      await question.save();
    }

    // Get user's first name for personalized coaching
    const user = await User.findById(auth.userId).select("firstName").lean();

    return NextResponse.json({
      question: {
        id: question._id.toString(),
        text: question.question,
        category: question.category,
        competency: question.competency,
        lookingFor: question.lookingFor,
        pointsToCover: question.pointsToCover,
      },
      questionIndex: session.currentIndex,
      progress: {
        current: session.currentIndex + 1,
        total: session.questionIds.length,
      },
      userName: (user as { firstName?: string })?.firstName || "",
      status: session.status,
    });
  } catch (error) {
    console.error("Get current question error:", error);
    return NextResponse.json(
      { error: "Failed to get current question" },
      { status: 500 }
    );
  }
}
