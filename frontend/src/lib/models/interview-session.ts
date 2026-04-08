import mongoose, { Schema, Document } from "mongoose";

export interface IAnswer {
  questionId: mongoose.Types.ObjectId;
  transcript: string;
  score: number | null;
  strengths: string[];
  improvements: string[];
  sampleAnswer: string;
  answeredAt: Date | null;
}

export interface IInterviewSession extends Document {
  userId: mongoose.Types.ObjectId;
  status: "active" | "completed" | "abandoned";
  difficulty: "beginner" | "intermediate" | "advanced";
  categories: string[];
  questionIds: mongoose.Types.ObjectId[];
  currentIndex: number;
  answers: IAnswer[];
  startedAt: Date;
  completedAt: Date | null;
  overallScore: number | null;
  durationMinutes: number;
}

const AnswerSchema = new Schema<IAnswer>(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    transcript: { type: String, default: "" },
    score: { type: Number, min: 0, max: 100, default: null },
    strengths: [{ type: String }],
    improvements: [{ type: String }],
    sampleAnswer: { type: String, default: "" },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const InterviewSessionSchema = new Schema<IInterviewSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "completed", "abandoned"],
      default: "active",
    },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    categories: [{ type: String }],
    questionIds: [{ type: Schema.Types.ObjectId, ref: "Question" }],
    currentIndex: { type: Number, default: 0 },
    answers: [AnswerSchema],
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    overallScore: { type: Number, min: 0, max: 100, default: null },
    durationMinutes: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const InterviewSession =
  mongoose.models.InterviewSession ||
  mongoose.model<IInterviewSession>("InterviewSession", InterviewSessionSchema);
