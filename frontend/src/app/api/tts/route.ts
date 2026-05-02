import { NextRequest, NextResponse } from "next/server";
import { streamText, generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import WebSocket from "ws";

export const dynamic = "force-dynamic";

const CARTESIA_API_KEY = process.env.CARTESIA_API_KEY;
const CARTESIA_WS_URL = "wss://api.cartesia.ai/tts/websocket";
const CARTESIA_SSE_URL = "https://api.cartesia.ai/tts/sse";
const VOICE_ID = "a33f7a4c-100f-41cf-a1fd-5822e8fc253f";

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

// ── GPT streaming → Cartesia WebSocket → PCM audio stream ───────────
// This pipes GPT text tokens directly into Cartesia as they generate,
// so the user hears audio within ~300ms of the first token.

function streamGPTThroughCartesia(
  systemPrompt: string,
  userPrompt: string,
  controller: ReadableStreamDefaultController<Uint8Array>
): Promise<void> {
  return new Promise(async (resolve, reject) => {
    const contextId = crypto.randomUUID();
    let wsOpen = false;
    let gptDone = false;

    // 1. Open Cartesia WebSocket
    const wsUrl = `${CARTESIA_WS_URL}?cartesia_version=2024-11-13&api_key=${CARTESIA_API_KEY}`;
    const ws = new WebSocket(wsUrl);

    ws.on("error", (err) => {
      console.error("Cartesia WS error:", err);
      reject(err);
    });

    ws.on("close", () => {
      if (!gptDone) reject(new Error("WebSocket closed early"));
    });

    // 2. Receive audio chunks from Cartesia → enqueue to client
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.context_id !== contextId) return;

        if (msg.type === "chunk" && msg.data) {
          const binaryStr = atob(msg.data);
          const bytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          controller.enqueue(bytes);
        }

        if (msg.type === "done" || (msg.type === "chunk" && msg.done)) {
          controller.close();
          ws.close();
          resolve();
        }

        if (msg.type === "error") {
          console.error("Cartesia error:", msg);
          reject(new Error(msg.error || "Cartesia error"));
        }
      } catch {
        // Skip malformed messages
      }
    });

    ws.on("open", async () => {
      wsOpen = true;

      try {
        // 3. Stream GPT text → push chunks into Cartesia
        const result = streamText({
          model: openai("gpt-4o-mini"),
          system: systemPrompt,
          prompt: userPrompt,
          temperature: 0.6,
          maxOutputTokens: 350,
        });

        let buffer = "";
        const FLUSH_THRESHOLD = 60; // characters — send a chunk every ~60 chars for natural pacing

        for await (const chunk of result.textStream) {
          buffer += chunk;

          // Send when we have enough text for a natural phrase
          if (buffer.length >= FLUSH_THRESHOLD) {
            ws.send(
              JSON.stringify({
                model_id: "sonic-3",
                transcript: buffer,
                context_id: contextId,
                continue: true,
                voice: { mode: "id", id: VOICE_ID },
                output_format: {
                  container: "raw",
                  encoding: "pcm_s16le",
                  sample_rate: 24000,
                },
                language: "en",
              })
            );
            buffer = "";
          }
        }

        // Send remaining text with continue=false to signal we're done
        gptDone = true;
        ws.send(
          JSON.stringify({
            model_id: "sonic-3",
            transcript: buffer || " ",
            context_id: contextId,
            continue: false,
            voice: { mode: "id", id: VOICE_ID },
            output_format: {
              container: "raw",
              encoding: "pcm_s16le",
              sample_rate: 24000,
            },
            language: "en",
          })
        );
      } catch (err) {
        console.error("GPT streaming error:", err);
        ws.close();
        reject(err);
      }
    });
  });
}

// ── Direct Cartesia SSE (for template text — no GPT needed) ─────────

