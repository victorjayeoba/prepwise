"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter, useParams } from "next/navigation"
import Image from "next/image"
import { X, Mic, MicOff, PhoneOff, Video, VideoOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition"
import { useStreamingAudio } from "@/hooks/useStreamingAudio"
import { useSimliAvatar } from "@/hooks/useSimliAvatar"

interface QuestionData {
  id: string
  text: string
  category: string
  competency: string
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

interface TranscriptEntry {
  speaker: string
  text: string
  time: string
}

interface Toast {
  id: string
  type: "error" | "info" | "warning"
  message: string
}

type InterviewPhase =
  | "loading"
  | "warmup-speaking"
  | "warmup-listening"
  | "warmup-followup"
  | "speaking-question"
  | "answering"
  | "submitting"
  | "ended"
  | "error"

const participants = [
  { name: "You", color: "bg-gray-900", image: null },
  { name: "Femi Adeleye", color: "bg-amber-700", image: "/image/interviewer-1.png" },
  { name: "Mabel Gutenberg", color: "bg-teal-600", image: "/image/interviewer-2.png" },
]

export default function InterviewSessionPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.id as string

  const [sessionState, setSessionState] = useState<"setup" | "live">("setup")
  const [setupStep, setSetupStep] = useState(0)
  const [showTranscript, setShowTranscript] = useState(true)
  const [showEndModal, setShowEndModal] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isEnding, setIsEnding] = useState(false)

  const [phase, setPhase] = useState<InterviewPhase>("loading")
  const [question, setQuestion] = useState<QuestionData | null>(null)
  const [progress, setProgress] = useState<Progress>({ current: 1, total: 5 })
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [userName, setUserName] = useState("")
  const [toasts, setToasts] = useState<Toast[]>([])
  const [isMuted, setIsMuted] = useState(false)
  const [transcriptLog, setTranscriptLog] = useState<TranscriptEntry[]>([])
  const [warmupStep, setWarmupStep] = useState(0)
  const [dataReady, setDataReady] = useState(false)

  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const startTimeRef = useRef<number>(Date.now())
  const isSubmittingRef = useRef(false)
  const warmupStartedRef = useRef(false)

  const { transcript, isListening, isSupported, start, stop, reset } = useSpeechRecognition()
  const {
    videoRef: simliVideoRef,
    audioRef: simliAudioRef,
    isConnected: isSimliConnected,
    isAvatarSpeaking,
    connect: connectSimli,
    disconnect: disconnectSimli,
    playTTS: simliPlay,
    stopTTS: simliStop,
  } = useSimliAvatar({ faceId: "afdb6a3e-3939-40aa-92df-01604c23101c" })
  const { play: audioPlay, stop: audioStop, isSpeaking: isAudioSpeaking } = useStreamingAudio()

  // Use Simli when connected, fall back to streaming audio
  const isSpeaking = isSimliConnected ? isAvatarSpeaking : isAudioSpeaking
  const play = useCallback(
    async (body: Record<string, unknown>) => {
      if (isSimliConnected) {
        await simliPlay(body)
      } else {
        await audioPlay("/api/tts", body)
      }
    },
    [isSimliConnected, simliPlay, audioPlay]
  )
  const stopAudio = useCallback(() => {
    simliStop()
    audioStop()
  }, [simliStop, audioStop])

  const setupVideoRef = useRef<HTMLVideoElement>(null)
  const desktopThumbRef = useRef<HTMLVideoElement>(null)
  const mobileThumbRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [cameraReady, setCameraReady] = useState(false)

  const setupSteps = [
    "Initializing camera & microphone...",
    "Connecting to interview room...",
    "Loading your interview questions...",
  ]

  const getTimestamp = useCallback(() => {
    return formatTime(Math.floor((Date.now() - startTimeRef.current) / 1000))
  }, [])

  const addToast = useCallback((type: Toast["type"], message: string) => {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  useEffect(() => {
    if (sessionState !== "live") return
    startTimeRef.current = Date.now()
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [sessionState])

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        streamRef.current = stream
        if (setupVideoRef.current) {
          setupVideoRef.current.srcObject = stream
          setupVideoRef.current.onloadedmetadata = () => setCameraReady(true)
        }
      })
      .catch(() => {})

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (sessionState === "live" && streamRef.current && !isCameraOff) {
      if (desktopThumbRef.current) desktopThumbRef.current.srcObject = streamRef.current
      if (mobileThumbRef.current) mobileThumbRef.current.srcObject = streamRef.current
    }
  }, [sessionState, isCameraOff])

  const logLinda = useCallback((text: string) => {
    setTranscriptLog((prev) => [
      ...prev,
      { speaker: "Linda", text, time: getTimestamp() },
    ])
  }, [getTimestamp])

  const logUser = useCallback((text: string) => {
    setTranscriptLog((prev) => [
      ...prev,
      { speaker: "You", text, time: getTimestamp() },
    ])
  }, [getTimestamp])

  const speakWarmupIntro = useCallback(async (name: string) => {
    setPhase("warmup-speaking")
    logLinda("Hi! I'm Linda. Can you hear me okay?")
    try {
      await play({ mode: "mock-warmup-intro", userName: name })
    } catch {}
    reset()
    setPhase("warmup-listening")
  }, [play, reset, logLinda])

  const speakWarmupFollowup = useCallback(async (userResponse: string, name: string) => {
    setPhase("warmup-speaking")
    logLinda("Great! How's your day going?")
    try {
      await play({ mode: "mock-warmup-followup", text: userResponse, userName: name })
    } catch {}
    reset()
    setPhase("warmup-listening")
  }, [play, reset, logLinda])

  const speakWarmupToQuestion = useCallback(async (
    userResponse: string,
    firstQuestion: string,
    name: string
  ) => {
    setPhase("speaking-question")
    logLinda(firstQuestion)
    try {
      await play({
        mode: "mock-warmup-to-question",
        text: userResponse,
        question: firstQuestion,
        userName: name,
      })
    } catch {}
    reset()
    setPhase("answering")
  }, [play, reset, logLinda])

  const speakTransition = useCallback(async (
    nextQuestionText: string,
    name: string,
    questionNum: number,
    total: number
  ) => {
    setPhase("speaking-question")
    logLinda(nextQuestionText)
    try {
      await play({
        mode: "mock-transition",
        text: nextQuestionText,
        userName: name,
        questionNumber: questionNum,
        totalQuestions: total,
      })
    } catch {}
    reset()
    setPhase("answering")
  }, [play, reset, logLinda])

  const speakClosing = useCallback(async (name: string) => {
    logLinda("Thanks so much for your time today. We'll be in touch!")
    try {
      await play({ mode: "mock-closing", userName: name })
    } catch {}
  }, [play, logLinda])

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
        addToast("error", data.error || "Failed to load question")
        setPhase("error")
        return
      }

      setQuestion(data.question)
      setProgress(data.progress)
      if (data.userName) setUserName(data.userName)
      setEvaluation(null)
      reset()

      if (data.progress.current === 1) {
        // Signal ready — warmup will start once Simli is connected
        setDataReady(true)
      } else {
        setPhase("answering")
      }
    } catch {
      addToast("error", "Failed to connect to server")
      setPhase("error")
    }
  }, [sessionId, router, reset, addToast])

  useEffect(() => {
    if (sessionState !== "setup") return

    const timers: NodeJS.Timeout[] = []
    timers.push(setTimeout(() => setSetupStep(1), 500))
    timers.push(setTimeout(() => setSetupStep(2), 1000))
    timers.push(setTimeout(() => {
      setSessionState("live")
      fetchQuestion()
    }, 1500))

    return () => timers.forEach(clearTimeout)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionState])

  // Connect Simli once the live screen mounts (refs become available)
  useEffect(() => {
    if (sessionState === "live" && !isSimliConnected) {
      connectSimli()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionState])

  // Start warmup only after Simli is connected AND question data is ready
  useEffect(() => {
    if (phase !== "loading" || !dataReady || warmupStartedRef.current) return
    if (!isSimliConnected) return

    warmupStartedRef.current = true
    speakWarmupIntro(userName)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, dataReady, isSimliConnected, userName, speakWarmupIntro])

  // Fallback: if Simli doesn't connect within 4s of data ready, start without it
  useEffect(() => {
    if (phase !== "loading" || !dataReady || warmupStartedRef.current) return

    const timer = setTimeout(() => {
      if (!warmupStartedRef.current) {
        warmupStartedRef.current = true
        speakWarmupIntro(userName)
      }
    }, 4000)

    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, dataReady, userName, speakWarmupIntro])

  useEffect(() => {
    if ((phase === "answering" || phase === "warmup-listening") && isSupported && !isMuted) {
      start()
    }
    return () => {
      if (isListening) stop()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isSupported])

  // Warmup: after user speaks + 3s silence, advance to next warmup step
  const warmupTimerRef = useRef<NodeJS.Timeout | null>(null)
  const prevWarmupTranscriptRef = useRef("")

  useEffect(() => {
    if (phase !== "warmup-listening") {
      if (warmupTimerRef.current) {
        clearTimeout(warmupTimerRef.current)
        warmupTimerRef.current = null
      }
      return
    }

    if (!transcript.trim()) return
    if (transcript === prevWarmupTranscriptRef.current) return
    prevWarmupTranscriptRef.current = transcript

    if (warmupTimerRef.current) clearTimeout(warmupTimerRef.current)

    warmupTimerRef.current = setTimeout(() => {
      const response = transcript.trim()
      if (!response) return

      if (isListening) stop()
      logUser(response)

      if (warmupStep === 0) {
        setWarmupStep(1)
        speakWarmupFollowup(response, userName)
      } else if (warmupStep === 1) {
        setWarmupStep(2)
        if (question) {
          speakWarmupToQuestion(response, question.text, userName)
        }
      }
    }, 3000)

    return () => {
      if (warmupTimerRef.current) clearTimeout(warmupTimerRef.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, phase, warmupStep, userName, question])

  const toggleMic = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      if (next) {
        stop()
        if (streamRef.current) {
          streamRef.current.getAudioTracks().forEach((t) => (t.enabled = false))
        }
      } else {
        if (streamRef.current) {
          streamRef.current.getAudioTracks().forEach((t) => (t.enabled = true))
        }
        if (phase === "answering" && isSupported) {
          start()
        }
      }
      return next
    })
  }, [stop, start, phase, isSupported])

  const toggleCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach((t) => (t.enabled = isCameraOff))
    }
    setIsCameraOff((c) => !c)
  }, [isCameraOff])

  // Evaluate silently, then naturally transition to next question — no coaching feedback
  const handleSubmitAnswer = useCallback(async () => {
    if (isSubmittingRef.current) return
    const text = transcript.trim() || "(No response provided)"

    isSubmittingRef.current = true
    if (isListening) stop()
    setPhase("submitting")
    if (text !== "(No response provided)") logUser(text)

    try {
      const res = await fetch(`/api/interview/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: text }),
      })

      if (!res.ok) {
        const data = await res.json()
        addToast("error", data.error || "Failed to submit answer")
        setPhase("answering")
        return
      }

      // Consume the NDJSON stream silently — we only care about the final "done" message
      const contentType = res.headers.get("Content-Type") || ""
      let nextStatus = "has_next"
      let newProgress: Progress = progress

      if (contentType.includes("ndjson") && res.body) {
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split("\n")
          buffer = lines.pop() || ""

          for (const line of lines) {
            if (!line.trim()) continue
            const msg = JSON.parse(line)
            if (msg.type === "done" && msg.data) {
              nextStatus = msg.data.nextStatus
              newProgress = msg.data.progress
              setEvaluation(msg.data.evaluation)
              setProgress(msg.data.progress)
            }
          }
        }
      } else {
        const data = await res.json()
        nextStatus = data.nextStatus
        newProgress = data.progress
        setEvaluation(data.evaluation)
        setProgress(data.progress)
      }

      if (nextStatus === "completed") {
        setPhase("speaking-question")
        await speakClosing(userName)
        setPhase("ended")
        return
      }

      const nextRes = await fetch(`/api/interview/${sessionId}/current`)
      const nextData = await nextRes.json()

      if (!nextRes.ok) {
        addToast("error", nextData.error || "Failed to load next question")
        setPhase("answering")
        return
      }

      setQuestion(nextData.question)
      setProgress(nextData.progress)

      await speakTransition(
        nextData.question.text,
        userName,
        newProgress.current,
        newProgress.total
      )
    } catch {
      addToast("error", "Failed to submit answer — please try again")
      setPhase("answering")
    } finally {
      isSubmittingRef.current = false
    }
  }, [transcript, sessionId, isListening, stop, progress, userName, logUser, speakTransition, speakClosing, addToast])

  const handleEndSession = useCallback(async () => {
    stopAudio()
    disconnectSimli()
    if (isListening) stop()
    setIsEnding(true)

    try {
      const res = await fetch(`/api/interview/${sessionId}/end`, { method: "POST" })
      if (!res.ok) {
        const data = await res.json()
        addToast("error", data.error || "Failed to end session")
        setIsEnding(false)
        return
      }
      router.push(`/practice/${sessionId}/results`)
    } catch {
      addToast("error", "Failed to end session")
      setIsEnding(false)
    }
  }, [sessionId, router, isListening, stop, stopAudio, disconnectSimli, addToast])

  // Auto-submit: after user speaks 3+ words and goes silent for 6s, submit
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null)
  const prevTranscriptRef = useRef("")
  const answerStartTimeRef = useRef<number>(0)

  useEffect(() => {
    if (phase === "answering") {
      answerStartTimeRef.current = Date.now()
      prevTranscriptRef.current = ""
    }
  }, [phase])

  useEffect(() => {
    if (phase !== "answering") {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
        silenceTimerRef.current = null
      }
      return
    }

    if (!transcript.trim()) return
    if (transcript === prevTranscriptRef.current) return
    prevTranscriptRef.current = transcript

    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)

    silenceTimerRef.current = setTimeout(() => {
      const wordCount = transcript.trim().split(/\s+/).length
      const timeSpoken = Date.now() - answerStartTimeRef.current

      if (wordCount >= 3 && timeSpoken >= 5000 && transcript.trim()) {
        handleSubmitAnswer()
      }
    }, 5000)

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    }
  }, [transcript, phase, handleSubmitAnswer])

  // Auto-skip: if user says absolutely nothing for 20s, move to next question
  useEffect(() => {
    if (phase !== "answering") return
    if (transcript.trim()) return

    const promptTimer = setTimeout(() => {
      addToast("info", "Take your time — Linda is waiting for your response")
    }, 5000)

    const skipTimer = setTimeout(() => {
      addToast("warning", "No response detected — moving to next question")
      handleSubmitAnswer()
    }, 10000)

    return () => {
      clearTimeout(promptTimer)
      clearTimeout(skipTimer)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, transcript, addToast, handleSubmitAnswer])

  if (sessionState === "setup") {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--bg-muted)] p-5">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center text-center max-w-md"
        >
          <div className="w-48 h-36 md:w-64 md:h-48 rounded-2xl bg-gray-900 flex items-center justify-center mb-8 overflow-hidden relative">
            <video
              ref={setupVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover -scale-x-100 z-10"
            />
            {!cameraReady && <Video size={48} className="text-white/30" />}
          </div>

          <h1 className="text-xl md:text-2xl font-bold text-[var(--text-heading)]">
            Setting up your interview
          </h1>
          <p className="text-sm text-[var(--text-body)] mt-2">
            Please wait while we prepare everything...
          </p>

          <div className="flex flex-col gap-3 mt-8 w-full">
            {setupSteps.map((label, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: i <= setupStep ? 1 : 0.3, x: 0 }}
                transition={{ delay: i * 0.1, duration: 0.3 }}
                className="flex items-center gap-3"
              >
                {i < setupStep ? (
                  <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center shrink-0">
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6L5 9L10 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                ) : i === setupStep ? (
                  <Loader2 size={24} className="text-[var(--btn-primary)] animate-spin shrink-0" />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-gray-200 shrink-0" />
                )}
                <span className={cn(
                  "text-sm",
                  i <= setupStep ? "text-[var(--text-heading)]" : "text-[var(--text-body)]"
                )}>
                  {label}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[hsl(var(--card))] md:max-w-10xl md:mx-8">
      <div className="px-4 md:px-8 py-3 md:py-4 border-b border-border flex flex-col gap-3 md:gap-4 shrink-0">
        <div className="flex items-center justify-between">
          <h1 className="text-base md:text-lg font-bold text-[var(--text-heading)]">
            Mock Interview Session
          </h1>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-body)]">
              Question {progress.current}/{progress.total}
            </span>
            {phase === "answering" && isListening && (
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            )}
            <span className="text-sm font-mono text-[var(--text-body)]">{formatTime(elapsedSeconds)}</span>
          </div>
        </div>

        <div className="w-full h-1.5 bg-[var(--bg-muted)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--btn-primary)] rounded-full transition-all duration-500"
            style={{ width: `${(progress.current / progress.total) * 100}%` }}
          />
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 flex flex-col md:flex-row gap-2 md:gap-3 p-3 md:p-4 overflow-hidden min-w-0">
            <div
              className="relative rounded-xl overflow-hidden bg-gray-900 flex-1 md:flex-[3] min-h-0 min-w-0"
            >
              {/* Simli avatar video feed */}
              <video
                ref={simliVideoRef as React.RefObject<HTMLVideoElement>}
                autoPlay
                playsInline
                className="absolute inset-0 w-full h-full object-cover z-[1]"
              />
              <audio ref={simliAudioRef as React.RefObject<HTMLAudioElement>} autoPlay />
              {/* Fallback image when Simli not connected */}
              {!isSimliConnected && (
                <div
                  className="absolute inset-0 bg-cover bg-center z-0"
                  style={{ backgroundImage: `url(/image/interviewee.png)` }}
                />
              )}
              <div className="absolute top-3 left-3 flex flex-col gap-1">
                {(phase === "warmup-speaking" || phase === "speaking-question" || phase === "warmup-followup") && isSpeaking && (
                  <span className="bg-black/50 text-white text-xs px-2 py-1 rounded animate-pulse">
                    Linda is speaking...
                  </span>
                )}
                {phase === "submitting" && !isSpeaking && (
                  <span className="bg-black/50 text-white text-xs px-2 py-1 rounded">
                    <Loader2 size={12} className="inline animate-spin mr-1" />
                    Processing...
                  </span>
                )}
              </div>

              {question && (phase === "answering" || phase === "speaking-question") && (
                <div className="absolute bottom-12 left-3 right-3 bg-black/60 text-white text-xs px-3 py-2 rounded-lg">
                  <span className="text-[10px] uppercase tracking-wider text-white/60">{question.category}</span>
                  <p className="mt-0.5">{question.text}</p>
                </div>
              )}

              <div className="absolute bottom-3 left-3 bg-black/30 text-white text-xs px-2 py-1 rounded flex items-center gap-1.5">
                {isSpeaking ? (
                  <Mic size={20} className="text-green-500" />
                ) : (
                  <MicOff size={20} className="text-[var(--btn-danger)]" />
                )}
                Linda
              </div>

              <div className="md:hidden absolute top-2 right-2 rounded-lg overflow-hidden w-20 h-14 sm:w-24 sm:h-16 bg-gray-900 flex items-center justify-center">
                {isCameraOff ? (
                  <span className="text-white text-xs font-bold">Y</span>
                ) : (
                  <video
                    ref={mobileThumbRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100"
                  />
                )}
                <div className="absolute bottom-0.5 left-0.5 bg-black/30 text-white text-[8px] px-1 py-0.5 rounded flex items-center gap-0.5">
                  {isMuted ? (
                    <MicOff size={8} className="text-[var(--btn-danger)]" />
                  ) : (
                    <Mic size={8} className="text-green-500" />
                  )}
                  You
                </div>
              </div>

              <div className="flex md:hidden absolute bottom-2 right-2 gap-1.5">
                {participants.filter((p) => p.image).map((p) => (
                  <div
                    key={p.name}
                    className="relative rounded-lg overflow-hidden w-20 h-14 sm:w-24 sm:h-16 bg-cover bg-center"
                    style={{ backgroundImage: `url(${p.image})` }}
                  >
                    <div className="absolute bottom-1 left-1 bg-black/30 text-white text-[8px] px-1 py-0.5 rounded flex items-center gap-0.5">
                      <MicOff size={8} className="text-[var(--btn-danger)]" />
                      {p.name.split(" ")[0]}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden md:flex md:flex-col gap-2 flex-[1.2] min-w-0">
              {participants.map((p) => (
                <div
                  key={p.name}
                  className={cn(
                    "relative rounded-xl overflow-hidden aspect-[4/3] bg-cover bg-center flex items-center justify-center",
                    !p.image && p.color,
                    !p.image && "bg-gray-800"
                  )}
                  style={p.image ? { backgroundImage: `url(${p.image})` } : undefined}
                >
                  {!p.image && (
                    isCameraOff ? (
                      <span className="text-white text-4xl font-bold">Y</span>
                    ) : (
                      <video
                        ref={desktopThumbRef}
                        autoPlay
                        playsInline
                        muted
                        className="absolute inset-0 w-full h-full object-cover -scale-x-100"
                      />
                    )
                  )}
                  <div className="absolute bottom-1.5 left-1.5 bg-black/30 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
                    {p.image ? (
                      <MicOff size={20} className="text-[var(--btn-danger)]" />
                    ) : isMuted ? (
                      <MicOff size={20} className="text-[var(--btn-danger)]" />
                    ) : (
                      <Mic size={20} className="text-green-500" />
                    )}
                    {p.name}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mx-3 md:mx-6 my-2 md:my-3 px-3 md:px-6 py-2 md:py-3 border border-border rounded-xl flex items-center shrink-0">
            <div className="flex items-center">
              <button
                onClick={toggleMic}
                className={cn(
                  "flex flex-col items-center gap-1 px-2 md:px-3 py-1.5 rounded-lg transition-colors",
                  isMuted ? "bg-[var(--btn-danger)]/10" : "hover:bg-[var(--bg-muted)]"
                )}
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  {isMuted ? (
                    <MicOff size={20} className="text-[var(--btn-danger)]" />
                  ) : (
                    <Mic size={20} className="text-[var(--text-heading)]" />
                  )}
                </div>
                <span className={cn("text-[10px]", isMuted ? "text-[var(--btn-danger)]" : "text-[var(--text-body)]")}>
                  {isMuted ? "Unmute" : "Audio"}
                </span>
              </button>
              <button
                onClick={toggleCamera}
                className={cn(
                  "flex flex-col items-center gap-1 px-2 md:px-3 py-1.5 rounded-lg transition-colors",
                  isCameraOff ? "bg-[var(--btn-danger)]/10" : "hover:bg-[var(--bg-muted)]"
                )}
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  {isCameraOff ? (
                    <VideoOff size={20} className="text-[var(--btn-danger)]" />
                  ) : (
                    <Video size={20} className="text-[var(--text-heading)]" />
                  )}
                </div>
                <span className={cn("text-[10px]", isCameraOff ? "text-[var(--btn-danger)]" : "text-[var(--text-body)]")}>
                  {isCameraOff ? "Start Video" : "Video"}
                </span>
              </button>
            </div>
            <div className="flex items-center md:mx-auto">
              <div className="hidden md:block">
                <ToolbarButton icon="/icons/people.svg" label="Participants" />
              </div>
              <button
                onClick={() => setShowTranscript(!showTranscript)}
                className={cn(
                  "flex flex-col items-center gap-1 px-2 md:px-3 py-1.5 rounded-lg transition-colors",
                  showTranscript ? "bg-[var(--bg-muted)]" : "hover:bg-[var(--bg-muted)]"
                )}
              >
                <div className="w-6 h-6 relative">
                  <Image src="/icons/cc.svg" alt="CC" fill className="object-contain" />
                </div>
                <span className="text-[10px] text-[var(--text-body)]">Transcript</span>
              </button>
              <ToolbarButton icon="/icons/share.svg" label="Share" />
            </div>
            <Button
              onClick={() => setShowEndModal(true)}
              className="bg-[var(--btn-danger)] hover:bg-[var(--btn-danger-hover)] text-white text-xs md:text-sm h-9 md:h-10 px-4 md:px-12 rounded-full ml-auto md:ml-0 flex items-center gap-2"
            >
              <PhoneOff size={16} />
              End
            </Button>
          </div>

          <AnimatePresence>
            {showTranscript && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="md:hidden flex flex-col flex-1 border-t border-border overflow-hidden"
              >
                <TranscriptPanel
                  entries={transcriptLog}
                  liveTranscript={(phase === "answering" || phase === "warmup-listening") ? transcript : ""}
                  isListening={isListening}
                  onClose={() => setShowTranscript(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {showTranscript && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 340, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="hidden md:flex flex-col border-l border-border overflow-hidden shrink-0"
            >
              <TranscriptPanel
                entries={transcriptLog}
                liveTranscript={(phase === "answering" || phase === "warmup-listening") ? transcript : ""}
                isListening={isListening}
                onClose={() => setShowTranscript(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Toast notifications */}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, x: 0 }}
              animate={{ opacity: 1, y: 0, x: 0 }}
              exit={{ opacity: 0, y: -20, x: 0 }}
              transition={{ duration: 0.25 }}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm max-w-sm pointer-events-auto",
                toast.type === "error" && "bg-red-500 text-white",
                toast.type === "warning" && "bg-amber-500 text-white",
                toast.type === "info" && "bg-[var(--btn-primary)] text-white"
              )}
            >
              <span className="flex-1">{toast.message}</span>
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-white/70 hover:text-white shrink-0"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showEndModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/40 z-40"
              onClick={() => setShowEndModal(false)}
            />
            <motion.div
              initial={{ y: "100%", x: 0 }}
              animate={{ y: 0, x: 0 }}
              exit={{ y: "100%", x: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed z-50 bg-[hsl(var(--card))] shadow-xl bottom-0 left-0 right-0 rounded-t-2xl md:rounded-2xl md:bottom-auto md:top-1/2 md:left-1/2 md:right-auto md:-translate-x-1/2 md:-translate-y-1/2 md:max-w-sm md:w-full"
            >
              <div className="flex justify-center pt-3 md:hidden">
                <div className="w-10 h-1 rounded-full bg-gray-300" />
              </div>
              <div className="p-6 flex flex-col items-center text-center">
                <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mb-4">
                  <PhoneOff size={24} className="text-[var(--btn-danger)]" />
                </div>
                <h3 className="text-lg font-bold text-[var(--text-heading)]">End Interview?</h3>
                <p className="text-sm text-[var(--text-body)] mt-2">
                  Are you sure you want to end this mock interview session? Your progress will be saved.
                </p>
                <div className="flex flex-col w-full gap-2 mt-6">
                  <Button
                    onClick={handleEndSession}
                    disabled={isEnding}
                    className="bg-[var(--btn-danger)] hover:bg-[var(--btn-danger-hover)] text-white rounded-full h-11 flex items-center justify-center gap-2"
                  >
                    <PhoneOff size={16} />
                    {isEnding ? "Ending..." : "End Interview"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setShowEndModal(false)}
                    className="text-[var(--text-body)] rounded-full h-11"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {phase === "ended" && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
          <div className="bg-[hsl(var(--card))] rounded-2xl p-8 max-w-sm w-full mx-4 text-center">
            <h2 className="text-xl font-bold text-[var(--text-heading)]">Interview Complete</h2>
            <p className="text-sm text-[var(--text-body)] mt-2">
              Great job! Let&apos;s see how you did.
            </p>
            <Button
              onClick={() => router.push(`/practice/${sessionId}/results`)}
              className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white mt-6 w-full"
            >
              View Results
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function TranscriptPanel({
  entries,
  liveTranscript,
  isListening,
  onClose,
}: {
  entries: TranscriptEntry[]
  liveTranscript: string
  isListening: boolean
  onClose: () => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [entries, liveTranscript])

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <h2 className="text-sm font-bold text-[var(--text-heading)] whitespace-nowrap">Live Transcript</h2>
        <button
          onClick={onClose}
          className="text-[var(--text-body)] hover:text-[var(--text-heading)] transition-colors"
        >
          <X size={16} />
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {entries.length === 0 && !liveTranscript && (
          <p className="text-xs text-[var(--text-body)] italic">
            Conversation will appear here...
          </p>
        )}
        {entries.map((entry, i) => (
          <div key={i}>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold text-[var(--text-heading)] whitespace-nowrap">
                {entry.speaker}
              </span>
              <span className="text-[10px] text-[var(--text-body)]">{entry.time}</span>
            </div>
            <p className="text-xs text-[var(--text-body)] mt-1 leading-relaxed">
              {entry.text}
            </p>
          </div>
        ))}
        {liveTranscript && (
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold text-[var(--text-heading)]">You</span>
              {isListening && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
            </div>
            <p className="text-xs text-[var(--text-body)] mt-1 leading-relaxed italic">
              {liveTranscript}
            </p>
          </div>
        )}
      </div>
    </>
  )
}

function ToolbarButton({ icon, label }: { icon: string; label: string }) {
  return (
    <button className="flex flex-col items-center gap-1 px-2 md:px-3 py-1.5 rounded-lg hover:bg-[var(--bg-muted)] transition-colors">
      <div className="w-6 h-6 relative">
        <Image src={icon} alt={label} fill className="object-contain" />
      </div>
      <span className="text-[10px] text-[var(--text-body)]">{label}</span>
    </button>
  )
}

function formatTime(secs: number) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0")
  const s = (secs % 60).toString().padStart(2, "0")
  return `${m}:${s}`
}
