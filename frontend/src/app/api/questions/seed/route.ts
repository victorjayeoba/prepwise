import { NextRequest, NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { withAuth } from "@/lib/auth-guard";
import { Question } from "@/lib/models/question";
import { transformSheet } from "@/lib/questions/transform-sheet";

export const dynamic = "force-dynamic";

const sha256 = (s: string) => createHash("sha256").update(s).digest();

/**
 * Admin-only: upsert the question bank from the Google Sheet.
 * curl -X POST <host>/api/questions/seed -H "x-seed-secret: $SEED_SECRET" -H "cookie: token=<your session>"
 */
export async function POST(req: NextRequest) {
  const seedSecret = process.env.SEED_SECRET;
  if (!seedSecret) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // Hash both sides so the constant-time compare also works for different lengths
  const given = req.headers.get("x-seed-secret") ?? "";
  if (!timingSafeEqual(sha256(given), sha256(seedSecret))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const sheetId = process.env.QUESTIONS_SHEET_ID;
    if (!sheetId) {
      return NextResponse.json(
        { error: "QUESTIONS_SHEET_ID is not set; cannot seed questions" },
        { status: 500 }
      );
    }

    const questions = await transformSheet(sheetId);

    if (questions.length === 0) {
      return NextResponse.json(
        { error: "No questions found in the source" },
        { status: 400 }
      );
    }

    // Upsert keyed on the question text so existing _ids (referenced by past
    // interview sessions) survive a re-seed. AI-generated guidance cached on a
    // question (lookingFor/pointsToCover) is only set on insert, never wiped.
    const result = await Question.bulkWrite(
      questions.map(({ lookingFor, pointsToCover, ...fields }) => ({
        updateOne: {
          filter: { question: fields.question },
          update: { $set: fields, $setOnInsert: { lookingFor, pointsToCover } },
          upsert: true,
        },
      }))
    );

    return NextResponse.json({
      success: true,
      count: questions.length,
      inserted: result.upsertedCount,
      updated: result.modifiedCount,
    });
  } catch (error) {
    console.error("Seed questions error:", error);
    return NextResponse.json(
      { error: "Failed to seed questions" },
      { status: 500 }
    );
  }
}
