import { NextRequest, NextResponse } from "next/server";
import { streamText, generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import WebSocket from "ws";
import { z } from "zod";
import { withAuth } from "@/lib/auth-guard";
import { rateLimit } from "@/lib/rate-limit";
import { OPENAI_MODEL } from "@/lib/evaluate-answer";

export const dynamic = "force-dynamic";

const CARTESIA_API_KEY = process.env.CARTESIA_API_KEY;
const CARTESIA_VERSION = "2024-11-13";
const CARTESIA_WS_URL = "wss://api.cartesia.ai/tts/websocket";
const CARTESIA_SSE_URL = "https://api.cartesia.ai/tts/sse";
const VOICE_ID = process.env.CARTESIA_VOICE_ID || "a33f7a4c-100f-41cf-a1fd-5822e8fc253f";

const ttsSchema = z.object({
  mode: z.enum([
    "feedback",
    "question",
    "mock-warmup-intro",
    "mock-warmup-followup",
    "mock-warmup-to-question",
    "mock-transition",
    "mock-closing",
  ]),
  text: z.string().max(2000).optional(),
  question: z.string().max(2000).optional(),
  userName: z.string().max(100).optional(),
  isFirstQuestion: z.boolean().optional(),
  questionNumber: z.number().int().min(1).max(100).optional(),
  totalQuestions: z.number().int().min(1).max(100).optional(),
  evaluation: z
    .object({
      score: z.number().min(0).max(100).optional(),
      strengths: z.array(z.string().max(500)).max(10).optional(),
      improvements: z.array(z.string().max(500)).max(10).optional(),
    })
    .optional(),
});

type TtsRequest = z.infer<typeof ttsSchema>;
type Push = (audio: Uint8Array) => void;

// ── Template helpers (instant — no GPT call) ─────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function mockTransitionText(
  nextQuestion: string,
  questionNumber: number,
  totalQuestions: number
): string {
  const isLast = questionNumber === totalQuestions;

  if (isLast) {
    const lead = pick([
      "Okay, last question for you.",
      "Alright, one more and we're done.",
      "Okay, final one.",
    ]);
    return `${lead}<break time="300ms"/> ${nextQuestion}`;
  }

  const ack = pick([
    "Okay.",
    "Right.",
    "Hmm, okay.",
    "Got it.",
    "Interesting.",
    "Alright.",
    "Mm-hmm.",
  ]);

  const transition = pick([
    "Let's move on.",
    "Next question.",
    "Moving on.",
    "Let me ask you this.",
    "",
  ]);

  const sep = transition ? `<break time="200ms"/> ${transition}` : "";
  return `${ack}${sep}<break time="300ms"/> ${nextQuestion}`;
}

function warmupIntroText(userName?: string): string {
  const name = userName ? ` ${userName}` : "";
  return pick([
    `Hi${name}! I'm Linda, I'll be your interviewer today.<break time="300ms"/> Can you hear me okay?`,
    `Hey${name}! I'm Linda.<break time="200ms"/> Before we start, can you hear me alright?`,
    `Hi there${name}! I'm Linda. Just want to make sure the audio is working, can you hear me okay?`,
  ]);
}

function warmupFollowupText(): string {
  return pick([
    `Perfect.<break time="200ms"/> So, how's your day going?`,
    `Great, glad we're all set.<break time="200ms"/> How are you feeling today?`,
    `Awesome.<break time="200ms"/> How's your day been so far?`,
    `Good, good.<break time="200ms"/> So how are you doing today?`,
  ]);
}

function warmupToQuestionText(firstQuestion: string): string {
  const react = pick([
    "That's good to hear.",
    "Nice.",
    "Good, good.",
    "Glad to hear it.",
  ]);
  const transition = pick([
    "Well, let's get into it then.",
    "Alright, shall we get started?",
    "Cool, let's dive in.",
    "Okay, let's jump right in.",
  ]);
  const reassure = pick([
    "Just be yourself and take your time.",
    "No pressure, just take your time with your answers.",
    "Nothing too crazy, just be natural.",
    "",
  ]);
  const reassurePart = reassure ? `<break time="200ms"/> ${reassure}` : "";
  return `${react}<break time="200ms"/> ${transition}${reassurePart}<break time="400ms"/> ${firstQuestion}`;
}

// ── Cartesia request body (shared by WebSocket and SSE) ─────────────

