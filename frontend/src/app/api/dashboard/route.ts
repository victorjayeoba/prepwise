import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { withAuth } from "@/lib/auth-guard";
import { Session } from "@/lib/models/session";

export const dynamic = "force-dynamic";

// Average score of one category's sessions ($avg skips the nulls from other categories)
const avgScoreFor = (category: string) => ({
  $avg: { $cond: [{ $eq: ["$category", category] }, { $ifNull: ["$score", 0] }, null] },
});

export async function GET() {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const userId = new Types.ObjectId(auth.userId);

    const [[stats], recent] = await Promise.all([
      Session.aggregate<{
        totalSessions: number;
        totalMinutes: number;
        technical: number | null;
        behavioural: number | null;
      }>([
        { $match: { userId } },
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            totalMinutes: { $sum: { $ifNull: ["$durationMinutes", 0] } },
            technical: avgScoreFor("technical"),
            behavioural: avgScoreFor("behavioural"),
          },
        },
      ]),
      Session.find({ userId }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const recentActivity = recent.map((s) => ({
      id: s._id,
      interviewSessionId: s.interviewSessionId || null,
      title: s.title,
      type: s.type,
      score: s.score,
      createdAt: s.createdAt,
    }));

    return NextResponse.json({
      stats: {
        totalSessions: stats?.totalSessions ?? 0,
        totalPracticeTime: (stats?.totalMinutes ?? 0) / 60, // hours
        technicalReadiness: Math.round(stats?.technical ?? 0),
        behaviouralReadiness: Math.round(stats?.behavioural ?? 0),
      },
      recentActivity,
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
