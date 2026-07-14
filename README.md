<div align="center">

# PrepWise

### Rehearse the interview before the interview.

An AI interview-prep platform that runs two modes on one engine — a **coached practice room** that scores every answer in real time, and a **no-hints mock interview** with a lip-synced video avatar that talks back over WebRTC. Speak your answer, get it transcribed live, and hear structured feedback in a natural voice **after the first phrase, not after the full response**.

Built during an 8-week product sprint. The hard part wasn't the AI — it was the latency budget: **time-to-first-audio was cut from 3–4s to a few hundred milliseconds** by streaming GPT tokens straight into the TTS socket instead of waiting for a finished sentence.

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

<sub><b>Dashboard</b> · at-a-glance readiness — total sessions, practice hours, technical vs. behavioural readiness, and a feed of recent sessions each with its own feedback.</sub>

<br/><br/>

<table>
<tr>
<td width="50%" valign="top">
<img src="https://res.cloudinary.com/dsywwgmcs/image/upload/v1775470183/prepwise-3_lr47sh.png" alt="Practice setup wizard — step 1 of 3, multi-select question categories" />
<br/>
<sub><b>Practice setup</b> · a 3-step wizard. Pick any mix of Technical, Behavioural, Product, Introduction, or import Custom questions from a job board.</sub>
</td>
<td width="50%" valign="top">
<img src="https://res.cloudinary.com/dsywwgmcs/image/upload/v1775470184/prepwise-1_bdewzs.png" alt="Mock interview — Simli video avatar interviewer with participant tiles and a live transcript" />
<br/>
<sub><b>Mock interview</b> · a full video-call simulation. A lip-synced Simli avatar asks the questions while a live transcript captures both sides — no hints, just like the real thing.</sub>
</td>
</tr>
</table>

</div>

---

## Two modes, one engine

PrepWise is built on a single interview engine — question selection, speech-to-text, evaluation, and voice — with two very different front ends bolted on top.

| | **Practice mode** | **Mock interview** |
|---|---|---|
| **Feel** | A coach in your ear | The real thing |
| **Coaching** | Real-time hints — what the interviewer is *looking for* and *points to cover* | None. You're on your own |
| **Voice** | "Linda" reads back structured feedback after each answer | Avatar asks, listens, moves on |
| **Face** | Voice only | Simli video avatar with WebRTC lip-sync |
| **Scoring** | Per-answer 0–100 breakdown, immediately | Session-level results at the end |
| **Flow** | You control the pace | Warmup → pleasantries → questions, auto-advancing |

Both modes share the same hands-free loop: **silence detection auto-submits your answer**, so you never touch the keyboard mid-thought.

---

## How an answer becomes a score

```mermaid
flowchart LR
    Mic["🎙 You speak"] --> STT["Web Speech API<br/><sub>live transcript</sub>"]
    STT --> Silence["Silence detector<br/><sub>auto-submit</sub>"]
    Silence --> Eval["evaluate-answer.ts<br/><sub>gpt-4o-mini · streamObject</sub>"]
    Eval --> Score["Score 0–100<br/><sub>4 dimensions × 0–25</sub>"]
    Eval --> Voice["Cartesia Sonic-3<br/><sub>token-streamed TTS</sub>"]
    Voice --> Ear["🔊 Spoken feedback"]
    Score --> UI["Breakdown +<br/>strengths / fixes"]

    classDef ai fill:#6C4DF6,stroke:#6C4DF6,color:#fff,stroke-width:2px;
    classDef io fill:#0B1216,stroke:#1FD3FF,color:#F4F6F8,stroke-width:2px;
    class Eval,Voice ai
    class Mic,Ear,Score io
```

### The scoring rubric

Every spoken answer is scored by `gpt-4o-mini` against a Zod-typed rubric in [`lib/evaluate-answer.ts`](frontend/src/lib/evaluate-answer.ts). Four dimensions, each **0–25**, summed to a **0–100** total:

| Dimension | Weight | What it measures |
|---|---|---|
| **Relevance** | 0–25 | How directly the answer addresses the question asked |
| **Coverage** | 0–25 | How many of the expected topics / keywords it hits |
| **Clarity** | 0–25 | Structure and logical flow — STAR method is rewarded |
| **Depth** | 0–25 | Concrete examples, metrics, and specifics over generalities |

The model returns `strengths`, `improvements`, and a `sampleAnswer` alongside the numbers, and is calibrated *generously for spoken answers* (a solid verbal answer lands 55–70, not a written-essay 90). If `OPENAI_API_KEY` is absent or the call fails, it degrades gracefully to a keyword-match fallback so the app never hard-stops.

---

## The latency story

The feature that took the most engineering isn't visible in a screenshot: **you hear feedback almost as soon as the model starts thinking it.**

The naive path — generate the full feedback, hand the finished text to a TTS API, play the result — costs 3–4 seconds of dead air. PrepWise instead pipes **GPT tokens directly into a Cartesia WebSocket** as they stream in:

```mermaid
sequenceDiagram
    participant GPT as gpt-4o-mini
    participant Buf as Token buffer
    participant Cartesia as Cartesia WS (sonic-3)
    participant Client as Browser (Web Audio)

    loop token by token
        GPT->>Buf: stream text token
        Note over Buf: flush at 60 chars<br/>(continue: true)
        Buf->>Cartesia: partial phrase
        Cartesia-->>Client: base64 PCM chunk
        Client->>Client: s16le → Float32,<br/>gap-less schedule
    end
    Note over Client: audio begins after the<br/>FIRST phrase, not the full answer
```

- **Feedback mode** streams GPT → Cartesia WebSocket, flushing to the voice engine every ~60 characters (`continue: true`), so speech begins after the first phrase instead of the whole response. *(The ~300 ms target lives as a design note in [`api/tts/route.ts`](frontend/src/app/api/tts/route.ts) — the win is architectural: no wait for a finished sentence.)*
- **Templated speech** (questions, warmups, transitions) skips GPT entirely and hits Cartesia's **SSE** endpoint with pre-written text — even faster.
- The browser plays it back with the **Web Audio API** at 24 kHz, buffering ~200 ms PCM windows and scheduling them gap-lessly so there are no clicks between chunks.
- For the avatar, that same 24 kHz PCM is **downsampled to 16 kHz on the fly** and fed to Simli in 960-byte frames to drive lip-sync.

Audio format throughout: `pcm_s16le`, 24 kHz, `container: raw`, model `sonic-3`.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) · React 18 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3 · `tailwindcss-animate` · shadcn-style UI (Radix Slot + CVA) |
| Motion / Icons | Framer Motion · Lucide |
| Database | MongoDB · Mongoose 9 |
| Auth | JWT via **jose** (HS256) in an httpOnly cookie · bcryptjs |
| LLM | OpenAI **gpt-4o-mini** via the Vercel **AI SDK** (`ai` + `@ai-sdk/openai`) |
| Text-to-Speech | **Cartesia Sonic-3** — token-level streaming over raw WebSocket + SSE (`ws`) |
| Speech-to-Text | **Web Speech API** (browser-native) |
| Video Avatar | **Simli** (`simli-client`, WebRTC via LiveKit transport, real-time lip-sync) |
| Validation | Zod |

> **Note:** there is no `cartesia` or `openai` npm package in the app — Cartesia is called directly over WebSocket/SSE, and OpenAI is reached through `@ai-sdk/openai`. That's deliberate: the token-streaming trick needs raw socket access.

---

## Project structure

```
prepwise/
├── frontend/                         # the shipped Next.js app
│   └── src/
│       ├── app/
│       │   ├── (dashboard)/          # shared dashboard layout
│       │   │   ├── dashboard/        # home — readiness overview + recent activity
│       │   │   ├── analytics/        # performance trends over time
│       │   │   ├── practice/         # coached sessions  →  [id]/results
│       │   │   └── mock-interview/   # avatar interview   →  [id]
│       │   ├── auth/                 # login / signup
│       │   └── api/
│       │       ├── auth/             # signin · signup · signout · me   (jose JWT)
│       │       ├── dashboard/        # readiness + activity data
│       │       ├── interview/        # start · answer · current · end · summary
│       │       ├── sessions/         # session list
│       │       ├── questions/seed/   # question bank seeding
│       │       ├── tts/              # ★ token-streamed TTS (Cartesia WS + SSE)
│       │       └── simli/token/      # avatar WebRTC session tokens
│       ├── hooks/
│       │   ├── useSpeechRecognition.ts   # browser speech-to-text
│       │   ├── useStreamingAudio.ts      # gap-less PCM playback (Web Audio)
│       │   └── useSimliAvatar.ts         # WebRTC avatar + PCM downsampling
│       ├── lib/
│       │   ├── evaluate-answer.ts        # ★ scoring rubric & AI evaluation
│       │   ├── auth.ts / auth-guard.ts   # jose JWT sign / verify / withAuth
│       │   ├── mongodb.ts                # connection singleton
│       │   ├── models/                   # Mongoose schemas
│       │   └── questions/                # selection + job-board import
│       └── components/                   # landing, dashboard shell, shadcn ui
└── did-experiment/                   # early D-ID / LangChain avatar prototype (not shipped)
```

---

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB instance (Atlas or local)
- API keys: **OpenAI**, **Cartesia**, **Simli**

### Install & run

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
OPENAI_API_KEY=your_openai_api_key
CARTESIA_API_KEY=your_cartesia_api_key
SIMLI_API_KEY=your_simli_api_key
```

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. On first run, seed the question bank via the `api/questions/seed` route.

> Speech-to-text uses the browser-native Web Speech API — use **Chrome** (or another Chromium browser) for the fullest support.

---

## Team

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
<sub>Built during an 8-week product sprint · <a href="https://prepwise-prod.vercel.app/">prepwise-prod.vercel.app</a></sub>
</div>