function cartesiaPayload(transcript: string, extra: Record<string, unknown>) {
  return {
    model_id: "sonic-3",
    transcript,
    voice: { mode: "id", id: VOICE_ID },
    output_format: { container: "raw", encoding: "pcm_s16le", sample_rate: 24000 },
    language: "en",
    ...extra,
  };
}

// ── GPT streaming → Cartesia WebSocket → PCM audio stream ───────────
// This pipes GPT text tokens directly into Cartesia as they generate,
// so the user hears audio within ~300ms of the first token.

function streamGPTThroughCartesia(
  systemPrompt: string,
  userPrompt: string,
  push: Push,
  signal: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const contextId = crypto.randomUUID();
    const ws = new WebSocket(
      `${CARTESIA_WS_URL}?cartesia_version=${CARTESIA_VERSION}&api_key=${CARTESIA_API_KEY}`
    );

    let settled = false;
    const finish = (err?: unknown) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      ws.terminate();
      if (err) reject(err);
      else resolve();
    };
    const onAbort = () => finish(new Error("Aborted"));
    signal.addEventListener("abort", onAbort);

    ws.on("error", finish);
    // Always settle on close; a close before "done" is an error (no-op if already settled).
    ws.on("close", () => finish(new Error("Cartesia WebSocket closed before audio finished")));

    // Audio chunks from Cartesia → client
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.context_id !== contextId) return;
        if (msg.type === "chunk" && msg.data) push(Buffer.from(msg.data, "base64"));
        if (msg.type === "done" || (msg.type === "chunk" && msg.done)) finish();
        if (msg.type === "error") finish(new Error(msg.error || "Cartesia error"));
      } catch (err) {
        finish(err);
      }
    });

    // GPT text → Cartesia, flushed every ~60 chars for natural pacing
    ws.on("open", async () => {
      try {
        const result = streamText({
          model: openai(OPENAI_MODEL),
          system: systemPrompt,
          prompt: userPrompt,
          temperature: 0.6,
          maxOutputTokens: 350,
          abortSignal: signal,
        });

        let buffer = "";
        for await (const part of result.fullStream) {
          if (part.type === "error") throw part.error;
          if (part.type !== "text-delta") continue;
          buffer += part.text;
          if (buffer.length >= 60) {
            ws.send(JSON.stringify(cartesiaPayload(buffer, { context_id: contextId, continue: true })));
            buffer = "";
          }
        }

        // Remaining text with continue=false tells Cartesia we're done
        ws.send(JSON.stringify(cartesiaPayload(buffer || " ", { context_id: contextId, continue: false })));
      } catch (err) {
        finish(err);
      }
    });
  });
}

// ── Direct Cartesia SSE (for template text — no GPT needed) ─────────

async function cartesiaSSEStream(ttsText: string, push: Push, signal: AbortSignal): Promise<void> {
  const res = await fetch(CARTESIA_SSE_URL, {
    method: "POST",
    headers: {
      "Cartesia-Version": CARTESIA_VERSION,
      Authorization: `Bearer ${CARTESIA_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cartesiaPayload(ttsText, { generation_config: { speed: 1.0 } })),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Cartesia SSE error: ${res.status} ${await res.text()}`);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) return;

    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;

      let event;
      try {
        event = JSON.parse(trimmed.slice(5));
      } catch {
        continue; // skip malformed SSE events
      }
      if (event.data) push(Buffer.from(event.data, "base64"));
      if (event.done) {
        await reader.cancel();
        return;
      }
    }
  }
}

// ── Text for the template modes ──────────────────────────────────────

function templateText(body: TtsRequest): string {
  const text = body.text ?? "";
  switch (body.mode) {
    case "question":
      if (body.isFirstQuestion && body.userName) {
        return `Hey ${body.userName}! Welcome to your practice session.<break time="300ms"/> Let's jump right in.<break time="300ms"/> ${text}`;
      }
      if (body.isFirstQuestion) {
        return `Hey there! Let's see what you've got.<break time="300ms"/> Here's your first question.<break time="300ms"/> ${text}`;
      }
      return `Alright.<break time="200ms"/> Next one.<break time="300ms"/> ${text}`;
    case "mock-warmup-intro":
      return warmupIntroText(body.userName);
    case "mock-warmup-followup":
      return warmupFollowupText();
    case "mock-warmup-to-question":
      return warmupToQuestionText(body.question ?? "");
    case "mock-transition":
      return mockTransitionText(text, body.questionNumber || 2, body.totalQuestions || 5);
    case "mock-closing": {
      const name = body.userName ? ` ${body.userName}` : "";
      return `Alright${name}, that was our last question.<break time="300ms"/> Thank you so much for your time today. It was really great chatting with you.<break time="300ms"/> We'll be in touch soon. Take care!`;
    }
    default:
      return "";
  }
}

