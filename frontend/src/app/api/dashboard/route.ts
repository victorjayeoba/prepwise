import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Session } from "@/lib/models/session";
import { getAuthCookie, verifyToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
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

    const userId = payload.userId;

    // Get all sessions for this user
    const sessions = await Session.find({ userId }).sort({ createdAt: -1 }).lean();

    // Total sessions
    const totalSessions = sessions.length;

    // Total practice time in minutes, convert to hours
    const totalMinutes = sessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    const totalHours = totalMinutes / 60;

    // Technical readiness: average score of technical sessions
    const technicalSessions = sessions.filter((s) => s.category === "technical");
    const technicalReadiness =
      technicalSessions.length > 0
        ? Math.round(technicalSessions.reduce((sum, s) => sum + (s.score || 0), 0) / technicalSessions.length)
        : 0;

    // Behavioural readiness: average score of behavioural sessions
    const behaviouralSessions = sessions.filter((s) => s.category === "behavioural");
    const behaviouralReadiness =
      behaviouralSessions.length > 0
        ? Math.round(behaviouralSessions.reduce((sum, s) => sum + (s.score || 0), 0) / behaviouralSessions.length)
        : 0;

    // Recent activity (last 5)
    const recentActivity = sessions.slice(0, 5).map((s) => ({
      id: s._id,
      interviewSessionId: s.interviewSessionId || null,
      title: s.title,
      type: s.type,
      score: s.score,
      createdAt: s.createdAt,
    }));

    return NextResponse.json({
      stats: {
        totalSessions,
        totalPracticeTime: totalHours,
        technicalReadiness,
        behaviouralReadiness,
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
