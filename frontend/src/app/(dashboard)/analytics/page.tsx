"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import Image from "next/image"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { apiFetch } from "@/lib/client/api"
import { scoreColor, timeAgo } from "@/lib/client/format"

interface SessionItem {
  id: string
  interviewSessionId: string | null
  title: string
  type: string
  category: string
  score: number
  durationMinutes: number
  createdAt: string
}

interface SessionsResponse {
  items: SessionItem[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export default function AnalyticsPage() {
  const [data, setData] = useState<SessionsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [loadFailed, setLoadFailed] = useState(false)

  const fetchSessions = useCallback(async (pageNum: number) => {
    setLoading(true)
    setLoadFailed(false)
    try {
      const res = await apiFetch(`/api/sessions?page=${pageNum}`)
      if (!res.ok) throw new Error()
      setData(await res.json())
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSessions(page)
  }, [page, fetchSessions])

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-10">
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-6 md:gap-8">
        {/* Header */}
        <div>
          <h1 className="text-4xl font-extrabold text-[var(--text-heading)]">Analytics</h1>
          <p className="text-[var(--text-body)] text-sm md:text-base mt-1">
            All your past sessions in one place
          </p>
          <hr className="mt-4 border-border" />
        </div>

        {/* Sessions table */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-lg text-[var(--text-heading)]">All Sessions</CardTitle>
            {data && (
              <p className="text-sm text-[var(--text-body)]">
                {data.total} total
              </p>
            )}
          </CardHeader>
          <CardContent>
            {loading && !data ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 size={24} className="animate-spin text-[var(--btn-primary)]" />
              </div>
            ) : loadFailed ? (
              <div role="alert" className="flex flex-col items-center gap-3 py-12">
                <p className="text-sm text-[var(--btn-danger)]">Couldn&apos;t load your sessions.</p>
                <Button variant="outline" size="sm" onClick={() => fetchSessions(page)}>Retry</Button>
              </div>
            ) : !data || data.items.length === 0 ? (
              <p className="text-sm text-[var(--text-body)] py-12 text-center">
                No sessions yet. Start a practice or mock interview to see your history here.
              </p>
            ) : (
              <>
                <div className="flex flex-col">
                  {data.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-4 border-b last:border-b-0 border-border gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-[var(--bg-muted)] flex items-center justify-center shrink-0">
                          <Image src="/icons/video.svg" alt="Session" width={18} height={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-sm text-[var(--text-heading)] truncate">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-xs text-[var(--text-body)]">
                            <span className="capitalize">{item.category}</span>
                            <span>&bull;</span>
                            <span>{item.durationMinutes}min</span>
                            <span>&bull;</span>
                            <span>{timeAgo(item.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={cn("text-sm font-semibold", scoreColor(item.score))}>
                          {item.score}%
                        </span>
                        {item.interviewSessionId ? (
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/practice/${item.interviewSessionId}/results`}>
                              View Feedback
                            </Link>
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" disabled>
                            View Feedback
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {data.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1 || loading}
                      aria-label="Previous page"
                    >
                      <ChevronLeft size={16} />
                    </Button>

                    {Array.from({ length: data.totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        disabled={loading}
                        aria-label={`Page ${p}`}
                        aria-current={p === page ? "page" : undefined}
                        className={cn(
                          "w-9 h-9 rounded-md text-sm font-medium transition-colors",
                          p === page
                            ? "bg-[var(--btn-primary)] text-white"
                            : "border border-border text-[var(--text-body)] hover:bg-[var(--bg-muted)]"
                        )}
                      >
                        {p}
                      </button>
                    ))}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                      disabled={page === data.totalPages || loading}
                      aria-label="Next page"
                    >
                      <ChevronRight size={16} />
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