function feedbackPrompt({ question, evaluation, userName }: TtsRequest): string {
  return `Question was: "${question || "an interview question"}"
Score: ${evaluation?.score ?? 0}/100
Strengths: ${evaluation?.strengths?.join(", ") || "none noted"}
Areas to improve: ${evaluation?.improvements?.join(", ") || "none noted"}
${userName ? `Candidate name: ${userName}` : ""}

Give your honest coaching feedback. Be real. Use <break/> tags naturally.`;
}

// ── Coaching system prompt (practice mode only) ──────────────────────

const COACHING_SYSTEM = `You are Linda, a calm but brutally honest interview coach. You don't sugarcoat. You give people the reality check they need to actually get hired.

Your tone is calm, composed, and direct — like a senior hiring manager giving honest feedback over coffee.

You speak like a real human. Use natural pauses and sound conversational.

IMPORTANT — use these Cartesia speech tags:
- <break time="300ms"/> for a short breath pause (use 2-3 times)
- <emotion value="calm"/> at the start

Rules:
- Address them as "you"
- If the answer was weak, say so clearly
- Give one specific, actionable thing they should do differently
- Keep it around 80-100 words. Calm, direct, no fluff.
- Always start with <emotion value="calm"/>`;

// ── Route handler ────────────────────────────────────────────────────
// Errors before the first audio byte → non-2xx JSON. After that the
// audio/pcm stream just ends early.

export async function POST(req: NextRequest) {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const limited = await rateLimit("tts", auth.userId);
    if (limited) return limited;

    if (!CARTESIA_API_KEY) {
      return NextResponse.json(
        { error: "Cartesia API key not configured" },
        { status: 500 }
      );
    }

    const parsed = ttsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { error: `Invalid ${issue.path.join(".") || "body"}: ${issue.message}` },
        { status: 400 }
      );
    }
    const body = parsed.data;

    const ac = new AbortController();
    let sentBytes = 0;
    let markStarted: (started: boolean) => void = () => {};
    const started = new Promise<boolean>((resolve) => (markStarted = resolve));

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const push: Push = (audio) => {
          if (ac.signal.aborted) return;
          controller.enqueue(audio);
          sentBytes += audio.length;
          markStarted(true);
        };

        try {
          if (body.mode !== "feedback") {
            await cartesiaSSEStream(templateText(body), push, ac.signal);
          } else {
            const prompt = feedbackPrompt(body);
            try {
              await streamGPTThroughCartesia(COACHING_SYSTEM, prompt, push, ac.signal);
            } catch (err) {
              // Mid-stream failure or client gone: just end the audio.
              if (sentBytes > 0 || ac.signal.aborted) throw err;
              console.error("GPT→Cartesia stream failed, falling back to SSE:", err);
              const { text } = await generateText({
                model: openai(OPENAI_MODEL),
                system: COACHING_SYSTEM,
                prompt,
                temperature: 0.6,
                maxOutputTokens: 350,
                abortSignal: ac.signal,
              });
              await cartesiaSSEStream(text || "Great effort. Keep practicing.", push, ac.signal);
            }
          }
        } catch (err) {
          if (!ac.signal.aborted) console.error("TTS stream error:", err);
        }

        markStarted(false); // no-op if audio already started
        try {
          controller.close();
        } catch {}
      },
      cancel() {
        ac.abort(); // closes the Cartesia socket/fetch and stops GPT
      },
    });

    if (!(await started)) {
      return NextResponse.json(
        { error: "Failed to generate voice audio" },
        { status: 502 }
      );
    }

    return new NextResponse(stream, {
      headers: { "Content-Type": "audio/pcm", "Transfer-Encoding": "chunked" },
    });
  } catch (error) {
    console.error("TTS error:", error);
    return NextResponse.json(
      { error: "Failed to generate voice feedback" },
      { status: 500 }
    );
  }
}
