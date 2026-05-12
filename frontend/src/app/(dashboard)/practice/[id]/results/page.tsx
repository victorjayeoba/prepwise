"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Loader2, ChevronDown, ChevronUp } from "lucide-react"
import { cn } from "@/lib/utils"

interface AnswerResult {
  question: {
    text: string
    category: string
    competency: string
  } | null
  transcript: string
  score: number | null
  strengths: string[]
  improvements: string[]
  sampleAnswer: string
  answeredAt: string | null
}

interface Summary {
  sessionId: string
  status: string
  difficulty: string
  categories: string[]
  overallScore: number | null
  totalQuestions: number
  answeredQuestions: number
  durationMinutes: number
  startedAt: string
  completedAt: string | null
  answers: AnswerResult[]
}

export default function ResultsPage() {
  const router = useRouter()
  const params = useParams()
  const sessionId = params.id as string

  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)

  useEffect(() => {
    async function fetchSummary() {
      try {
        const res = await fetch(`/api/interview/${sessionId}/summary`)
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || "Failed to load results")
          return
        }
        setSummary(data)
      } catch {
        setError("Failed to connect to server")
      } finally {
        setLoading(false)
      }
    }
    fetchSummary()
  }, [sessionId])

  if (loading) {
    return (
      <div className="flex flex-col h-[100svh] items-center justify-center gap-3">
        <Loader2 size={32} className="animate-spin text-[var(--btn-primary)]" />
        <p className="text-sm text-[var(--text-body)]">Loading results...</p>
      </div>
    )
  }

  if (error || !summary) {
    return (
      <div className="flex flex-col h-[100svh] items-center justify-center gap-4">
        <p className="text-sm text-[var(--btn-danger)]">{error || "Session not found"}</p>
        <Button
          onClick={() => router.push("/practice")}
          className="bg-[var(--btn-primary)] text-white"
        >
          Back to Practice
        </Button>
      </div>
    )
  }

  const scoreColor =
    (summary.overallScore ?? 0) >= 70
      ? "text-green-600"
      : (summary.overallScore ?? 0) >= 40
        ? "text-yellow-600"
        : "text-[var(--btn-danger)]"

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 px-5 md:px-10 pt-5 md:pt-8 pb-3 md:pb-6">
        <div className="w-full max-w-[800px] mx-auto">
          <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--text-heading)]">
            Session Results
          </h1>
          <p className="text-[var(--text-body)] text-sm mt-1">
            {summary.status === "completed" ? "You completed all questions!" : "Session ended early"}
          </p>
        </div>
      </div>

      {/* Content — scrollable */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 md:px-10 pb-10">
        <div className="w-full max-w-[800px] mx-auto flex flex-col gap-6">

          {/* Score overview */}
          <div className="border border-border rounded-lg p-6 flex flex-col sm:flex-row items-center gap-6">
            <div className="flex flex-col items-center">
              <p className={cn("text-5xl font-extrabold", scoreColor)}>
                {summary.overallScore ?? 0}
              </p>
              <p className="text-sm text-[var(--text-body)] mt-1">Overall Score</p>
            </div>

            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-lg font-bold text-[var(--text-heading)]">
                  {summary.answeredQuestions}/{summary.totalQuestions}
                </p>
                <p className="text-xs text-[var(--text-body)]">Questions Answered</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-[var(--text-heading)]">
                  {summary.durationMinutes}m
                </p>
                <p className="text-xs text-[var(--text-body)]">Duration</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-[var(--text-heading)] capitalize">
                  {summary.difficulty}
                </p>
                <p className="text-xs text-[var(--text-body)]">Difficulty</p>
              </div>
            </div>
          </div>

          {/* Per-question breakdown */}
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-[var(--text-heading)]">Question Breakdown</h2>

            {summary.answers.map((answer, idx) => {
              const isExpanded = expandedIdx === idx
              const wasAnswered = answer.answeredAt !== null

              return (
                <div key={idx} className="border border-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => setExpandedIdx(isExpanded ? null : idx)}
                    className="w-full flex items-center justify-between p-4 text-left"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-heading)] truncate">
                        Q{idx + 1}: {answer.question?.text || "Question unavailable"}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {answer.question && (
                          <span className="text-xs bg-[var(--btn-primary-light)] text-[var(--btn-primary)] px-2 py-0.5 rounded-full">
                            {answer.question.category}
                          </span>
                        )}
                        {wasAnswered ? (
                          <span className={cn(
                            "text-xs font-semibold",
                            (answer.score ?? 0) >= 70 ? "text-green-600" : (answer.score ?? 0) >= 40 ? "text-yellow-600" : "text-[var(--btn-danger)]"
                          )}>
                            {answer.score}/100
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--text-body)]">Skipped</span>
                        )}
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp size={20} className="shrink-0 text-[var(--text-body)]" />
                    ) : (
                      <ChevronDown size={20} className="shrink-0 text-[var(--text-body)]" />
                    )}
                  </button>

                  {isExpanded && wasAnswered && (
                    <div className="px-4 pb-4 flex flex-col gap-4 border-t border-border pt-4">
                      {/* Your answer */}
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-heading)] mb-1">Your Answer</p>
                        <p className="text-sm text-[var(--text-body)] leading-relaxed bg-[var(--bg-muted)] p-3 rounded-lg">
                          {answer.transcript}
                        </p>
                      </div>

                      {/* Strengths */}
                      {answer.strengths.length > 0 && (
                        <div>
                          <p className="text-sm font-semibold text-green-600 mb-1">Strengths</p>
                          <ul className="flex flex-col gap-1">
                            {answer.strengths.map((s, i) => (
                              <li key={i} className="flex gap-2 text-sm text-[var(--text-body)]">
                                <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-green-500" />
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Improvements */}
                      {answer.improvements.length > 0 && (
                        <div>
                          <p className="text-sm font-semibold text-yellow-600 mb-1">Areas to Improve</p>
                          <ul className="flex flex-col gap-1">
                            {answer.improvements.map((s, i) => (
                              <li key={i} className="flex gap-2 text-sm text-[var(--text-body)]">
                                <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-yellow-500" />
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Sample answer */}
                      {answer.sampleAnswer && (
                        <div>
                          <p className="text-sm font-semibold text-[var(--btn-primary)] mb-1">Sample Answer</p>
                          <p className="text-sm text-[var(--text-body)] leading-relaxed">
                            {answer.sampleAnswer}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {isExpanded && !wasAnswered && (
                    <div className="px-4 pb-4 border-t border-border pt-4">
                      <p className="text-sm text-[var(--text-body)] italic">
                        This question was not answered.
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-center gap-4 pb-6">
            <Button
              variant="ghost"
              className="text-[var(--text-body)] px-6"
              onClick={() => router.push("/dashboard")}
            >
              Back to Dashboard
            </Button>
            <Button
              onClick={() => router.push("/practice")}
              className="bg-[var(--btn-primary)] hover:bg-[var(--btn-primary)]/90 text-white px-6"
            >
              Practice Again
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
