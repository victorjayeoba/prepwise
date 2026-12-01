"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import Image from "next/image"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAuthContext } from "@/context/auth-context"
import { apiFetch } from "@/lib/client/api"
import { scoreColor, timeAgo } from "@/lib/client/format"

interface Stats {
  totalSessions: number
  totalPracticeTime: number
  technicalReadiness: number
  behaviouralReadiness: number
}

interface Activity {
  id: string
  interviewSessionId: string | null
  title: string
  type: string
  score: number
  createdAt: string
}

function formatTime(hours: number): string {
  if (hours === 0) return "0hrs"
  if (hours < 1) return `${Math.round(hours * 60)}min`
  return `${Math.round(hours)}hrs`
}

export default function Home() {
  const { user } = useAuthContext()
  const [stats, setStats] = useState<Stats>({
    totalSessions: 0,
    totalPracticeTime: 0,
    technicalReadiness: 0,
    behaviouralReadiness: 0,
  })
  const [activity, setActivity] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    setLoadFailed(false)
    try {
      const res = await apiFetch("/api/dashboard")
      if (!res.ok) throw new Error()
      const data = await res.json()
      setStats(data.stats)
      setActivity(data.recentActivity)
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  const statCards = [
    { label: "Total sessions", value: String(stats.totalSessions) },
    { label: "Total practice time", value: formatTime(stats.totalPracticeTime) },
    { label: "Technical Readiness", value: `${stats.technicalReadiness}%`, color: scoreColor(stats.technicalReadiness) },
    { label: "Behavioural Readiness", value: `${stats.behaviouralReadiness}%`, color: scoreColor(stats.behaviouralReadiness) },
  ]

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-10">
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-6 md:gap-8">
        {/* Welcome */}
        <div>
          <h1 className="text-4xl font-extrabold text-[var(--text-heading)]">
            {user?.firstName ? `Welcome back, ${user.firstName}` : "Welcome back"}
          </h1>
          <p className="text-[var(--text-body)] text-sm md:text-base mt-1">Pick up where you left off, or start a new session</p>
          <hr className="mt-4 border-border" />
        </div>

        {/* Overview */}
        <div>
          <h2 className="text-lg md:text-xl font-bold text-[var(--text-heading)]">Overview</h2>
          <p className="text-[var(--text-body)] text-sm mt-1">Complete overview of your data</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
            {statCards.map((stat) => (
              <Card key={stat.label}>
                <CardContent className="pt-6">
                  <p className={`text-2xl font-bold ${stat.color || "text-[var(--text-heading)]"}`}>
                    {loading || loadFailed ? "-" : stat.value}
                  </p>
                  <p className="text-sm text-[var(--text-body)] mt-1">{stat.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg text-[var(--text-heading)]">Practice mode</CardTitle>
              <CardDescription className="text-[var(--text-body)]">
                Get real-time AI guidance and suggested talking points as you practice answering interview questions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" asChild><Link href="/practice">Start Practice</Link></Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg text-[var(--text-heading)]">Mock interview</CardTitle>
              <CardDescription className="text-[var(--text-body)]">
                Experience a real interview simulation without AI assistance. Test your skill under pressure.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" asChild><Link href="/mock-interview">Start interview</Link></Button>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-lg text-[var(--text-heading)]">Recent Activity</CardTitle>
            {activity.length > 0 && (
              <Link href="/analytics" className="text-sm text-[var(--sidebar-active-icon)] hover:underline">View All</Link>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <p className="text-sm text-[var(--text-body)] py-4">Loading...</p>
            ) : loadFailed ? (
              <div role="alert" className="flex items-center gap-3 py-4">
                <p className="text-sm text-[var(--btn-danger)]">Couldn&apos;t load your activity.</p>
                <Button variant="outline" size="sm" onClick={fetchDashboard}>Retry</Button>
              </div>
            ) : activity.length === 0 ? (
              <p className="text-sm text-[var(--text-body)] py-4">No activity yet. Start a mock interview or practice session to see your progress here.</p>
            ) : (
              activity.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3 border-b last:border-b-0 border-border">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[var(--bg-muted)] flex items-center justify-center shrink-0">
                      <Image src="/icons/video.svg" alt="Session" width={18} height={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[var(--text-heading)] truncate">{item.title}</p>
                      <p className="text-xs text-[var(--text-body)]">
                        Score: {item.score}% &bull; {timeAgo(item.createdAt)}
                      </p>
                    </div>
                  </div>
                  {item.interviewSessionId ? (
                    <Button variant="outline" size="sm" className="shrink-0 ml-3" asChild>
                      <Link href={`/practice/${item.interviewSessionId}/results`}>View Feedback</Link>
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" className="shrink-0 ml-3" disabled>View Feedback</Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
