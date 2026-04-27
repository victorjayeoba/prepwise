import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Session } from "@/lib/models/session";
import { getAuthCookie, verifyToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 8;

export async function GET(req: NextRequest) {
  try {
    const token = await getAuthCookie();
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const skip = (page - 1) * PAGE_SIZE;

    const userId = payload.userId;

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
