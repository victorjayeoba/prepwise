import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth-guard";
import { Session } from "@/lib/models/session";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 8;

export async function GET(req: NextRequest) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const requested = Number(req.nextUrl.searchParams.get("page"));
    const page = Number.isInteger(requested) && requested > 0 ? requested : 1;
    const skip = (page - 1) * PAGE_SIZE;

    const userId = auth.userId;

    const [sessions, total] = await Promise.all([
      Session.find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(PAGE_SIZE)
        .lean(),
      Session.countDocuments({ userId }),
    ]);

    const items = sessions.map((s) => ({
      id: s._id,
      interviewSessionId: s.interviewSessionId || null,
      title: s.title,
      type: s.type,
      category: s.category,
      score: s.score,
      durationMinutes: s.durationMinutes,
      createdAt: s.createdAt,
    }));

    return NextResponse.json({
      items,
      page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (error) {
    console.error("Sessions error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