async function cartesiaSSEStream(
  ttsText: string,
  controller: ReadableStreamDefaultController<Uint8Array>
): Promise<void> {
  const sseResponse = await fetch(CARTESIA_SSE_URL, {
    method: "POST",
    headers: {
      "Cartesia-Version": "2024-11-13",
      Authorization: `Bearer ${CARTESIA_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model_id: "sonic-3",
      transcript: ttsText,
      voice: { mode: "id", id: VOICE_ID },
      output_format: {
        container: "raw",
        encoding: "pcm_s16le",
        sample_rate: 24000,
      },
      language: "en",
      generation_config: { speed: 1.0 },
    }),
  });

  if (!sseResponse.ok || !sseResponse.body) {
    const errorText = await sseResponse.text();
    throw new Error(`Cartesia SSE error: ${sseResponse.status} ${errorText}`);
  }

  const sseReader = sseResponse.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await sseReader.read();
    if (done) {
      controller.close();
      return;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data:")) continue;

      try {
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;
        const event = JSON.parse(jsonStr);

        if (event.data) {
          const binaryStr = atob(event.data);
          const bytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          controller.enqueue(bytes);
        }

        if (event.done) {
          controller.close();
          return;
        }
      } catch {
        // Skip malformed SSE events
      }
    }
  }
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

export async function POST(req: NextRequest) {
  try {
    if (!CARTESIA_API_KEY) {
      return NextResponse.json(
        { error: "Cartesia API key not configured" },
        { status: 500 }
      );
    }

    const {
      mode,
      text,
      evaluation,
      question,
      userName,
      isFirstQuestion,
      questionNumber,
      totalQuestions,
    } = await req.json();

    // ── Modes that need GPT → stream GPT into Cartesia WebSocket ────
    if (mode === "feedback") {
      const userPrompt = `Question was: "${question || "an interview question"}"
Score: ${evaluation?.score ?? 0}/100
Strengths: ${evaluation?.strengths?.join(", ") || "none noted"}
Areas to improve: ${evaluation?.improvements?.join(", ") || "none noted"}
${userName ? `Candidate name: ${userName}` : ""}

Give your honest coaching feedback. Be real. Use <break/> tags naturally.`;

      const stream = new ReadableStream({
        async start(controller) {
          try {
            await streamGPTThroughCartesia(COACHING_SYSTEM, userPrompt, controller);
          } catch (err) {
            console.error("GPT→Cartesia stream failed, falling back to SSE:", err);
            // Fallback: generate text fully, then SSE
            try {
              const { text: fallbackText } = await generateText({
                model: openai("gpt-4o-mini"),
                system: COACHING_SYSTEM,
                prompt: userPrompt,
                temperature: 0.6,
                maxOutputTokens: 350,
              });
              await cartesiaSSEStream(
                fallbackText || "Great effort. Keep practicing.",
                controller
              );
            } catch {
              controller.close();
            }
          }
        },
      });

      return new NextResponse(stream, {
        headers: { "Content-Type": "audio/pcm", "Transfer-Encoding": "chunked" },
      });
    }

    // ── Modes with pre-built text → direct Cartesia SSE (instant) ───
    let ttsText: string;

    if (mode === "question") {
      if (isFirstQuestion && userName) {
        ttsText = `Hey ${userName}! Welcome to your practice session.<break time="300ms"/> Let's jump right in.<break time="300ms"/> ${text}`;
      } else if (isFirstQuestion) {
        ttsText = `Hey there! Let's see what you've got.<break time="300ms"/> Here's your first question.<break time="300ms"/> ${text}`;
      } else {
        ttsText = `Alright.<break time="200ms"/> Next one.<break time="300ms"/> ${text}`;
      }
    } else if (mode === "mock-warmup-intro") {
      ttsText = warmupIntroText(userName);
    } else if (mode === "mock-warmup-followup") {
      ttsText = warmupFollowupText();
    } else if (mode === "mock-warmup-to-question") {
      ttsText = warmupToQuestionText(question);
    } else if (mode === "mock-transition") {
      ttsText = mockTransitionText(text, questionNumber || 2, totalQuestions || 5);
    } else if (mode === "mock-closing") {
      const name = userName ? ` ${userName}` : "";
      ttsText = `Alright${name}, that was our last question.<break time="300ms"/> Thank you so much for your time today. It was really great chatting with you.<break time="300ms"/> We'll be in touch soon. Take care!`;
    } else {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          await cartesiaSSEStream(ttsText, controller);
        } catch (err) {
          console.error("Cartesia SSE error:", err);
          controller.close();
        }
      },
    });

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
