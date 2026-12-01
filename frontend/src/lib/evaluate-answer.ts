import { generateObject, streamObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";

/** OpenAI model for evaluation, guidance and spoken coaching. */
export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

// ── Schemas ──────────────────────────────────────────────────────────

export const evaluationSchema = z.object({
  relevance: z
    .number()
    .min(0)
    .max(25)
    .describe("0-25: How directly the answer addresses the question asked"),
  coverage: z
    .number()
    .min(0)
    .max(25)
    .describe(
      "0-25: How many of the expected topics/keywords were covered"
    ),
  clarity: z
    .number()
    .min(0)
    .max(25)
    .describe(
      "0-25: How well-structured, clear, and logical the answer is"
    ),
  depth: z
    .number()
    .min(0)
    .max(25)
    .describe(
      "0-25: Quality of examples, specifics, and concrete details provided"
    ),
  strengths: z
    .array(z.string())
    .describe("2-3 specific things the candidate did well"),
  improvements: z
    .array(z.string())
    .describe("2-3 specific areas for improvement"),
  sampleAnswer: z
    .string()
    .describe("A concise improved sample answer (2-3 sentences)"),
});

type RawEvaluation = z.infer<typeof evaluationSchema>;

export interface EvaluationResult {
  score: number;
  relevance: number;
  coverage: number;
  clarity: number;
  depth: number;
  strengths: string[];
  improvements: string[];
  sampleAnswer: string;
}

export function toEvaluationResult(raw: RawEvaluation): EvaluationResult {
  const score = Math.min(
    100,
    Math.max(0, raw.relevance + raw.coverage + raw.clarity + raw.depth)
  );
  return {
    score,
    relevance: raw.relevance,
    coverage: raw.coverage,
    clarity: raw.clarity,
    depth: raw.depth,
    strengths: raw.strengths,
    improvements: raw.improvements,
    sampleAnswer: raw.sampleAnswer,
  };
}

const guidanceSchema = z.object({
  lookingFor: z
    .string()
    .describe(
      "2-3 sentence explanation of what the interviewer is really looking for"
    ),
  pointsToCover: z
    .array(z.string())
    .describe("3-4 specific talking points the candidate should address"),
});

export type GuidanceResult = z.infer<typeof guidanceSchema>;

// ── Inputs ───────────────────────────────────────────────────────────

interface EvaluationInput {
  question: string;
  expectedKeywords: string[];
  transcript: string;
}

// ── Keyword fallback ─────────────────────────────────────────────────

export function keywordScore(
  transcript: string,
  expectedKeywords: string[]
): EvaluationResult {
  // Nothing to match against: a neutral placeholder beats scoring every answer 0.
  if (expectedKeywords.length === 0) {
    return {
      score: 50,
      relevance: 13,
      coverage: 13,
      clarity: 12,
      depth: 12,
      strengths: [],
      improvements: [
        "Detailed AI feedback was unavailable for this answer, so it received a neutral placeholder score of 50.",
      ],
      sampleAnswer: "",
    };
  }

  const lower = transcript.toLowerCase();
  const matched = expectedKeywords.filter((k) =>
    lower.includes(k.toLowerCase())
  );
  const ratio = matched.length / expectedKeywords.length;

  return {
    score: Math.round(ratio * 100),
    relevance: Math.round(ratio * 20),
    coverage: Math.round(ratio * 25),
    clarity: 0,
    depth: 0,
    strengths:
      matched.length > 0
        ? [`Mentioned relevant topics: ${matched.join(", ")}`]
        : [],
    improvements: expectedKeywords
      .filter((k) => !lower.includes(k.toLowerCase()))
      .slice(0, 5)
      .map((k) => `Consider addressing: ${k}`),
    sampleAnswer: "",
  };
}

// ── System prompts ───────────────────────────────────────────────────

const EVALUATION_SYSTEM = `You are an expert interview coach giving personal feedback. Always address the user as "you" (never "the candidate"). Be encouraging but honest.

Score the answer across 4 dimensions, each worth 0-25 points (total 100):

**Relevance (0-25):** Does the answer directly address the question?
- 20-25: Directly and fully addresses the question
- 13-19: Mostly on-topic with minor tangents
- 6-12: Partially addresses the question
- 0-5: Off-topic or misunderstands the question

**Coverage (0-25):** How many expected topics/keywords are mentioned?
- 20-25: Covers most or all key topics
- 13-19: Covers about half the key topics
- 6-12: Covers a few key topics
- 0-5: Misses nearly all key topics

**Clarity (0-25):** Is the answer well-structured and easy to follow?
- 20-25: Clear structure (e.g. STAR method), logical flow
- 13-19: Reasonably clear but could be better organized
- 6-12: Somewhat disorganized or hard to follow
- 0-5: Confusing or rambling

**Depth (0-25):** Does the answer include specific examples and concrete details?
- 20-25: Rich with specific examples, metrics, or outcomes
- 13-19: Some specifics but could go deeper
- 6-12: Mostly generic statements
- 0-5: Completely vague, no examples

IMPORTANT: This is practice — be fair and calibrate generously for spoken answers. A decent spoken answer that addresses the question and mentions relevant topics should score 55-70, not below 50. Only score below 40 for truly poor answers that miss the point entirely.`;

const GUIDANCE_SYSTEM = `You are an expert interview coach. Given an interview question, generate guidance for the candidate. Be specific about the skills and qualities being assessed.`;

// ── Streaming evaluation (for the answer route) ─────────────────────

export function streamEvaluateAnswer(
  input: EvaluationInput,
  abortSignal?: AbortSignal
) {
  return streamObject({
    model: openai(OPENAI_MODEL),
    abortSignal,
    schema: evaluationSchema,
    system: EVALUATION_SYSTEM,
    prompt: `Interview Question: "${input.question}"

Expected topics/keywords to cover: ${input.expectedKeywords.join(", ")}

Candidate's Answer: "${input.transcript}"

Evaluate this answer.`,
    temperature: 0.3,
  });
}

// ── Guidance generation ──────────────────────────────────────────────

export async function generateGuidance(
  question: string,
  competency: string,
  category: string
): Promise<GuidanceResult> {
  if (!process.env.OPENAI_API_KEY) {
    return { lookingFor: "", pointsToCover: [] };
  }

  try {
    const { object } = await generateObject({
      model: openai(OPENAI_MODEL),
      schema: guidanceSchema,
      system: GUIDANCE_SYSTEM,
      prompt: `Interview Question: "${question}"
Category: ${category}
${competency ? `Competency being tested: ${competency}` : ""}

Generate guidance to help the candidate prepare their answer.`,
      temperature: 0.4,
    });

    return {
      lookingFor: object.lookingFor || "",
      pointsToCover: object.pointsToCover || [],
    };
  } catch (error) {
    console.error("Failed to generate guidance:", error);
    return { lookingFor: "", pointsToCover: [] };
  }
}
