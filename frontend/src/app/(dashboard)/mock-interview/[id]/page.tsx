"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter, useParams } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { X, Mic, MicOff, PhoneOff, Video, VideoOff, Loader2, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition"
import { useStreamingAudio } from "@/hooks/useStreamingAudio"
import { useSimliAvatar } from "@/hooks/useSimliAvatar"
import {
  apiFetch,
  errorMessage,
  fetchCurrent,
  readError,
  submitAnswer,
  ApiError,
  type CurrentQuestion,
  type Progress,
  type QuestionData,
} from "@/lib/client/api"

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

const setupSteps = [
  "Initializing camera & microphone...",
  "Connecting to interview room...",
  "Loading your interview questions...",
]

function mediaErrorText(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ""
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera and microphone access was blocked. Allow it in your browser's site settings and reload to be seen and heard."
  }
  if (name === "NotFoundError") return "No camera or microphone was found."
  return "Couldn't start your camera or microphone."
}

export default function InterviewSessionPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.id as string
  const resultsUrl = `/practice/${sessionId}/results`

  const [sessionState, setSessionState] = useState<"setup" | "live" | "unsupported">("setup")
  const [setupStep, setSetupStep] = useState(0)
  const [showTranscript, setShowTranscript] = useState(true)
  const [showEndModal, setShowEndModal] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)
  const [isEnding, setIsEnding] = useState(false)

  const [phase, setPhase] = useState<InterviewPhase>("loading")
  const [errorText, setErrorText] = useState("")
  const [question, setQuestion] = useState<QuestionData | null>(null)
  const [questionIndex, setQuestionIndex] = useState<number | null>(null)
  const [progress, setProgress] = useState<Progress>({ current: 1, total: 5 })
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
  // The in-flight load/submit request chain; aborted on unmount and once the session ends.
  const flowRef = useRef<AbortController | null>(null)

  const {
    transcript,
    isListening,
    isSupported,
    error: speechError,
    start,
    stop,
    reset,
  } = useSpeechRecognition()
  const {
    videoRef: simliVideoRef,
    audioRef: simliAudioRef,
    isConnected: isSimliConnected,
    isAvatarSpeaking,
    connect: connectSimli,
    disconnect: disconnectSimli,
    playTTS: simliPlay,
    stopTTS: simliStop,
  } = useSimliAvatar()
  const {
    play: audioPlay,
    stop: audioStop,
    unblock: unblockAudio,
    isSpeaking: isAudioSpeaking,
    isBlocked: isAudioBlocked,
  } = useStreamingAudio()

  // Self-view: the stream lives in state so every "You" tile attaches whenever it arrives.
  const streamRef = useRef<MediaStream | null>(null)
  const [selfStream, setSelfStream] = useState<MediaStream | null>(null)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const attachSelfView = useCallback(
    (el: HTMLVideoElement | null) => {
      if (el) el.srcObject = selfStream
    },
    [selfStream]
  )

  const addToast = useCallback((type: Toast["type"], message: string) => {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  // Use Simli when connected, fall back to streaming audio
  const isSpeaking = isSimliConnected ? isAvatarSpeaking : isAudioSpeaking
  const play = useCallback(
    async (body: Record<string, unknown>) => {
      const err = isSimliConnected ? await simliPlay(body) : await audioPlay("/api/tts", body)
      if (err) addToast("error", err)
    },
    [isSimliConnected, simliPlay, audioPlay, addToast]
  )
  const stopAudio = useCallback(() => {
    simliStop()
    audioStop()
  }, [simliStop, audioStop])

  const newFlow = useCallback(() => {
    flowRef.current?.abort()
    flowRef.current = new AbortController()
    return flowRef.current.signal
  }, [])

  const fail = useCallback((message: string) => {
    setErrorText(message)
    setPhase("error")
  }, [])

  const stopMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setSelfStream(null)
  }, [])

  // Camera + mic for the self-view
  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError("Camera and microphone need a secure (https) connection.")
      return
    }
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        setSelfStream(stream)
      })
      .catch((err) => {
        if (!cancelled) setMediaError(mediaErrorText(err))
      })

    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  // Stop everything in flight on unmount
  useEffect(() => {
    return () => {
      flowRef.current?.abort()
      stopAudio()
    }
  }, [stopAudio])

  useEffect(() => {
    if (sessionState !== "live") return
    startTimeRef.current = Date.now()
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [sessionState])

  const getTimestamp = useCallback(() => {
    return formatTime(Math.floor((Date.now() - startTimeRef.current) / 1000))
  }, [])

  const logLinda = useCallback((text: string) => {
    setTranscriptLog((prev) => [...prev, { speaker: "Linda", text, time: getTimestamp() }])
  }, [getTimestamp])

  const logUser = useCallback((text: string) => {
    setTranscriptLog((prev) => [...prev, { speaker: "You", text, time: getTimestamp() }])
  }, [getTimestamp])

  const speakWarmupIntro = useCallback(async (name: string) => {
    setPhase("warmup-speaking")
    logLinda("Hi! I'm Linda. Can you hear me okay?")
    await play({ mode: "mock-warmup-intro", userName: name })
    reset()
    setPhase("warmup-listening")
  }, [play, reset, logLinda])

  // The user's warm-up replies aren't sent to TTS: the server doesn't use them for these modes.
  const speakWarmupFollowup = useCallback(async (name: string) => {
    setPhase("warmup-speaking")
    logLinda("Great! How's your day going?")
    await play({ mode: "mock-warmup-followup", userName: name })
    reset()
    setPhase("warmup-listening")
  }, [play, reset, logLinda])

  const speakWarmupToQuestion = useCallback(async (firstQuestion: string, name: string) => {
    setPhase("speaking-question")
    logLinda(firstQuestion)
    await play({ mode: "mock-warmup-to-question", question: firstQuestion, userName: name })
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
    await play({
      mode: "mock-transition",
      text: nextQuestionText,
      userName: name,
      questionNumber: questionNum,
      totalQuestions: total,
    })
    reset()
    setPhase("answering")
  }, [play, reset, logLinda])

  const speakClosing = useCallback(async (name: string) => {
    logLinda("Thanks so much for your time today. We'll be in touch!")
    await play({ mode: "mock-closing", userName: name })
  }, [play, logLinda])

  const applyQuestion = useCallback((data: CurrentQuestion) => {
    setQuestion(data.question)
    setQuestionIndex(data.questionIndex)
    setProgress(data.progress)
    if (data.userName) setUserName(data.userName)
  }, [])

  const loadFirstQuestion = useCallback(async () => {
    const signal = newFlow()
    setPhase("loading")
    try {
      const data = await fetchCurrent(sessionId, signal)
      if (signal.aborted) return
      if (!data) {
        router.replace(resultsUrl)
        return
      }
      applyQuestion(data)
      reset()
      if (data.progress.current === 1) {
        // Signal ready — warmup will start once Simli is connected
        setDataReady(true)
      } else {
        setPhase("answering")
      }
    } catch (err) {
      if (!signal.aborted) fail(errorMessage(err, "Failed to connect to server"))
    }
  }, [newFlow, sessionId, router, resultsUrl, applyQuestion, reset, fail])

  // Setup screen, then go live (or explain why we can't)
  useEffect(() => {
    if (sessionState !== "setup") return
    const timers = [
      setTimeout(() => setSetupStep(1), 500),
      setTimeout(() => setSetupStep(2), 1000),
      setTimeout(() => {
        if (isSupported) return setSessionState("live")
        stopMedia()
        setSessionState("unsupported")
      }, 1500),
    ]
    return () => timers.forEach(clearTimeout)
  }, [sessionState, isSupported, stopMedia])

  // Once live (refs mounted): load the question and connect Simli
  useEffect(() => {
    if (sessionState !== "live") return
    loadFirstQuestion()
    connectSimli().then((err) => {
      if (err) addToast("warning", `${err}. Continuing with audio only.`)
    })
  }, [sessionState, loadFirstQuestion, connectSimli, addToast])

  // Start warmup once question data is ready and Simli is connected — or after 4s without it
  useEffect(() => {
    if (phase !== "loading" || !dataReady || warmupStartedRef.current) return
    const begin = () => {
      warmupStartedRef.current = true
      speakWarmupIntro(userName)
    }
    if (isSimliConnected) {
      begin()
      return
    }
    const timer = setTimeout(begin, 4000)
    return () => clearTimeout(timer)
  }, [phase, dataReady, isSimliConnected, userName, speakWarmupIntro])

  // Listen while it's the user's turn, unless muted
  const isUsersTurn = phase === "answering" || phase === "warmup-listening"
  useEffect(() => {
    if (!isUsersTurn || isMuted) return
    start()
    return stop
  }, [isUsersTurn, isMuted, start, stop])

  // Switch off camera, mic and avatar once the interview is over
  useEffect(() => {
    if (phase !== "ended") return
    disconnectSimli()
    stopMedia()
  }, [phase, disconnectSimli, stopMedia])

  const advanceWarmup = useCallback((response: string) => {
    stop()
    if (response) logUser(response)
    if (warmupStep === 0) {
      setWarmupStep(1)
      speakWarmupFollowup(userName)
    } else if (question) {
      setWarmupStep(2)
      speakWarmupToQuestion(question.text, userName)
    }
  }, [stop, logUser, warmupStep, userName, question, speakWarmupFollowup, speakWarmupToQuestion])

  const toggleMic = useCallback(() => {
    const muted = !isMuted
    setIsMuted(muted)
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !muted))
  }, [isMuted])

  const toggleCamera = useCallback(() => {
    const off = !isCameraOff
    setIsCameraOff(off)
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !off))
  }, [isCameraOff])

  // Resync with the server and carry on from wherever the session is (Retry button, stale submits)
  const handleRetry = useCallback(async () => {
    if (questionIndex === null) {
      loadFirstQuestion()
      return
    }
    const signal = newFlow()
    setPhase("loading")
    try {
      const data = await fetchCurrent(sessionId, signal)
      if (signal.aborted) return
      if (!data) {
        router.replace(resultsUrl)
        return
      }
      const sameQuestion = data.questionIndex === questionIndex
      applyQuestion(data)
      if (sameQuestion) {
        // Answer wasn't recorded: the transcript is kept, so they can submit again
        setPhase("answering")
      } else {
        await speakTransition(data.question.text, userName, data.progress.current, data.progress.total)
      }
    } catch (err) {
      if (!signal.aborted) fail(errorMessage(err, "Failed to connect to server"))
    }
  }, [questionIndex, loadFirstQuestion, newFlow, sessionId, router, resultsUrl, applyQuestion, speakTransition, userName, fail])

  // Evaluate silently, then naturally transition to next question — no coaching feedback
  const handleSubmitAnswer = useCallback(async () => {
    if (isSubmittingRef.current || questionIndex === null) return
    isSubmittingRef.current = true
    const text = transcript.trim()

    stop()
    setPhase("submitting")
    if (text) logUser(text)

    const signal = newFlow()
    try {
      const result = await submitAnswer(sessionId, text || "(No response provided)", questionIndex, { signal })
      if (signal.aborted) return
      setProgress(result.progress)

      if (result.nextStatus === "completed") {
        setPhase("speaking-question")
        await speakClosing(userName)
        if (!signal.aborted) setPhase("ended")
        return
      }

      const next = await fetchCurrent(sessionId, signal)
      if (signal.aborted) return
      if (!next) {
        router.replace(resultsUrl)
        return
      }
      applyQuestion(next)
      await speakTransition(next.question.text, userName, next.progress.current, next.progress.total)
    } catch (err) {
      if (signal.aborted) return
      if (err instanceof ApiError && err.status === 409) {
        // Already answered or the session moved on: pick up from the server's current state
        handleRetry()
        return
      }
      // After an error line the answer may be recorded anyway; Retry resyncs before resubmitting
      fail(errorMessage(err, "Failed to submit answer"))
    } finally {
      isSubmittingRef.current = false
    }
  }, [questionIndex, transcript, stop, logUser, newFlow, sessionId, speakClosing, userName, router, resultsUrl, applyQuestion, speakTransition, fail, handleRetry])

  const handleEndSession = useCallback(async () => {
    stopAudio()
    disconnectSimli()
    stop()
    setIsEnding(true)

    try {
      const res = await apiFetch(`/api/interview/${sessionId}/end`, { method: "POST" })
      if (!res.ok) {
        addToast("error", await readError(res, "Failed to end session"))
        setIsEnding(false)
        return
      }
      flowRef.current?.abort()
      router.push(resultsUrl)
    } catch {
      addToast("error", "Failed to end session")
      setIsEnding(false)
    }
  }, [sessionId, router, resultsUrl, stop, stopAudio, disconnectSimli, addToast])

  // Auto-advance timers pause while muted, while the End dialog is open, or if the mic failed.
  const autoPaused = isMuted || showEndModal || !!speechError

  // Warmup: after the user speaks and then stays silent for 3s, move on
  useEffect(() => {
    if (phase !== "warmup-listening" || autoPaused) return
    const response = transcript.trim()
    if (!response) return
    const timer = setTimeout(() => advanceWarmup(response), 3000)
    return () => clearTimeout(timer)
  }, [phase, transcript, autoPaused, advanceWarmup])

  // Answering: submit after 5s of silence (10s if under 3 words). Say nothing for 10s and
  // Linda moves on. Any transcript change or un-pause restarts the countdown.
  useEffect(() => {
    if (phase !== "answering" || autoPaused) return
    const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0

    if (words === 0) {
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
    }

    const silenceTimer = setTimeout(handleSubmitAnswer, words >= 3 ? 5000 : 10000)
    return () => clearTimeout(silenceTimer)
  }, [phase, transcript, autoPaused, addToast, handleSubmitAnswer])

  // End dialog: Escape closes it
  useEffect(() => {
    if (!showEndModal) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowEndModal(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [showEndModal])

  const handleTurnDone = useCallback(() => {
    if (phase === "warmup-listening") advanceWarmup(transcript.trim())
    else if (phase === "answering") handleSubmitAnswer()
  }, [phase, transcript, advanceWarmup, handleSubmitAnswer])

  const showSelfVideo = !isCameraOff && !!selfStream

  if (sessionState === "unsupported") {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--bg-muted)] p-5">
        <div className="flex flex-col items-center text-center max-w-md">
          <h1 className="text-xl md:text-2xl font-bold text-[var(--text-heading)]">
            This browser can&apos;t run the mock interview
          </h1>
          <p className="text-sm text-[var(--text-body)] mt-2">
            Mock interviews listen to your spoken answers, and this browser doesn&apos;t support
            speech recognition. Open Prepwise in Chrome or Edge — or use Practice mode, where you
            can type your answers.
          </p>
          <div className="flex items-center gap-3 mt-6">
            <Button variant="ghost" className="text-[var(--text-body)]" asChild>
              <Link href="/dashboard">Back to dashboard</Link>
            </Button>
            <Button className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white" asChild>
              <Link href="/practice">Go to Practice mode</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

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
              ref={attachSelfView}
              onLoadedMetadata={() => setCameraReady(true)}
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
          {mediaError && (
            <p role="alert" className="text-sm text-[var(--btn-danger)] mt-3">{mediaError}</p>
          )}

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

  const banner = speechError || mediaError

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[hsl(var(--card))] md:mx-8">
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

        {banner && (
          <p role="alert" className="text-xs md:text-sm text-[var(--btn-danger)]">
            {banner} You can still press Submit or End the interview.
          </p>
        )}
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 flex flex-col md:flex-row gap-2 md:gap-3 p-3 md:p-4 overflow-hidden min-w-0">
            <div
              className="relative rounded-xl overflow-hidden bg-gray-900 flex-1 md:flex-[3] min-h-0 min-w-0"
            >
              {/* Simli avatar video feed */}
              <video
                ref={simliVideoRef}
                autoPlay
                playsInline
                className="absolute inset-0 w-full h-full object-cover z-[1]"
              />
              <audio ref={simliAudioRef} autoPlay />
              {/* Fallback image when Simli not connected */}
              {!isSimliConnected && (
                <div
                  className="absolute inset-0 bg-cover bg-center z-0"
                  style={{ backgroundImage: `url(/image/interviewee.png)` }}
                />
              )}
              <div className="absolute top-3 left-3 z-[2] flex flex-col gap-1">
                {(phase === "warmup-speaking" || phase === "speaking-question") && isSpeaking && (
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
                <div className="absolute bottom-12 left-3 right-3 z-[2] bg-black/60 text-white text-xs px-3 py-2 rounded-lg">
                  <span className="text-[10px] uppercase tracking-wider text-white/60">{question.category}</span>
                  <p className="mt-0.5">{question.text}</p>
                </div>
              )}

              <div className="absolute bottom-3 left-3 z-[2] bg-black/30 text-white text-xs px-2 py-1 rounded flex items-center gap-1.5">
                {isSpeaking ? (
                  <Mic size={20} className="text-green-500" />
                ) : (
                  <MicOff size={20} className="text-[var(--btn-danger)]" />
                )}
                Linda
              </div>

              {/* Autoplay was blocked (e.g. after a refresh) — one tap resumes it */}
              {isAudioBlocked && (
                <button
                  onClick={unblockAudio}
                  className="absolute inset-0 z-[3] flex items-center justify-center bg-black/60 text-white text-sm font-medium"
                >
                  Tap to hear Linda
                </button>
              )}

              <div className="md:hidden absolute top-2 right-2 z-[2] rounded-lg overflow-hidden w-20 h-14 sm:w-24 sm:h-16 bg-gray-900 flex items-center justify-center">
                {showSelfVideo ? (
                  <video
                    ref={attachSelfView}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100"
                  />
                ) : (
                  <span className="text-white text-xs font-bold">Y</span>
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

              <div className="flex md:hidden absolute bottom-2 right-2 z-[2] gap-1.5">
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
                    showSelfVideo ? (
                      <video
                        ref={attachSelfView}
                        autoPlay
                        playsInline
                        muted
                        className="absolute inset-0 w-full h-full object-cover -scale-x-100"
                      />
                    ) : (
                      <span className="text-white text-4xl font-bold">Y</span>
                    )
                  )}
                  <div className="absolute bottom-1.5 left-1.5 bg-black/30 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
                    {p.image || isMuted ? (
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
                  {isMuted ? "Unmute" : "Mute"}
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
                  {isCameraOff ? "Start Video" : "Stop Video"}
                </span>
              </button>
            </div>
            <div className="flex items-center md:mx-auto">
              <button
                onClick={handleTurnDone}
                disabled={!isUsersTurn}
                className="flex flex-col items-center gap-1 px-2 md:px-3 py-1.5 rounded-lg transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  <Send size={18} className="text-[var(--text-heading)]" />
                </div>
                <span className="text-[10px] text-[var(--text-body)]">
                  {phase === "warmup-listening" ? "Continue" : "Submit"}
                </span>
              </button>
              <button
                onClick={() => setShowTranscript(!showTranscript)}
                aria-pressed={showTranscript}
                className={cn(
                  "flex flex-col items-center gap-1 px-2 md:px-3 py-1.5 rounded-lg transition-colors",
                  showTranscript ? "bg-[var(--bg-muted)]" : "hover:bg-[var(--bg-muted)]"
                )}
              >
                <div className="w-6 h-6 relative">
                  <Image src="/icons/cc.svg" alt="" fill className="object-contain" />
                </div>
                <span className="text-[10px] text-[var(--text-body)]">Transcript</span>
              </button>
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
                  liveTranscript={isUsersTurn ? transcript : ""}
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
                liveTranscript={isUsersTurn ? transcript : ""}
                isListening={isListening}
                onClose={() => setShowTranscript(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Toast notifications */}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none" aria-live="polite">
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
                aria-label="Dismiss notification"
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
              role="dialog"
              aria-modal="true"
              aria-labelledby="end-dialog-title"
              aria-describedby="end-dialog-description"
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
                <h3 id="end-dialog-title" className="text-lg font-bold text-[var(--text-heading)]">End Interview?</h3>
                <p id="end-dialog-description" className="text-sm text-[var(--text-body)] mt-2">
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
                    autoFocus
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

      {phase === "error" && !showEndModal && (
        <div className="fixed inset-0 bg-black/60 z-40 flex items-center justify-center">
          <div role="alertdialog" aria-modal="true" aria-labelledby="error-dialog-title" className="bg-[hsl(var(--card))] rounded-2xl p-8 max-w-sm w-full mx-4 text-center">
            <h2 id="error-dialog-title" className="text-xl font-bold text-[var(--text-heading)]">Something went wrong</h2>
            <p className="text-sm text-[var(--text-body)] mt-2">{errorText}</p>
            <div className="flex flex-col gap-2 mt-6">
              <Button
                autoFocus
                onClick={handleRetry}
                className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white w-full"
              >
                Retry
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowEndModal(true)}
                className="text-[var(--text-body)] w-full"
              >
                End interview
              </Button>
            </div>
          </div>
        </div>
      )}

      {phase === "ended" && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
          <div role="dialog" aria-modal="true" aria-labelledby="done-dialog-title" className="bg-[hsl(var(--card))] rounded-2xl p-8 max-w-sm w-full mx-4 text-center">
            <h2 id="done-dialog-title" className="text-xl font-bold text-[var(--text-heading)]">Interview Complete</h2>
            <p className="text-sm text-[var(--text-body)] mt-2">
              Great job! Let&apos;s see how you did.
            </p>
            <Button
              autoFocus
              onClick={() => router.push(resultsUrl)}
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
          aria-label="Close transcript"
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

function formatTime(secs: number) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0")
  const s = (secs % 60).toString().padStart(2, "0")
  return `${m}:${s}`
}
