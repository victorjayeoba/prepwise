"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition"
import { useStreamingAudio } from "@/hooks/useStreamingAudio"
import {
  ApiError,
  apiFetch,
  errorMessage,
  fetchCurrent,
  readError,
  submitAnswer,
  type Evaluation,
  type Progress,
  type QuestionData,
} from "@/lib/client/api"
import { scoreColor } from "@/lib/client/format"

type SessionPhase =
  | "loading"
  | "speaking-question"
  | "answering"
  | "submitting" // evaluation is streaming in; feedback card fills progressively
  | "speaking-feedback"
  | "feedback"
  | "ended"
  | "error"

/** Partial evaluations arrive without a total; show the sum of the sub-scores so far. */
function withRunningScore(partial: Evaluation): Evaluation {
  const sum = (partial.relevance ?? 0) + (partial.coverage ?? 0) + (partial.clarity ?? 0) + (partial.depth ?? 0)
  return sum ? { ...partial, score: Math.min(100, sum) } : partial
}

export default function PracticeSessionPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.id as string

  const [phase, setPhase] = useState<SessionPhase>("loading")
  const [question, setQuestion] = useState<QuestionData | null>(null)
  const [questionIndex, setQuestionIndex] = useState<number | null>(null)
  const [progress, setProgress] = useState<Progress>({ current: 1, total: 5 })
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [userName, setUserName] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [endError, setEndError] = useState("")
  const [transcriptOpen, setTranscriptOpen] = useState(true)
  const [isMuted, setIsMuted] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const [manualTranscript, setManualTranscript] = useState("")

  const {
    transcript,
    isListening,
    isSupported,
    error: speechError,
    start,
    stop,
    reset,
  } = useSpeechRecognition()
  const { play, stop: stopAudio, unblock: unblockAudio, isSpeaking, isBlocked: isAudioBlocked } = useStreamingAudio()

  // In-flight question load / answer stream; aborted when superseded or on unmount.
  const loadAbortRef = useRef<AbortController | null>(null)
  const answerAbortRef = useRef<AbortController | null>(null)

  // Type instead of speaking when the browser has no speech recognition or the mic failed.
  const isTyping = !isSupported || !!speechError
  const currentTranscript = isTyping ? manualTranscript : transcript

  // Linda speaks via streaming TTS; a failure (e.g. rate limit) is shown, never blocks the session.
  const speak = useCallback(async (body: Record<string, unknown>) => {
    const err = await play("/api/tts", body)
    setNotice(err ?? "")
  }, [play])

  const loadQuestion = useCallback(async () => {
    loadAbortRef.current?.abort()
    const controller = new AbortController()
    loadAbortRef.current = controller
    const { signal } = controller

    setPhase("loading")
    try {
      const data = await fetchCurrent(sessionId, signal)
      if (signal.aborted) return
      if (!data) {
        router.replace(`/practice/${sessionId}/results`)
        return
      }

      setQuestion(data.question)
      setQuestionIndex(data.questionIndex)
      setProgress(data.progress)
      setUserName(data.userName ?? "")
      setEvaluation(null)
      reset()
      setManualTranscript("")

      // Linda reads the question aloud
      setPhase("speaking-question")
      await speak({
        mode: "question",
        text: data.question.text,
        userName: data.userName ?? "",
        isFirstQuestion: data.progress.current === 1,
      })
      if (!signal.aborted) setPhase((p) => (p === "speaking-question" ? "answering" : p))
    } catch (err) {
      if (signal.aborted) return
      setError(errorMessage(err, "Failed to connect to server"))
      setPhase("error")
    }
  }, [sessionId, router, reset, speak])

  useEffect(() => {
    loadQuestion()
    return () => {
      loadAbortRef.current?.abort()
      answerAbortRef.current?.abort()
      stopAudio()
    }
  }, [loadQuestion, stopAudio])

  // Listen while answering, unless muted
  useEffect(() => {
    if (phase !== "answering" || isMuted) return
    start()
    return stop
  }, [phase, isMuted, start, stop])

  const handleSkipAudio = useCallback(() => {
    stopAudio()
    if (phase === "speaking-question") {
      setPhase("answering")
    }
  }, [stopAudio, phase])

  const handleSubmitAnswer = useCallback(async () => {
    const text = currentTranscript.trim()
    if (!text || questionIndex === null) return

    stop()
    setPhase("submitting")
    setEvaluation(null)

    answerAbortRef.current?.abort()
    const controller = new AbortController()
    answerAbortRef.current = controller
    const { signal } = controller

    try {
      const result = await submitAnswer(sessionId, text, questionIndex, {
        signal,
        onPartial: (partial) => {
          if (!signal.aborted) setEvaluation(withRunningScore(partial))
        },
      })
      if (signal.aborted) return

      setEvaluation(result.evaluation)
      setProgress(result.progress)
      // "Next Question" only appears from here on, after the terminal "done" line
      setPhase(result.nextStatus === "completed" ? "ended" : "speaking-feedback")

      // Linda gives spoken feedback
      await speak({ mode: "feedback", evaluation: result.evaluation, question: question?.text ?? "", userName })
      if (!signal.aborted) setPhase((p) => (p === "speaking-feedback" ? "feedback" : p))
    } catch (err) {
      if (signal.aborted) return
      if (err instanceof ApiError && err.status === 409) {
        // Already answered or the session moved on: reload from the server's current state
        loadQuestion()
        return
      }
      // Retry reloads /current: after an error line the answer may have been recorded anyway
      setError(errorMessage(err, "Failed to submit answer"))
      setPhase("error")
    }
  }, [currentTranscript, questionIndex, sessionId, stop, speak, question, userName, loadQuestion])

  const handleNextQuestion = useCallback(() => {
    answerAbortRef.current?.abort()
    stopAudio()
    loadQuestion()
  }, [loadQuestion, stopAudio])

  const handleEndSession = useCallback(async () => {
    answerAbortRef.current?.abort()
    stopAudio()
    stop()
    setIsEnding(true)
    setEndError("")

    try {
      const res = await apiFetch(`/api/interview/${sessionId}/end`, {
        method: "POST",
      })
      if (!res.ok) {
        setEndError(await readError(res, "Failed to end session"))
        setIsEnding(false)
        return
      }
      router.push(`/practice/${sessionId}/results`)
    } catch {
      setEndError("Failed to end session. Check your connection and try again.")
      setIsEnding(false)
    }
  }, [sessionId, router, stop, stopAudio])

  const progressPercent = (progress.current / progress.total) * 100

  // Transcript display
  const transcriptContent = (
    <div className="flex flex-col gap-3">
      {currentTranscript ? (
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-[var(--text-heading)]">You</p>
            {isListening && (
              <span className="w-2 h-2 rounded-full bg-[var(--btn-danger)] animate-pulse" />
            )}
          </div>
          <p className="text-sm text-[var(--text-body)] mt-1">{currentTranscript}</p>
        </div>
      ) : (
        <p className="text-sm text-[var(--text-body)] italic">
          {phase === "answering"
            ? !isSupported
              ? "Speech recognition isn't supported in this browser. Type your answer below."
              : speechError
                ? `${speechError} You can type your answer below.`
                : isMuted
                  ? "Microphone is muted. Unmute to start recording."
                  : "Listening... start speaking your answer"
            : phase === "speaking-question"
              ? "Linda is asking the question..."
              : ""}
        </p>
      )}
    </div>
  )

  // Loading state
  if (phase === "loading") {
    return (
      <div className="flex flex-col h-[100svh] items-center justify-center gap-3">
        <Loader2 size={32} className="animate-spin text-[var(--btn-primary)]" />
        <p className="text-sm text-[var(--text-body)]">Loading question...</p>
      </div>
    )
  }

  // Error state
  if (phase === "error") {
    return (
      <div className="flex flex-col h-[100svh] items-center justify-center gap-4">
        <p className="text-sm text-[var(--btn-danger)]">{error}</p>
        <Button
          onClick={loadQuestion}
          className="bg-[var(--btn-primary)] text-white"
        >
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[100svh]">
      {/* Header */}
      <div className="shrink-0 px-5 md:px-10 pt-5 md:pt-8 pb-3 md:pb-6">
        <div className="w-full max-w-[1120px] mx-auto">
          <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--text-heading)]">
            Practice mode
          </h1>
          <p className="text-[var(--text-body)] text-sm mt-1">
            Practice with real-time AI guidance and suggested talking points
          </p>
        </div>
      </div>

      {/* Content — fills remaining viewport */}
      <div className="flex-1 min-h-0 px-5 md:px-10 pb-5 md:pb-10">
        <div className="w-full max-w-[1120px] mx-auto h-full flex flex-col lg:grid lg:grid-cols-2 gap-4 lg:gap-6">

          {/* Left column — static parts + desktop transcript */}
          <div className="shrink-0 lg:shrink lg:min-h-0 flex flex-col gap-4 lg:gap-5">
            {/* Progress */}
            <div className="shrink-0 border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-[var(--text-heading)]">Progress</p>
                <p className="text-sm text-[var(--text-body)]">
                  {progress.current} / {progress.total}
                </p>
              </div>
              <div className="w-full h-2 bg-[var(--bg-muted)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--btn-primary)] rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Video + Controls */}
            <div className="shrink-0 border border-border rounded-lg p-4 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="relative aspect-video rounded-lg overflow-hidden bg-[#0a0a1a]">
                  {/* Animated AI orb */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className={cn(
                      "relative w-16 h-16 md:w-20 md:h-20 rounded-full transition-transform duration-700",
                      isSpeaking ? "scale-110" : "scale-100"
                    )}>
                      {/* Outer glow ring */}
                      <div className={cn(
                        "absolute -inset-3 rounded-full opacity-30 blur-xl",
                        isSpeaking ? "animate-[ai-pulse_1.5s_ease-in-out_infinite]" : "animate-[ai-pulse_4s_ease-in-out_infinite]"
                      )} style={{ background: "radial-gradient(circle, #6366f1, #3b82f6, #06b6d4)" }} />
                      {/* Mid glow */}
                      <div className={cn(
                        "absolute -inset-1.5 rounded-full opacity-50 blur-md",
                        isSpeaking ? "animate-[ai-spin_3s_linear_infinite]" : "animate-[ai-spin_8s_linear_infinite]"
                      )} style={{ background: "conic-gradient(from 0deg, #6366f1, #3b82f6, #06b6d4, #8b5cf6, #6366f1)" }} />
                      {/* Core orb */}
                      <div className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 35% 35%, #818cf8, #4f46e5, #3730a3)" }} />
                      {/* Inner highlight */}
                      <div className="absolute inset-0 rounded-full opacity-60" style={{ background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4) 0%, transparent 50%)" }} />
                    </div>
                  </div>
                  <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded flex items-center gap-1.5">
                    Linda.AI
                    {isSpeaking && (
                      <span className="flex gap-[2px] items-end h-3">
                        <span className="w-[2px] bg-white rounded-full animate-pulse h-1.5" />
                        <span className="w-[2px] bg-white rounded-full animate-pulse h-3 [animation-delay:150ms]" />
                        <span className="w-[2px] bg-white rounded-full animate-pulse h-2 [animation-delay:300ms]" />
                      </span>
                    )}
                  </div>
                  {/* Skip button during speaking phases */}
                  {(phase === "speaking-question" || phase === "speaking-feedback") && isSpeaking && (
                    <button
                      onClick={handleSkipAudio}
                      className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white text-xs px-2 py-1 rounded transition-colors"
                    >
                      Skip
                    </button>
                  )}
                  {/* Autoplay was blocked (e.g. after a refresh) — one tap resumes it */}
                  {isAudioBlocked && (
                    <button
                      onClick={unblockAudio}
                      className="absolute inset-0 flex items-center justify-center bg-black/60 text-white text-sm font-medium"
                    >
                      Tap to hear Linda
                    </button>
                  )}
                </div>
                <div className="relative aspect-video bg-gradient-to-br from-[var(--btn-danger)] to-[var(--btn-primary)] rounded-lg overflow-hidden">
                  <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                    You
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-6">
                <button
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label="Mute microphone"
                  aria-pressed={isMuted}
                  className="flex flex-col items-center gap-[1px]"
                >
                  <div className="relative w-10 h-10 rounded-full flex items-center justify-center">
                    <Image src="/icons/mic.svg" alt="" width={15} height={22} />
                    {isMuted && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="block w-[2px] h-7 bg-[var(--btn-danger)] rotate-45 rounded-full" />
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[var(--text-body)]">Audio</span>
                </button>

                <button
                  onClick={() => setTranscriptOpen((prev) => !prev)}
                  className="flex flex-col items-center gap-[1px] lg:hidden"
                >
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                      transcriptOpen
                        ? "bg-[var(--btn-primary-light)]"
                        : "bg-transparent"
                    )}
                  >
                    <Image src="/icons/cc.svg" alt="" width={24} height={18} />
                  </div>
                  <span className={cn(
                    "text-xs",
                    transcriptOpen ? "text-[var(--btn-primary)] font-medium" : "text-[var(--text-body)]"
                  )}>Transcript</span>
                </button>

                <Button
                  onClick={handleEndSession}
                  disabled={isEnding}
                  className="bg-[var(--btn-danger)] hover:bg-[var(--btn-danger-hover)] text-white px-10 py-5 rounded-lg text-base"
                >
                  {isEnding ? <Loader2 size={16} className="animate-spin" /> : "End"}
                </Button>
              </div>
              {endError && (
                <p role="alert" className="text-sm text-center text-[var(--btn-danger)]">{endError}</p>
              )}
              {notice && (
                <p role="status" className="text-xs text-center text-[var(--text-body)]">{notice}</p>
              )}
            </div>

            {/* Desktop transcript — content-sized, shrinks & scrolls if needed */}
            <div className="hidden lg:flex flex-col shrink min-h-0 border border-border rounded-lg">
              <button
                onClick={() => setTranscriptOpen((prev) => !prev)}
                aria-expanded={transcriptOpen}
                className="shrink-0 w-full flex items-center justify-between p-4"
              >
                <h3 className="text-base font-bold text-[var(--text-heading)]">
                  Live Transcript
                  {isListening && (
                    <span className="ml-2 inline-block w-2 h-2 rounded-full bg-[var(--btn-danger)] animate-pulse" />
                  )}
                </h3>
                {transcriptOpen ? (
                  <ChevronUp size={20} className="text-[var(--text-body)]" />
                ) : (
                  <ChevronDown size={20} className="text-[var(--text-body)]" />
                )}
              </button>
              {transcriptOpen && (
                <div className="min-h-0 overflow-y-auto px-4 pb-4">
                  {transcriptContent}
                </div>
              )}
            </div>

            {/* Typed answer when speech recognition is unavailable or the mic failed */}
            {isTyping && phase === "answering" && (
              <div className="shrink-0 border border-border rounded-lg p-4">
                <label htmlFor="typed-answer" className="block text-sm font-semibold text-[var(--text-heading)] mb-2">
                  Your answer
                </label>
                <textarea
                  id="typed-answer"
                  value={manualTranscript}
                  onChange={(e) => setManualTranscript(e.target.value)}
                  placeholder="Type your answer here..."
                  className="w-full min-h-[80px] text-sm bg-transparent resize-none outline-none text-[var(--text-heading)] placeholder:text-[var(--text-body)]"
                />
              </div>
            )}
          </div>

          {/* Right column / scrollable area on mobile */}
          <div className="flex-1 lg:flex-none min-h-0 overflow-y-auto flex flex-col gap-4">
            {/* Mobile transcript (toggled) */}
            {transcriptOpen && (
              <div className="lg:hidden border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-[var(--text-heading)]">
                    Live Transcript
                    {isListening && (
                      <span className="ml-2 inline-block w-2 h-2 rounded-full bg-[var(--btn-danger)] animate-pulse" />
                    )}
                  </h3>
                  <button onClick={() => setTranscriptOpen(false)} aria-label="Hide transcript">
                    <ChevronUp size={20} className="text-[var(--text-body)]" />
                  </button>
                </div>
                {transcriptContent}
              </div>
            )}

            {/* Feedback card — shown after evaluation */}
            {(phase === "submitting" || phase === "speaking-feedback" || phase === "feedback" || phase === "ended") && evaluation && (
              <div className="border border-border rounded-lg p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[var(--text-heading)]">
                    Answer Feedback
                  </h3>
                  {evaluation.score != null && (
                    <span className={cn("text-lg font-bold", scoreColor(evaluation.score))}>
                      {evaluation.score}/100
                    </span>
                  )}
                </div>

                {(evaluation.relevance != null || evaluation.coverage != null || evaluation.clarity != null || evaluation.depth != null) && (
                  <div className="grid grid-cols-4 gap-2">
                    {([
                      ["Relevance", evaluation.relevance],
                      ["Coverage", evaluation.coverage],
                      ["Clarity", evaluation.clarity],
                      ["Depth", evaluation.depth],
                    ] as const).map(([label, value]) => (
                      <div key={label} className="flex flex-col items-center gap-1 p-2 rounded-lg bg-[var(--bg-muted)]">
                        <span className="text-xs text-[var(--text-body)]">{label}</span>
                        <span className={cn("text-sm font-bold", value != null ? scoreColor(value, 25) : "text-[var(--text-body)]")}>
                          {value != null ? `${value}/25` : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {evaluation.strengths && evaluation.strengths.length > 0 && (
                  <div>
                    <p className="text-sm font-semibold text-green-600 mb-1">Strengths</p>
                    <ul className="flex flex-col gap-1">
                      {evaluation.strengths.map((s, i) => (
                        <li key={i} className="flex gap-2 text-sm text-[var(--text-body)]">
                          <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-green-500" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {evaluation.improvements && evaluation.improvements.length > 0 && (
                  <div>
                    <p className="text-sm font-semibold text-yellow-600 mb-1">Areas to Improve</p>
                    <ul className="flex flex-col gap-1">
                      {evaluation.improvements.map((s, i) => (
                        <li key={i} className="flex gap-2 text-sm text-[var(--text-body)]">
                          <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-yellow-500" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {evaluation.sampleAnswer && (
                  <div>
                    <p className="text-sm font-semibold text-[var(--btn-primary)] mb-1">Sample Answer</p>
                    <p className="text-sm text-[var(--text-body)] leading-relaxed">
                      {evaluation.sampleAnswer}
                    </p>
                  </div>
                )}

                {(phase === "speaking-feedback" || phase === "feedback") && (
                  <Button
                    onClick={handleNextQuestion}
                    className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white mt-2"
                  >
                    Next Question
                  </Button>
                )}

                {phase === "ended" && (
                  <Button
                    onClick={() => router.push(`/practice/${sessionId}/results`)}
                    className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white mt-2"
                  >
                    View Results
                  </Button>
                )}
              </div>
            )}

            {/* Submitting state (until the first partial evaluation arrives) */}
            {phase === "submitting" && !evaluation && (
              <div className="border border-border rounded-lg p-5 flex items-center justify-center gap-3">
                <Loader2 size={20} className="animate-spin text-[var(--btn-primary)]" />
                <p className="text-sm text-[var(--text-body)]">Evaluating your answer...</p>
              </div>
            )}

            {/* Speaking question indicator */}
            {phase === "speaking-question" && (
              <div className="border border-border rounded-lg p-5 flex items-center justify-center gap-3">
                <span className="flex gap-[2px] items-end h-4">
                  <span className="w-[3px] bg-[var(--btn-primary)] rounded-full animate-pulse h-2" />
                  <span className="w-[3px] bg-[var(--btn-primary)] rounded-full animate-pulse h-4 [animation-delay:150ms]" />
                  <span className="w-[3px] bg-[var(--btn-primary)] rounded-full animate-pulse h-3 [animation-delay:300ms]" />
                </span>
                <p className="text-sm text-[var(--text-body)]">Linda is asking your question...</p>
              </div>
            )}

            {/* Guidance cards — shown during all question-related phases */}
            {question && (
              <div className="bg-[var(--bg-card-muted)] p-4 rounded-lg flex flex-col gap-4">
                <div className="rounded-lg bg-[hsl(var(--card))] p-5">
                  <p className="text-xs font-semibold tracking-wider text-[var(--text-body)] uppercase">
                    Practice Question
                  </p>
                  <p className="text-base md:text-lg font-bold text-[var(--text-heading)] mt-2">
                    &ldquo;{question.text}&rdquo;
                  </p>
                  <div className="flex gap-2 mt-3">
                    <span className="text-xs bg-[var(--btn-primary-light)] text-[var(--btn-primary)] px-2 py-0.5 rounded-full">
                      {question.category}
                    </span>
                    <span className="text-xs bg-[var(--bg-muted)] text-[var(--text-body)] px-2 py-0.5 rounded-full">
                      {question.competency}
                    </span>
                  </div>
                </div>

                {question.lookingFor && (
                  <div className="rounded-lg bg-[hsl(var(--card))] p-5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full border border-border bg-[hsl(var(--card))] flex items-center justify-center shrink-0">
                        <Image src="/icons/eye.svg" alt="" width={16} height={16} />
                      </div>
                      <h4 className="text-sm font-bold text-[var(--text-heading)]">
                        What they are looking for
                      </h4>
                    </div>
                    <p className="text-sm text-[var(--text-body)] mt-3 leading-relaxed">
                      {question.lookingFor}
                    </p>
                  </div>
                )}

                {question.pointsToCover.length > 0 && (
                  <div className="rounded-lg bg-[hsl(var(--card))] p-5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full border border-border bg-[hsl(var(--card))] flex items-center justify-center shrink-0">
                        <Image src="/icons/check.svg" alt="" width={16} height={16} />
                      </div>
                      <h4 className="text-sm font-bold text-[var(--text-heading)]">
                        Specific points to cover
                      </h4>
                    </div>
                    <ul className="mt-3 flex flex-col gap-3">
                      {question.pointsToCover.map((point, i) => (
                        <li key={i} className="flex gap-2 text-sm text-[var(--text-body)] leading-relaxed">
                          <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--text-body)]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Submit answer button */}
                {phase === "answering" && (
                  <Button
                    onClick={handleSubmitAnswer}
                    disabled={!currentTranscript.trim()}
                    className={cn(
                      "text-white transition-colors",
                      currentTranscript.trim()
                        ? "bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90"
                        : "bg-[var(--btn-primary)] opacity-50 cursor-not-allowed"
                    )}
                  >
                    Submit Answer
                  </Button>
                )}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}
