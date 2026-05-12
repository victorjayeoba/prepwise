"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition"
import { useStreamingAudio } from "@/hooks/useStreamingAudio"

interface QuestionData {
  id: string
  text: string
  category: string
  competency: string
  lookingFor: string
  pointsToCover: string[]
}

interface Progress {
  current: number
  total: number
}

interface Evaluation {
  score?: number
  relevance?: number
  coverage?: number
  clarity?: number
  depth?: number
  strengths?: string[]
  improvements?: string[]
  sampleAnswer?: string
}

type SessionPhase =
  | "loading"
  | "speaking-question"
  | "answering"
  | "submitting"
  | "speaking-feedback"
  | "feedback"
  | "ended"
  | "error"

export default function PracticeSessionPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.id as string

  const [phase, setPhase] = useState<SessionPhase>("loading")
  const [question, setQuestion] = useState<QuestionData | null>(null)
  const [progress, setProgress] = useState<Progress>({ current: 1, total: 5 })
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [userName, setUserName] = useState("")
  const [error, setError] = useState("")
  const [transcriptOpen, setTranscriptOpen] = useState(true)
  const [isMuted, setIsMuted] = useState(false)
  const [isEnding, setIsEnding] = useState(false)

  const { transcript, isListening, isSupported, start, stop, reset } = useSpeechRecognition()
  const { play, stop: stopAudio, isSpeaking } = useStreamingAudio()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [manualTranscript, setManualTranscript] = useState("")

  const currentTranscript = isSupported ? transcript : manualTranscript

  // Speak the question aloud via streaming TTS
  const speakQuestion = useCallback(async (questionText: string, name: string, isFirst: boolean) => {
    setPhase("speaking-question")
    try {
      await play("/api/tts", { mode: "question", text: questionText, userName: name, isFirstQuestion: isFirst })
    } catch {
      // Audio failed — continue to answering phase silently
    }
    setPhase("answering")
  }, [play])

  // Speak feedback via streaming TTS
  const speakFeedback = useCallback(async (eval_: Evaluation, questionText: string, name: string) => {
    try {
      await play("/api/tts", { mode: "feedback", evaluation: eval_, question: questionText, userName: name })
    } catch {
      // Audio failed — keep showing text feedback
    }
  }, [play])

  // Fetch current question
  const fetchQuestion = useCallback(async () => {
    try {
      setPhase("loading")
      const res = await fetch(`/api/interview/${sessionId}/current`)
      const data = await res.json()

      if (!res.ok) {
        if (data.status === "completed" || data.status === "abandoned") {
          router.replace(`/practice/${sessionId}/results`)
          return
        }
        setError(data.error || "Failed to load question")
        setPhase("error")
        return
      }

      setQuestion(data.question)
      setProgress(data.progress)
      if (data.userName) setUserName(data.userName)
      setEvaluation(null)
      reset()
      setManualTranscript("")

      // Linda reads the question aloud
      speakQuestion(data.question.text, data.userName || "", data.progress.current === 1)
    } catch {
      setError("Failed to connect to server")
      setPhase("error")
    }
  }, [sessionId, router, reset, speakQuestion])

  useEffect(() => {
    fetchQuestion()
  }, [fetchQuestion])

  // Auto-start listening when entering answering phase
  useEffect(() => {
    if (phase === "answering" && isSupported && !isMuted) {
      start()
    }
    return () => {
      if (isListening) stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isSupported])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (next) {
        stop()
      } else if (phase === "answering" && isSupported) {
        start()
      }
      return next
    })
  }, [stop, start, phase, isSupported])

  const handleSkipAudio = useCallback(() => {
    stopAudio()
    if (phase === "speaking-question") {
      setPhase("answering")
    }
  }, [stopAudio, phase])

  const handleSubmitAnswer = useCallback(async () => {
    const text = currentTranscript.trim()
    if (!text) return

    if (isListening) stop()
    setPhase("submitting")

    try {
      const res = await fetch(`/api/interview/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: text }),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || "Failed to submit answer")
        setPhase("error")
        return
      }

      const contentType = res.headers.get("Content-Type") || ""

      // Handle streaming NDJSON response (Vercel AI SDK path)
      if (contentType.includes("ndjson") && res.body) {
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""
        let finalData: { evaluation: Evaluation; nextStatus: string; progress: Progress } | null = null

        setPhase("speaking-feedback") // show feedback card early

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split("\n")
          buffer = lines.pop() || ""

          for (const line of lines) {
            if (!line.trim()) continue
            const msg = JSON.parse(line)

            if (msg.type === "partial" && msg.data) {
              // Progressively update evaluation as fields stream in
              // Compute score from sub-scores as they arrive
              const merged = { ...msg.data }
              const r = merged.relevance ?? 0
              const cov = merged.coverage ?? 0
              const cl = merged.clarity ?? 0
              const d = merged.depth ?? 0
              if (r || cov || cl || d) {
                merged.score = Math.min(100, r + cov + cl + d)
              }
              setEvaluation((prev) => ({ ...prev, ...merged }))
            } else if (msg.type === "done" && msg.data) {
              finalData = msg.data
              setEvaluation(msg.data.evaluation)
              setProgress(msg.data.progress)
            }
          }
        }

        if (finalData) {
          if (finalData.nextStatus === "completed") {
            setPhase("ended")
          }

          // Linda gives spoken feedback after streaming completes
          speakFeedback(finalData.evaluation, question?.text || "", userName).then(() => {
            setPhase((prev) =>
              prev === "speaking-feedback" ? "feedback" : prev
            )
          })
        }
      } else {
        // Fallback: non-streaming JSON response (keyword scoring path)
        const data = await res.json()
        setEvaluation(data.evaluation)
        setProgress(data.progress)

        if (data.nextStatus === "completed") {
          setPhase("ended")
        } else {
          setPhase("speaking-feedback")
        }

        if (data.evaluation) {
          speakFeedback(data.evaluation, question?.text || "", userName).then(() => {
            setPhase((prev) =>
              prev === "speaking-feedback" ? "feedback" : prev
            )
          })
        }
      }
    } catch {
      setError("Failed to submit answer")
      setPhase("error")
    }
  }, [currentTranscript, sessionId, isListening, stop, speakFeedback, question, userName])

  const handleNextQuestion = useCallback(() => {
    stopAudio()
    fetchQuestion()
  }, [fetchQuestion, stopAudio])

  const handleEndSession = useCallback(async () => {
    stopAudio()
    if (isListening) stop()
    setIsEnding(true)

    try {
      const res = await fetch(`/api/interview/${sessionId}/end`, {
        method: "POST",
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || "Failed to end session")
        setIsEnding(false)
        return
      }
      router.push(`/practice/${sessionId}/results`)
    } catch {
      setError("Failed to end session")
      setIsEnding(false)
    }
  }, [sessionId, router, isListening, stop, stopAudio])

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
            ? isSupported
              ? isListening
                ? "Listening... start speaking your answer"
                : "Microphone is muted. Unmute to start recording."
              : "Speech recognition not supported. Type your answer below."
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
          onClick={() => { setPhase("loading"); fetchQuestion() }}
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
                </div>
                <div className="relative aspect-video bg-gradient-to-br from-[var(--btn-danger)] to-[var(--btn-primary)] rounded-lg overflow-hidden">
                  <div className="absolute bottom-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                    You
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-6">
                <button
                  onClick={toggleMute}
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
            </div>

            {/* Desktop transcript — content-sized, shrinks & scrolls if needed */}
            <div className="hidden lg:flex flex-col shrink min-h-0 border border-border rounded-lg">
              <button
                onClick={() => setTranscriptOpen((prev) => !prev)}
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

            {/* Textarea fallback for browsers without STT */}
            {!isSupported && phase === "answering" && (
              <div className="shrink-0 border border-border rounded-lg p-4">
                <textarea
                  ref={textareaRef}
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
                  <button onClick={() => setTranscriptOpen(false)}>
                    <ChevronUp size={20} className="text-[var(--text-body)]" />
                  </button>
                </div>
                {transcriptContent}
              </div>
            )}

            {/* Feedback card — shown after evaluation */}
            {(phase === "speaking-feedback" || phase === "feedback" || phase === "ended") && evaluation && (
              <div className="border border-border rounded-lg p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[var(--text-heading)]">
                    Answer Feedback
                  </h3>
                  {evaluation.score != null && (
                    <span className={cn(
                      "text-lg font-bold",
                      evaluation.score >= 70 ? "text-green-600" : evaluation.score >= 40 ? "text-yellow-600" : "text-[var(--btn-danger)]"
                    )}>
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
                        <span className={cn(
                          "text-sm font-bold",
                          value != null && value >= 18 ? "text-green-600" : value != null && value >= 10 ? "text-yellow-600" : "text-[var(--btn-danger)]"
                        )}>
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

            {/* Submitting state */}
            {phase === "submitting" && (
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
