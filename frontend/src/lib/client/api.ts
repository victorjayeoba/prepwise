// Client-side API helpers and shared response types.

export interface QuestionData {
  id: string
  text: string
  category: string
  competency: string
  lookingFor: string
  pointsToCover: string[]
}

export interface Progress {
  current: number
  total: number
}

export interface Evaluation {
  score?: number
  relevance?: number
  coverage?: number
  clarity?: number
  depth?: number
  strengths?: string[]
  improvements?: string[]
  sampleAnswer?: string
}

export interface CurrentQuestion {
  question: QuestionData
  questionIndex: number
  progress: Progress
  userName?: string
}

export interface AnswerResult {
  evaluation: Evaluation
  nextStatus: "completed" | "has_next"
  progress: Progress
}

const JSON_HEADERS = { "Content-Type": "application/json" }

/** fetch() for authenticated /api routes: a 401 means the session expired, so go sign in again. */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init)
  if (res.status === 401) window.location.assign("/auth")
  return res
}

/** The `{ error }` message from a failed response, or `fallback` if the body isn't that JSON. */
export async function readError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null)
  return typeof data?.error === "string" && data.error ? data.error : fallback
}

/** A failed API call; `status` is the HTTP status, or 0 for an error reported mid-stream. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

/** Yields one parsed object per line of an NDJSON stream. */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  for (;;) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })
    const lines = buffer.split("\n")
    buffer = done ? "" : (lines.pop() ?? "")
    for (const line of lines) {
      if (line.trim()) yield JSON.parse(line)
    }
    if (done) return
  }
}

/** The session's current question, or null when the session is already over. */
export async function fetchCurrent(sessionId: string, signal?: AbortSignal): Promise<CurrentQuestion | null> {
  const res = await apiFetch(`/api/interview/${sessionId}/current`, { signal })
  if (res.ok) return res.json()
  const data = await res.json().catch(() => null)
  if (data?.status === "completed" || data?.status === "abandoned") return null
  throw new Error(data?.error || "Failed to load question")
}

/**
 * Submits an answer and reads the NDJSON evaluation stream.
 * Resolves only on the terminal `done` line; throws ApiError on HTTP errors and on an `error` line.
 * A 409 means questionIndex is stale (already answered / session moved on): re-fetch /current.
 * After an `error` line the question may already be claimed, so re-fetch /current before retrying too.
 */
export async function submitAnswer(
  sessionId: string,
  transcript: string,
  questionIndex: number,
  { signal, onPartial }: { signal?: AbortSignal; onPartial?: (partial: Evaluation) => void } = {}
): Promise<AnswerResult> {
  const res = await apiFetch(`/api/interview/${sessionId}/answer`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ transcript, questionIndex }),
    signal,
  })
  if (!res.ok || !res.body) throw new ApiError(await readError(res, "Failed to submit answer"), res.status)

  for await (const line of readNdjson(res.body)) {
    const msg = line as { type?: string; data?: unknown; error?: string }
    if (msg.type === "partial" && msg.data) onPartial?.(msg.data as Evaluation)
    else if (msg.type === "done" && msg.data) return msg.data as AnswerResult
    else if (msg.type === "error") throw new ApiError(msg.error || "Failed to evaluate your answer", 0)
  }
  throw new ApiError("The evaluation stopped before it finished. Please try again.", 0)
}
