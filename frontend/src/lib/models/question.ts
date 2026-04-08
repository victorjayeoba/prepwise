import mongoose, { Schema, Document } from "mongoose";

export interface IQuestion extends Document {
  category: "technical" | "behavioural" | "product" | "introduction";
  difficulty: "beginner" | "intermediate" | "advanced";
  competency: string;
  question: string;
  lookingFor: string;
  pointsToCover: string[];
  expectedKeywords: string[];
  createdAt: Date;
}

const QuestionSchema = new Schema<IQuestion>(
  {
    category: {
      type: String,
      enum: ["technical", "behavioural", "product", "introduction"],
      required: true,
      index: true,
    },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
      index: true,
    },
    competency: {
      type: String,
      default: "",
      trim: true,
    },
    question: {
      type: String,
      required: true,
    },
    lookingFor: {
      type: String,
      default: "",
    },
    pointsToCover: [{ type: String }],
    expectedKeywords: [{ type: String }],
  },
  { timestamps: true }
);

QuestionSchema.index({ category: 1, difficulty: 1 });

export const Question =
  mongoose.models.Question || mongoose.model<IQuestion>("Question", QuestionSchema);
