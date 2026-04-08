import mongoose, { Schema, Document } from "mongoose";

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  interviewSessionId?: mongoose.Types.ObjectId;
  type: "mock-interview" | "practice";
  interviewType: "video" | "phone" | "one-way";
  title: string;
  score: number;
  durationMinutes: number;
  category: "technical" | "behavioural" | "general";
  createdAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    interviewSessionId: {
      type: Schema.Types.ObjectId,
      ref: "InterviewSession",
    },
    type: {
      type: String,
      enum: ["mock-interview", "practice"],
      required: true,
    },
    interviewType: {
      type: String,
      enum: ["video", "phone", "one-way"],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    score: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    durationMinutes: {
      type: Number,
      min: 0,
      default: 0,
    },
    category: {
      type: String,
      enum: ["technical", "behavioural", "general"],
      default: "general",
    },
  },
  { timestamps: true }
);

export const Session =
  mongoose.models.Session || mongoose.model<ISession>("Session", SessionSchema);
