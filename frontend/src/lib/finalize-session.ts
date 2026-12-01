import type { HydratedDocument } from "mongoose";
import { InterviewSession, type IInterviewSession } from "@/lib/models/interview-session";
import { Session } from "@/lib/models/session";

/**
 * Close an active interview and write its dashboard Session row.
 * Only the caller that flips status away from "active" writes the row, and the
 * row is upserted on interviewSessionId, so racing end/answer calls can't duplicate it.
 * No row is written when nothing was answered.
 */
export async function finalizeSession(session: HydratedDocument<IInterviewSession>) {
  const answered = session.answers.filter((a) => a.answeredAt);
  const scores = answered.flatMap((a) => (a.score === null ? [] : [a.score]));
  const completedAt = new Date();
  const fields = {
    status: (session.currentIndex >= session.questionIds.length ? "completed" : "abandoned") as
      | "completed"
      | "abandoned",
    completedAt,
    overallScore: scores.length ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : 0,
    durationMinutes: Math.round((completedAt.getTime() - session.startedAt.getTime()) / 60000),
  };

  const res = await InterviewSession.updateOne({ _id: session._id, status: "active" }, { $set: fields });

  if (res.modifiedCount === 1 && answered.length > 0) {
    const category = session.categories[0];
    await Session.updateOne(
      { interviewSessionId: session._id },
      {
        $set: {
          userId: session.userId,
          type: "practice",
          interviewType: "phone",
          title: `Practice Session - ${session.difficulty}`,
          score: fields.overallScore,
          durationMinutes: fields.durationMinutes,
          category: category === "technical" || category === "behavioural" ? category : "general",
        },
      },
      { upsert: true }
    );
  }

  return {
    ...fields,
    totalQuestions: session.questionIds.length,
    answeredQuestions: answered.length,
  };
}
