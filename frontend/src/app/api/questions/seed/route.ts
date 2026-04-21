import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth-guard";
import { Question } from "@/lib/models/question";
import { transformSheet } from "@/lib/questions/transform-sheet";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const questions = await transformSheet();

    if (questions.length === 0) {
      return NextResponse.json(
        { error: "No questions found in the source" },
        { status: 400 }
      );
    }

    // Clear existing questions and re-seed
    await Question.deleteMany({});
    const inserted = await Question.insertMany(questions);

    return NextResponse.json({
      success: true,
      count: inserted.length,
    });
  } catch (error) {
    console.error("Seed questions error:", error);
    return NextResponse.json(
      { error: "Failed to seed questions" },
      { status: 500 }
    );
  }
}
