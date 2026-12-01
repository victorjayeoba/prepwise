<div align="center">

# PrepWise

### Rehearse the interview before the interview.

An AI interview-prep platform that runs two modes on one engine — a **coached practice room** that scores every spoken answer against a rubric in real time, and a **no-hints mock interview** with a lip-synced video avatar that asks the questions over WebRTC. You speak, it transcribes live, and it talks structured feedback back to you in a natural voice **that begins before the model has finished thinking**.

Built during **Collabsprint**, an 8-week product sprint. The hard part wasn't wiring up an LLM — it was the latency budget. The naïve "generate feedback → send to TTS → play" path costs **3–4 seconds of dead air** after every answer. PrepWise pipes GPT tokens straight into the text-to-speech socket, so audio starts after the first phrase instead of the full response.

[![Live Demo](https://img.shields.io/badge/live-prepwise--prod.vercel.app-000000?style=flat-square&logo=vercel)](https://prepwise-prod.vercel.app/)
[![Next.js 14](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cartesia Sonic-3](https://img.shields.io/badge/TTS-Cartesia%20Sonic--3-6C4DF6?style=flat-square)](https://cartesia.ai/)
[![Simli](https://img.shields.io/badge/Avatar-Simli%20WebRTC-1FD3FF?style=flat-square)](https://simli.ai/)

**[▶ Try the live demo →](https://prepwise-prod.vercel.app/)**

</div>

---

## The screens

<div align="center">

<img src="https://res.cloudinary.com/dsywwgmcs/image/upload/v1775470185/prepwise-4_moc9uz.png" width="880" alt="PrepWise dashboard — session count, practice hours, technical & behavioural readiness, and recent activity with per-session feedback" />

<sub><b>Dashboard</b> · at-a-glance readiness — total sessions, total practice time, technical vs. behavioural readiness, and a feed of recent sessions, each with its own feedback link. Readiness numbers turn green ≥ 70, amber ≥ 40, red below.</sub>

<br/><br/>

<table>
<tr>
<td width="50%" valign="top">
<img src="https://res.cloudinary.com/dsywwgmcs/image/upload/v1775470183/prepwise-3_lr47sh.png" alt="Practice setup wizard — step 1 of 3, multi-select question categories" />
<br/>
<sub><b>Practice setup</b> · a 3-step wizard. Pick any mix of Technical, Behavioural, Product, or Introduction — questions are drawn balanced across the categories you choose and shuffled so no two sessions are identical.</sub>
</td>
<td width="50%" valign="top">
<img src="https://res.cloudinary.com/dsywwgmcs/image/upload/v1775470184/prepwise-1_bdewzs.png" alt="Mock interview — Simli video avatar interviewer with participant tiles and a live transcript" />
<br/>
<sub><b>Mock interview</b> · a full video-call simulation. A lip-synced Simli avatar ("Linda") asks the questions while a live transcript captures both sides. No hints, no scores mid-interview — just like the real thing.</sub>
</td>
</tr>
</table>

</div>

---

## Table of contents

- [The problem](#the-problem)
- [The idea: talk, don't type](#the-idea-talk-dont-type)
- [How a practice answer flows](#how-a-practice-answer-flows)
- [Signature engineering: token-streamed voice feedback](#signature-engineering-token-streamed-voice-feedback)
- [The scoring rubric in detail](#the-scoring-rubric-in-detail)
- [The two modes, side by side](#the-two-modes-side-by-side)
- [The interview engine: a session's lifecycle](#the-interview-engine-a-sessions-lifecycle)
- [Speech in, speech out](#speech-in-speech-out)
- [The avatar path: 24 kHz → 16 kHz on the fly](#the-avatar-path-24-khz--16-khz-on-the-fly)
- [Where the questions come from](#where-the-questions-come-from)
- [Roles & auth](#roles--auth)
- [Data model](#data-model)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Notes & known rough edges](#notes--known-rough-edges)
- [Team](#team)

---

## The problem

Interview prep tools mostly hand you a list of questions and a text box. But nobody interviews by typing — you interview by *talking*, out loud, under time pressure, without a backspace key. The gap between "I know the answer" and "I can say the answer, structured, in 90 seconds" is exactly where candidates fall down, and reading questions off a screen never closes it.

PrepWise attacks that gap head-on. Every answer is **spoken**, transcribed live, and scored the way an interviewer actually judges you — did you address the question, cover the expected ground, keep it structured, and back it with specifics? Then, in practice mode, a coach reads the verdict back to you in a calm voice so it lands like feedback, not a report card. In mock mode, an on-screen avatar runs the whole thing end to end with zero coaching, so the first time you hear yourself under real conditions isn't in the actual interview.

---

## The idea: talk, don't type

The product is built around one loop, shared by both modes:

> **Hear the question → speak your answer → the app detects you've stopped → it scores and (in practice) coaches you → next question.**

You never touch the keyboard mid-thought. Questions are read aloud with natural pacing and pauses. Your speech is transcribed in real time via the browser's Web Speech API. And because the whole thing is hands-free, it *feels* like a conversation rather than a form — which is the point, because that's what the real interview feels like.

---

## How a practice answer flows

```mermaid
flowchart LR
    Q["🔊 Question read aloud<br/><sub>Cartesia SSE, templated</sub>"] --> Mic["🎙 You answer"]
    Mic --> STT["Web Speech API<br/><sub>live interim + final transcript</sub>"]
    STT --> Submit["Answer submitted<br/><sub>POST /answer</sub>"]
    Submit --> Eval["evaluate-answer.ts<br/><sub>gpt-4o-mini · streamObject</sub>"]
    Eval -->|NDJSON partials| UI["Score builds live<br/><sub>4 dims × 0–25 → /100</sub>"]
    Eval --> Coach["Coaching text<br/><sub>gpt-4o-mini</sub>"]
    Coach --> Voice["Cartesia WS<br/><sub>token-streamed</sub>"]
    Voice --> Ear["🔊 'Linda' speaks feedback"]

    classDef ai fill:#6C4DF6,stroke:#6C4DF6,color:#fff,stroke-width:2px;
    classDef io fill:#0B1216,stroke:#1FD3FF,color:#F4F6F8,stroke-width:2px;
    class Eval,Coach,Voice ai
    class Q,Mic,Ear,UI io
```

The score and the spoken feedback are **two independent streams**. The evaluation returns as NDJSON so the score breakdown can render as it's computed; the coaching voice runs on its own GPT-to-Cartesia pipe so speech can start the moment the first phrase is ready.

---

## Signature engineering: token-streamed voice feedback

This is the part that isn't visible in a screenshot and took the most work: **you hear the coach start talking a beat after you stop, not four seconds later.**

The obvious implementation is a three-stage relay — generate the full feedback text, POST it to a TTS API, wait for the audio, play it. Each stage blocks the next, and the user sits in silence for the sum of all three. PrepWise instead treats the LLM and the voice engine as a single stream: GPT tokens are flushed into a **Cartesia WebSocket** the instant enough of them accumulate to voice naturally.

```mermaid
sequenceDiagram
    participant GPT as gpt-4o-mini (streamText)
    participant Buf as Token buffer
    participant Cartesia as Cartesia WS · sonic-3
    participant Client as Browser · Web Audio

    Note over Cartesia: one contextId per response
    loop token by token
        GPT->>Buf: append text token
        Note over Buf: at 60 chars →<br/>send { continue: true }
        Buf->>Cartesia: partial phrase
        Cartesia-->>Client: base64 PCM chunk
        Client->>Client: s16le → Float32,<br/>schedule gap-lessly
    end
    GPT->>Buf: (stream ends)
    Buf->>Cartesia: final send { continue: false }
    Cartesia-->>Client: last PCM chunk
    Note over Client: audio began after the<br/>FIRST ~60 chars, not the full answer
```

**How it actually works** ([`api/tts/route.ts`](frontend/src/app/api/tts/route.ts)):

- The request carries a `mode`. `"feedback"` is the only GPT-backed path; everything else (`question`, `mock-warmup-*`, `mock-transition`, `mock-closing`) is pre-written text sent **directly to Cartesia over SSE** with no LLM in the loop — so questions and transitions are even faster than feedback.
- In feedback mode, `streamGPTThroughCartesia()` opens a WebSocket to `wss://api.cartesia.ai/tts/websocket`, mints a `contextId`, and streams GPT text with `streamText({ model: openai("gpt-4o-mini"), temperature: 0.6, maxOutputTokens: 350 })`.
- Tokens accumulate in a buffer. `FLUSH_THRESHOLD = 60` characters — when the buffer crosses 60 chars, it's sent with `continue: true`; the final send uses `continue: false` to close the utterance. Sixty characters is roughly a spoken phrase, so speech begins there instead of at the end of the paragraph.
- Cartesia streams back base64-encoded PCM `chunk` messages tagged with the `contextId`; each is decoded and enqueued straight to the client.
- The design intent is spelled out in a comment at the top of the streaming function:

  ```ts
  // ── GPT streaming → Cartesia WebSocket → PCM audio stream ───────────
  // This pipes GPT text tokens directly into Cartesia as they generate,
  // so the user hears audio within ~300ms of the first token.
  ```

  *(Honest framing: that ~300 ms is an in-code design target, not a benchmarked number in this repo. The measurable, real win is architectural — audio starts after the first phrase, not after a finished sentence. If the WebSocket path ever fails, it falls back to a one-shot `generateText` + SSE.)*

Audio is **`pcm_s16le`, 24 kHz, `container: raw`, model `sonic-3`**, voice id `a33f7a4c-…` throughout. The coach voice is styled with Cartesia speech tags — `<emotion value="calm"/>` at the start and a couple of `<break time="300ms"/>` pauses — from a system prompt that casts "Linda" as "a calm but brutally honest interview coach," ~80–100 words per response.

### On the client: gap-less playback

The browser side ([`useStreamingAudio.ts`](frontend/src/hooks/useStreamingAudio.ts)) plays the PCM stream without clicks or gaps:

- One `AudioContext({ sampleRate: 24000 })`.
- Incoming bytes are sliced into `CHUNK_BYTES = 9600` blocks (`CHUNK_SAMPLES = 4800` ≈ **200 ms** at 24 kHz), with any partial remainder held over for the next read.
- Each block is reinterpreted as `Int16Array` and converted to Float32 (`sample / 32768`) into a mono `AudioBuffer`.
- The scheduler keeps a `nextStartTime` cursor: every buffer is started at `max(currentTime, nextStartTime)` and the cursor advances by the buffer's exact duration — so chunk *n+1* begins precisely where chunk *n* ends, with no seams.

---

## The scoring rubric in detail

Every spoken answer is graded by `gpt-4o-mini` (`temperature: 0.3`) against a Zod-typed schema in [`lib/evaluate-answer.ts`](frontend/src/lib/evaluate-answer.ts). Four dimensions, each **0–25**, summed and clamped to a **0–100** total (`min(100, max(0, relevance + coverage + clarity + depth))`).

| Dimension | Range | What it measures |
|---|---|---|
| **Relevance** | 0–25 | How directly the answer addresses the question asked |
| **Coverage** | 0–25 | How many of the expected topics / keywords it hits |
| **Clarity** | 0–25 | Structure and logical flow — the STAR method is explicitly rewarded |
| **Depth** | 0–25 | Concrete examples, metrics, and specifics over generalities |

Alongside the numbers, the model returns `strengths` (2–3 things you did well), `improvements` (2–3 fixes), and a `sampleAnswer` (a tighter 2–3 sentence version). The evaluation is delivered to the client as **NDJSON** — a stream of `{ type: "partial", data }` messages as the object fills in, capped by a `{ type: "done", data: { evaluation, nextStatus, progress } }`.

**Calibrated for speech, not essays.** The system prompt corrects for the fact that spoken answers are messier than written ones:

> "This is practice — be fair and calibrate generously for spoken answers. A decent spoken answer that addresses the question and mentions relevant topics should score 55–70, not below 50. Only score below 40 for truly poor answers that miss the point entirely."

It also addresses you as "you," never "the candidate."

**Graceful degradation.** If `OPENAI_API_KEY` is missing or the model call throws, scoring falls back to `keywordScore()` — it matches the answer against each question's `expectedKeywords`, and derives `score = round(matched / total × 100)`, with `coverage = round(ratio × 25)` and `relevance = round(ratio × 20)` (clarity and depth are 0, since there's no NLP). The app never hard-stops just because the LLM is unavailable.

**Guidance, generated once and cached.** In practice mode, each question also carries `lookingFor` (what the interviewer is really after) and `pointsToCover` (3–4 talking points), produced by `generateGuidance()` (`gpt-4o-mini`, `temperature: 0.4`). This is computed **lazily on first serve** and written back onto the `Question` document, so every subsequent session that hits that question reads the cached guidance instead of paying for the model again.

---

## The two modes, side by side

Both ride the same engine; the difference is how much the app helps you.

| | **Practice mode** | **Mock interview** |
|---|---|---|
| **Feel** | A coach in your ear | The real thing |
| **Coaching** | Real-time — what they're *looking for* + *points to cover* | None. You're on your own |
| **Feedback** | Spoken by "Linda" after each answer + on-screen breakdown | Session-level results at the end only |
| **Face** | Voice only | Simli video avatar with WebRTC lip-sync |
| **Scoring** | Per-answer 0–100, immediately | Computed, revealed after |
| **Flow** | You control the pace | Warmup → pleasantries → 5 questions, auto-advancing |
| **Formats** | Audio practice | Video / Phone / One-way |

Both share the hands-free loop and the same evaluation rubric — the mock interview simply withholds the coaching until it's over.

---

## The interview engine: a session's lifecycle

Every session is one `InterviewSession` document that moves through `active → completed` (or `abandoned`). Five endpoints drive it; all are `force-dynamic` and guarded by `withAuth()`.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as /api/interview
    participant DB as MongoDB
    participant AI as gpt-4o-mini

    C->>S: POST /start {categories, difficulty, questionCount}
    S->>DB: Question.find({category∈…, difficulty})
    S->>S: selectQuestions() — balanced + shuffled
    S->>DB: InterviewSession.create(status=active, answer stubs)
    S-->>C: 201 { sessionId }

    loop each question
        C->>S: GET /[id]/current
        S->>DB: load session + current Question
        alt guidance missing
            S->>AI: generateGuidance()
            S->>DB: cache lookingFor / pointsToCover
        end
        S-->>C: { question, questionIndex, progress, userName }
        C->>S: POST /[id]/answer { transcript, questionIndex }
        S->>DB: claim atomically (currentIndex == questionIndex → +1)
        S->>AI: streamEvaluateAnswer() (or keywordScore fallback)
        AI-->>C: NDJSON partials → done | error
        S->>DB: saveAnswer()
    end

    Note over S,DB: finalizeSession(): status=completed,<br/>overallScore, durationMinutes,<br/>+ upsert one summary Session row
    C->>S: GET /[id]/summary
    S-->>C: per-question breakdown
```

- **`POST /start`** — validates `categories` (≥1 of technical/behavioural/product/introduction), `difficulty`, and `questionCount` (1–10). Pulls matching questions, balances and shuffles them via `selectQuestions()`, creates the session with one empty answer stub per question, and returns `{ sessionId }` (201). No matching questions → 404 with a "seed questions first" hint.
- **`GET /[id]/current`** — returns the current question plus `{ questionIndex, progress: { current, total }, userName }`. If the question has no cached guidance yet, it's generated and persisted here.
- **`POST /[id]/answer`** — the client sends back the `questionIndex` it is answering, and the route **claims that question atomically** (`findOneAndUpdate` on `currentIndex == questionIndex`). A double-click or a retry after a timeout gets `409` instead of billing OpenAI twice or grading the transcript against the next question. Scoring always streams as NDJSON — partials, then exactly one `done` or `error` line — and the keyword fallback only kicks in when the AI call itself fails. If the client disconnects mid-score, the OpenAI call is aborted and the claim released. When the last answer lands, [`finalizeSession()`](frontend/src/lib/finalize-session.ts) flips the session to `completed`, computes `overallScore` (mean of non-null scores) and `durationMinutes`, and upserts the summary `Session` row that feeds the dashboard and analytics.
- **`POST /[id]/end`** — early exit through the same `finalizeSession()`: `completed` if every question was answered, else `abandoned`. A session ended with zero answers writes no summary row, so it can't drag the readiness score down.
- **`GET /[id]/summary`** — joins every answer back to its question and returns the full breakdown the results page renders.

---

## Speech in, speech out

**Speech-to-text** ([`useSpeechRecognition.ts`](frontend/src/hooks/useSpeechRecognition.ts)) wraps the browser-native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), configured `continuous`, `interimResults`, `lang: "en-US"`. Final results accumulate into a ref while interim results render live, so you see words appear as you talk. A `shouldRestart` flag auto-restarts recognition on the API's natural `onend` stops (browsers cut the stream periodically), and `no-speech` / `aborted` errors are ignored rather than killing the session. Real failures (mic permission denied, no capture device, network) surface as a readable `error`. In the practice room, an unsupported browser or a mic error swaps in a typed-answer box; the mock room needs live speech, so it tells Firefox users up front and points them to practice mode.

**Speech-out** is the Cartesia pipeline described above — templated SSE for questions and transitions, token-streamed WebSocket for coaching feedback.

---

## The avatar path: 24 kHz → 16 kHz on the fly

The mock interview's talking head is **Simli**, over WebRTC ([`useSimliAvatar.ts`](frontend/src/hooks/useSimliAvatar.ts), [`api/simli/token/route.ts`](frontend/src/app/api/simli/token/route.ts)):

- The client asks `/api/simli/token` for a session token; the route calls Simli's `compose/token` with the API key and `{ handleSilence: true, maxSessionLength: 3600, maxIdleTime: 300 }`, and proxies the token back (the key never reaches the browser).
- It constructs `new SimliClient(token, videoEl, audioEl, null, logLevel, "livekit")` — the `"livekit"` transport is the WebRTC backend, verbose logging only in development — then primes the face with a 6000-byte silence buffer. The face id is pinned server-side, so the token route can't be used to mint sessions for arbitrary faces.
- **The format mismatch, handled inline:** the TTS pipeline emits 24 kHz PCM, but Simli's lip-sync wants 16 kHz. `downsample24kTo16k()` does linear-interpolation resampling (ratio 1.5) on every chunk, and audio is fed to the avatar in **960-byte frames** via `sendAudioData()`. So the same voice stream that plays in practice mode drives the avatar's mouth in mock mode, resampled on the way.
- **"Done downloading" ≠ "done talking."** Cartesia delivers audio faster than real time, but Simli plays it out in real time. `playTTS()` therefore resolves on Simli's `silent` event (bounded by `bytesSent / 32000` seconds of expected playback), not when the stream ends — otherwise the mic opens while Linda is still mid-sentence and transcribes her own words as the candidate's answer.
- Connect/disconnect are race-guarded: leaving the page mid-handshake stops the client instead of leaking a billed WebRTC session, and the camera, mic and avatar are all released when the interview ends.

---

## Where the questions come from

The question bank is a MongoDB collection seeded from a **Google Sheet** ([`questions/transform-sheet.ts`](frontend/src/lib/questions/transform-sheet.ts)) — the sheet's `gviz` CSV export is fetched, parsed by a small dependency-free CSV parser ([`parse-csv.ts`](frontend/src/lib/questions/parse-csv.ts): quoted commas, `""` escapes, line breaks inside cells; checked by `parse-csv.check.ts`), and each row mapped into a `Question`. Seeding **upserts** on the question text, so re-seeding never changes existing question ids (live sessions and past summaries keep working) and never wipes guidance already generated. Raw category/difficulty labels are normalized (`behavioral → behavioural`, `product sense`/`execution → product`, `easy → beginner`, `medium → intermediate`, `hard → advanced`), and expected keywords are split out for the fallback scorer.

`selectQuestions()` ([`questions/question-selector.ts`](frontend/src/lib/questions/question-selector.ts)) then does the picking: filter by difficulty, group by the chosen categories, Fisher–Yates shuffle each group, take an even share per category (distributing any remainder), backfill if a category runs short, and shuffle the final set so categories interleave. Same inputs, different session every time.

---

## Roles & auth

Auth is stateless JWT, issued and verified with **jose** (`lib/auth.ts`, `lib/auth-guard.ts`, `middleware.ts`):

- **Sign-up / sign-in** hash passwords with `bcryptjs` (12 rounds) and, on success, sign a `HS256` JWT carrying `{ userId, email }` with a **7-day** expiry.
- The token lives in an **httpOnly cookie** named `token` (`secure` in production, `sameSite: "lax"`, 7-day `maxAge`) — not readable from JS, so it survives XSS better than `localStorage`.
- **Two layers of protection:**
  - `middleware.ts` runs at the edge — public paths are `/`, `/auth`, `/api/auth`; an authenticated user hitting `/auth` is bounced to `/dashboard`, an unauthenticated page request is bounced to `/auth`, and an unauthenticated **API** request gets a `401` JSON (so client `fetch` calls never receive an HTML redirect).
  - `withAuth()` guards every data API route, including the paid TTS and avatar-token routes — it reads and verifies the cookie, returns `401 Unauthorized` on any failure, and otherwise hands the handler `{ userId, email }` with the DB already connected. Every session query is scoped by `userId`, so one user can never read another's sessions.
- `JWT_SECRET` is read lazily and fails closed: missing → a loud error on first use (never a token signed with an empty key), shorter than 32 characters → a startup warning.

### Abuse & cost guards

Every answer costs an OpenAI call, every spoken line costs Cartesia characters, and every mock interview opens a Simli session — so the paid paths are fenced:

| Guard | Where | What it does |
|---|---|---|
| Rate limits | [`lib/rate-limit.ts`](frontend/src/lib/rate-limit.ts) | Fixed-window counters in MongoDB (TTL-expired, no Redis needed). Per user: answers 60/h, TTS 150/h, avatar sessions 10/h. Per IP: sign-in 10/15 min, sign-up 5/h. Over the limit → `429` with `Retry-After`. |
| Input caps | Zod schemas on every route | Transcripts ≤ 10 000 chars; every TTS field length-capped across all 7 modes, so nobody can stream a novel through Cartesia. |
| Cancellation | `answer` + `tts` streams | Closing the tab aborts the in-flight GPT call, the Cartesia fetch and the WebSocket instead of letting them bill to completion. |
| Admin seeding | [`api/questions/seed`](frontend/src/app/api/questions/seed/route.ts) | Needs the `x-seed-secret` header (constant-time compare) on top of a login; without `SEED_SECRET` configured the route is a 404. |

---

## Data model

Four Mongoose schemas ([`lib/models/`](frontend/src/lib/models/)):

| Model | Purpose | Key fields |
|---|---|---|
| **User** | Account | `email` (unique), `password` (bcrypt), `firstName`, `lastName`, timestamps |
| **Question** | Question bank | `category`, `difficulty`, `competency`, `question`, `lookingFor`, `pointsToCover[]`, `expectedKeywords[]` · compound index on `{category, difficulty}` |
| **InterviewSession** | A live/finished run | `userId`, `status`, `difficulty`, `categories[]`, `questionIds[]`, `currentIndex`, `answers[]`, `overallScore`, `durationMinutes` |
| **Session** | Dashboard summary row | `userId`, `type` (mock/practice), `interviewType`, `title`, `score`, `durationMinutes`, `category` |

Each `InterviewSession.answers[]` entry embeds the graded result inline: `{ questionId, transcript, score, strengths[], improvements[], sampleAnswer, answeredAt }`.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js **14.2** (App Router) · React **18.3** |
| Language | TypeScript 5 |
| Styling | Tailwind CSS **3.4** · `tailwindcss-animate` · shadcn-style UI (Radix Slot + CVA) |
| Motion / Icons | Framer Motion **12** · Lucide |
| Database | MongoDB · Mongoose **9.13** |
| Auth | JWT via **jose 6** (HS256, httpOnly cookie) · **bcryptjs 3** (12 rounds) |
| LLM | OpenAI **gpt-4o-mini** (overridable via `OPENAI_MODEL`) through the Vercel **AI SDK** (`ai@6` + `@ai-sdk/openai@3`) |
| Text-to-Speech | **Cartesia Sonic-3** — token-streamed WebSocket + SSE (`ws@8`) |
| Speech-to-Text | **Web Speech API** (browser-native) |
| Video Avatar | **Simli** (`simli-client@3`, WebRTC via LiveKit transport) |
| Validation | Zod **4** |

> **Note:** there is no `cartesia` or `openai` npm package here. Cartesia is spoken to directly over WebSocket/SSE (the token-streaming trick needs raw socket access), and OpenAI is reached through `@ai-sdk/openai`.

---

## Project structure

```
prepwise/
├── frontend/                         # the shipped Next.js app  (package: prepwise)
│   └── src/
│       ├── app/
│       │   ├── (dashboard)/          # shared dashboard layout
│       │   │   ├── dashboard/        # home — readiness overview + recent activity
│       │   │   ├── analytics/        # paginated session history
│       │   │   ├── practice/         # setup  →  [id] live room  →  [id]/results
│       │   │   └── mock-interview/   # setup  →  [id] avatar room
│       │   ├── auth/                 # login / signup
│       │   └── api/
│       │       ├── auth/             # signin · signup · signout · me   (jose JWT)
│       │       ├── dashboard/        # readiness + activity aggregation
│       │       ├── interview/        # start · [id]/current · answer · end · summary
│       │       ├── sessions/         # paginated session list
│       │       ├── questions/seed/   # seed the bank from the Google Sheet
│       │       ├── tts/              # ★ token-streamed TTS (Cartesia WS + SSE)
│       │       └── simli/token/      # avatar WebRTC session tokens
│       ├── hooks/
│       │   ├── useSpeechRecognition.ts   # browser STT + auto-restart
│       │   ├── useStreamingAudio.ts      # gap-less PCM playback (Web Audio)
│       │   ├── useSimliAvatar.ts         # WebRTC avatar + 24→16 kHz downsample
│       │   └── useAuth.ts
│       ├── lib/
│       │   ├── evaluate-answer.ts        # ★ rubric, streaming eval, keyword fallback, guidance
│       │   ├── finalize-session.ts       # one idempotent "close session + dashboard row"
│       │   ├── rate-limit.ts             # Mongo-backed fixed-window limiter
│       │   ├── auth.ts / auth-guard.ts   # jose sign / verify / withAuth
│       │   ├── mongodb.ts                # connection singleton (lazy, retries after failure)
│       │   ├── models/                   # User · Question · InterviewSession · Session
│       │   ├── questions/                # selection, CSV parser (+ check), Google-Sheet import
│       │   └── client/                   # browser helpers: API fetch, NDJSON reader, shared types
│       ├── context/                      # auth + providers
│       ├── middleware.ts                 # edge route protection
│       └── components/                   # landing, dashboard shell, shadcn ui
└── did-experiment/                   # early D-ID / LangChain avatar prototype (not shipped)
```

---

## Getting started

### Prerequisites

- Node.js 18.17+
- A MongoDB instance (Atlas or local)
- API keys: **OpenAI**, **Cartesia**, **Simli**
- A Google Sheet of questions, shared as "anyone with the link can view", with columns in this order: `Question ID, Category, Question, Difficulty, Competency, Expected Keywords, Source`

### Install & run

```bash
cd frontend
npm install
cp .env.example .env.local   # or create it from the block below
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

**First-run seeding:** the question bank starts empty, and `/start` returns a 404 ("seed questions first") until it's populated. Set `SEED_SECRET` and `QUESTIONS_SHEET_ID`, sign up in the app, then call the admin-only seed route with your session cookie:

```bash
curl -X POST http://localhost:3000/api/questions/seed \
  -H "x-seed-secret: $SEED_SECRET" \
  -H "cookie: token=<your session cookie>"
```

Scripts: `dev` · `build` · `start` · `lint` (standard `next` commands). `npm run build` needs no env vars — config is only read at request time. To check the CSV parser: `node --experimental-strip-types src/lib/questions/parse-csv.check.ts`.

> Speech-to-text uses the browser-native Web Speech API — use **Chrome** (or another Chromium browser). Practice mode falls back to a typed answer where speech isn't available; mock mode needs it and says so up front.

### Environment variables

Create `frontend/.env.local`:

```env
# Required
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string_32+_chars    # signs the HS256 session JWT
CARTESIA_API_KEY=your_cartesia_api_key       # spoken questions & feedback
SIMLI_API_KEY=your_simli_api_key             # mock-interview avatar

# Optional
OPENAI_API_KEY=your_openai_api_key           # omit → keyword-match scoring, no spoken coaching
OPENAI_MODEL=gpt-4o-mini                     # default shown
CARTESIA_VOICE_ID=                           # defaults to Linda's voice
DNS_SERVERS=1.1.1.1,8.8.8.8                  # only if your resolver fails mongodb+srv lookups

# Seeding only
SEED_SECRET=another_long_random_string       # unset → the seed route is disabled (404)
QUESTIONS_SHEET_ID=your_google_sheet_id
```

---

## Notes & known rough edges

Being honest about the seams — this was built in an 8-week sprint:

- **Not shipped yet, and labelled that way in the UI:** the *Custom / job-board import* question category, CV upload for personalized questions, and the phone / one-way mock formats all show a "Coming soon" badge. Only the four built-in categories and the video mock interview are wired end to end.
- **Silence detection lives in the mock-interview page, not the STT hook.** Mock mode auto-submits after ~5 s of silence (10 s if you've said under three words) and pauses those timers while muted or when the End dialog is open; practice mode uses an explicit *Submit Answer* button.
- **The ~300 ms first-audio figure is a target, not a measurement.** It's a design comment in the TTS route (see [Signature engineering](#signature-engineering-token-streamed-voice-feedback)). The verified, architectural win is that audio begins after the first ~60-character phrase rather than the whole response.
- **`gpt-4o-mini` everywhere.** Evaluation, coaching, and guidance all use the same small model — cheap and fast, deliberately, for a practice tool. `OPENAI_MODEL` swaps it in one place.
- **Rate limiting is fixed-window**, so a burst straddling a window boundary can reach 2× the limit. Fine at this scale; a sliding window or Redis is the upgrade path.
- **Next.js 14.** Two `npm audit` advisories (Next.js and its bundled PostCSS) are only fixed in Next 16; the major-version migration hasn't been done yet.
- **Test coverage is thin** — the CSV parser has an assert-based check; the voice, avatar and scoring flows are verified by hand.
- **`did-experiment/`** is the early D-ID + LangChain avatar prototype, kept for reference — the latency and lip-sync results there are why the shipped app uses Simli + Cartesia. See its [README](did-experiment/README.md).

---

## Team

PrepWise was built by a four-person team in **Collabsprint**, a sprint program that pairs engineers with a product manager, a designer and industry mentors to ship a real product in eight weeks.

| Name | Role |
|------|------|
| **Linda Umegboro** | Product Manager |
| **Sarah Igbinosa** | UI/UX Designer |
| **Tijani Abiola** | Software Developer |
| **Jayeoba Victor** | Full-Stack Developer · AI/ML |

### Mentors

| Name | Role |
|------|------|
| **Damola (Oyindamola Akinleye)** | Program Lead |
| **Ashley Lim** | Mentor |
| **Hyunhee Ahn** | UX Designer @ Amazon |
| **Noris Atsina** | Mentor |

<div align="center">
<sub>Built during Collabsprint · <a href="https://prepwise-prod.vercel.app/">prepwise-prod.vercel.app</a></sub>
</div>
