import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/auth-guard";
import { Question } from "@/lib/models/question";
import { InterviewSession } from "@/lib/models/interview-session";
import { selectQuestions } from "@/lib/questions/question-selector";

export const dynamic = "force-dynamic";

const startSchema = z.object({
  categories: z
    .array(z.enum(["technical", "behavioural", "product", "introduction"]))
    .min(1, "Select at least one category"),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  questionCount: z.number().int().min(1).max(10),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = startSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }

    const { categories, difficulty, questionCount } = parsed.data;

    // Fetch all questions matching criteria
    const allQuestions = await Question.find({
      category: { $in: categories },
      difficulty,
    });

    if (allQuestions.length === 0) {
      return NextResponse.json(
        { error: "No questions found for the selected criteria. Please seed questions first." },
        { status: 404 }
      );
    }

    // Select balanced questions
    const selected = selectQuestions(allQuestions, {
      categories,
      difficulty,
      count: questionCount,
    });

    // Create session with empty answer stubs
    const session = await InterviewSession.create({
      userId: auth.userId,
      difficulty,
      categories,
      questionIds: selected.map((q) => q._id),
      currentIndex: 0,
      answers: selected.map((q) => ({
        questionId: q._id,
        transcript: "",
        score: null,
        strengths: [],
        improvements: [],
        sampleAnswer: "",
        answeredAt: null,
      })),
      status: "active",
      startedAt: new Date(),
    });

    return NextResponse.json(
      { sessionId: session._id.toString() },
      { status: 201 }
    );
  } catch (error) {
    console.error("Start interview error:", error);
    return NextResponse.json(
      { error: "Failed to start interview session" },
      { status: 500 }
    );
  }
}
