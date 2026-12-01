"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { SectionLabel } from "./section-label"
import { Home, LogOut, Mic, PhoneOff, CheckCircle2, AlertCircle, Pause, Play } from "lucide-react"
import { navItems } from "@/lib/client/nav"

type Scene = "dashboard" | "mock" | "practice" | "analysis"
const scenes: Scene[] = ["dashboard", "mock", "practice", "analysis"]
const SCENE_DURATION = 5000

function DashboardScene() {
  return (
    <div className="flex-1 bg-white p-4 md:p-8 overflow-hidden animate-[fadeIn_0.5s_ease-out]">
      <h2 className="text-base md:text-xl font-bold text-[var(--text-heading)]">Welcome back</h2>
      <p className="text-[10px] md:text-xs text-[var(--text-body)] mt-1">Pick up where you left off, or start a new session</p>
      <div className="h-px bg-gray-100 mt-3 md:mt-4 mb-4 md:mb-6" />

      <p className="text-xs md:text-sm font-semibold text-[var(--text-heading)]">Overview</p>
      <p className="text-[10px] text-[var(--text-body)] mt-0.5">Complete overview of your data</p>

      <div className="grid grid-cols-4 gap-1.5 md:gap-3 mt-3 md:mt-4">
        {[
          { value: "12", label: "Total sessions" },
          { value: "8hrs", label: "Practice time" },
          { value: "81%", label: "Technical", color: "text-green-500" },
          { value: "26%", label: "Behavioural", color: "text-red-500" },
        ].map((stat) => (
          <div key={stat.label} className="border border-gray-100 rounded-lg p-2 md:p-4">
            <p className={`text-sm md:text-lg font-bold ${stat.color || "text-[var(--text-heading)]"}`}>{stat.value}</p>
            <p className="text-[8px] md:text-[10px] text-[var(--text-body)] mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5 md:gap-3 mt-3 md:mt-5">
        <div className="border border-gray-100 rounded-lg p-2 md:p-4">
          <p className="text-[10px] md:text-sm font-semibold text-[var(--text-heading)]">Practice mode</p>
          <p className="text-[8px] md:text-[10px] text-[var(--text-body)] mt-0.5 md:mt-1 leading-relaxed">Get real-time AI guidance and talking points.</p>
          <div className="mt-2 md:mt-3 inline-block text-[8px] md:text-[10px] border border-gray-200 rounded px-2 md:px-3 py-0.5 md:py-1 text-[var(--text-heading)]">Start Practice</div>
        </div>
        <div className="border border-gray-100 rounded-lg p-2 md:p-4">
          <p className="text-[10px] md:text-sm font-semibold text-[var(--text-heading)]">Mock interview</p>
          <p className="text-[8px] md:text-[10px] text-[var(--text-body)] mt-0.5 md:mt-1 leading-relaxed">Real interview simulation without AI assistance.</p>
          <div className="mt-2 md:mt-3 inline-block text-[8px] md:text-[10px] border border-gray-200 rounded px-2 md:px-3 py-0.5 md:py-1 text-[var(--text-heading)]">Start Interview</div>
        </div>
      </div>

      <div className="border border-gray-100 rounded-lg p-2 md:p-4 mt-3 md:mt-5">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] md:text-sm font-semibold text-[var(--text-heading)]">Recent Activity</p>
          <span className="text-[8px] md:text-[10px] text-[var(--sidebar-active-icon)]">View All</span>
        </div>
        {[
          { title: "Mock Interview - Intermediate", score: 78, time: "2h ago" },
          { title: "Practice Session - Advanced", score: 64, time: "5h ago" },
        ].map((a) => (
          <div key={a.title} className="flex items-center justify-between py-1.5 md:py-2.5 border-b last:border-b-0 border-gray-50">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="w-6 h-6 md:w-8 md:h-8 rounded-md bg-[var(--bg-muted)] flex items-center justify-center">
                <Image src="/icons/video.svg" alt="Session" width={12} height={12} />
              </div>
              <div>
                <p className="text-[9px] md:text-xs font-medium text-[var(--text-heading)]">{a.title}</p>
                <p className="text-[8px] md:text-[10px] text-[var(--text-body)]">Score: {a.score}% &bull; {a.time}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function MockScene() {
  const [visibleLines, setVisibleLines] = useState(0)

  useEffect(() => {
    const t1 = setTimeout(() => setVisibleLines(1), 600)
    const t2 = setTimeout(() => setVisibleLines(2), 2000)
    const t3 = setTimeout(() => setVisibleLines(3), 3400)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [])

  const lines = [
    { speaker: "Linda", text: "Tell me about a time you led a project under pressure." },
    { speaker: "You", text: "At my last role, we had a critical deadline for a product launch..." },
    { speaker: "You", text: "I coordinated across three teams and we shipped two days early." },
  ]

  return (
    <div className="flex-1 bg-white p-3 md:p-6 overflow-hidden animate-[fadeIn_0.5s_ease-out]">
      <div className="flex items-center justify-between mb-3 md:mb-4">
        <div>
          <h3 className="text-[var(--text-heading)] text-xs md:text-sm font-semibold">Mock Interview</h3>
          <p className="text-[var(--text-body)] text-[9px] md:text-[10px] mt-0.5">Question 2 of 5</p>
        </div>
        <div className="flex items-center gap-1.5 text-[var(--text-body)] text-[9px] md:text-[10px]">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
          Live
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:gap-3">
        <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-100">
          <Image src="/image/interviewer-1.png" alt="Interviewer" fill className="object-cover" />
          <div className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[8px] md:text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
            Linda
            <span className="flex gap-[2px] items-end h-2.5">
              <span className="w-[2px] bg-white rounded-full animate-pulse h-1" />
              <span className="w-[2px] bg-white rounded-full animate-pulse h-2.5 [animation-delay:150ms]" />
              <span className="w-[2px] bg-white rounded-full animate-pulse h-1.5 [animation-delay:300ms]" />
            </span>
          </div>
        </div>
        <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-100">
          <Image src="/image/interviewee.png" alt="You" fill className="object-cover" />
          <div className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[8px] md:text-[10px] px-1.5 py-0.5 rounded">You</div>
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 mt-3">
        <div className="w-7 h-7 md:w-9 md:h-9 rounded-full bg-gray-100 flex items-center justify-center">
          <Mic size={13} className="text-[var(--text-heading)]" />
        </div>
        <div className="w-7 h-7 md:w-9 md:h-9 rounded-full bg-red-500 flex items-center justify-center">
          <PhoneOff size={13} className="text-white" />
        </div>
      </div>

      <div className="mt-3 md:mt-4 border border-gray-200 rounded-lg p-2.5 md:p-3">
        <p className="text-[8px] md:text-[10px] text-[var(--text-body)] uppercase tracking-wider mb-2">Live Transcript</p>
        <div className="flex flex-col gap-2 min-h-[48px]">
          {lines.slice(0, visibleLines).map((line, i) => (
            <div key={i} className="animate-[fadeIn_0.4s_ease-out]">
              <span className={`text-[9px] md:text-[10px] font-semibold ${line.speaker === "Linda" ? "text-[#4f46e5]" : "text-emerald-600"}`}>{line.speaker}</span>
              <p className="text-[9px] md:text-[10px] text-[var(--text-body)] mt-0.5">{line.text}</p>
            </div>
          ))}
          {visibleLines > 0 && visibleLines < 3 && (
            <span className="flex gap-1 items-center">
              <span className="w-1 h-1 rounded-full bg-gray-300 animate-pulse" />
              <span className="w-1 h-1 rounded-full bg-gray-300 animate-pulse [animation-delay:200ms]" />
              <span className="w-1 h-1 rounded-full bg-gray-300 animate-pulse [animation-delay:400ms]" />
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function PracticeScene() {
  const [showFeedback, setShowFeedback] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setShowFeedback(true), 2000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="flex-1 bg-white p-3 md:p-6 overflow-hidden animate-[fadeIn_0.5s_ease-out]">
      <div className="flex items-center justify-between mb-3 md:mb-4">
        <div>
          <h3 className="text-sm md:text-base font-bold text-[var(--text-heading)]">Practice mode</h3>
          <p className="text-[9px] md:text-xs text-[var(--text-body)] mt-0.5">Practice with real-time AI guidance</p>
        </div>
        <div className="text-[9px] md:text-[10px] text-[var(--text-body)]">1 / 3</div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:gap-3">
        {/* AI Orb */}
        <div className="relative aspect-video rounded-lg overflow-hidden bg-[#0a0a1a]">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-12 h-12 md:w-16 md:h-16 rounded-full">
              <div className="absolute -inset-3 rounded-full opacity-30 blur-xl animate-[ai-pulse_1.5s_ease-in-out_infinite]" style={{ background: "radial-gradient(circle, #6366f1, #3b82f6, #06b6d4)" }} />
              <div className="absolute -inset-1.5 rounded-full opacity-50 blur-md animate-[ai-spin_3s_linear_infinite]" style={{ background: "conic-gradient(from 0deg, #6366f1, #3b82f6, #06b6d4, #8b5cf6, #6366f1)" }} />
              <div className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 35% 35%, #818cf8, #4f46e5, #3730a3)" }} />
              <div className="absolute inset-0 rounded-full opacity-60" style={{ background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4) 0%, transparent 50%)" }} />
            </div>
          </div>
          <div className="absolute bottom-1.5 left-1.5 bg-black/50 text-white text-[8px] md:text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
            Linda.AI
            <span className="flex gap-[2px] items-end h-2.5">
              <span className="w-[2px] bg-white rounded-full animate-pulse h-1" />
              <span className="w-[2px] bg-white rounded-full animate-pulse h-2.5 [animation-delay:150ms]" />
              <span className="w-[2px] bg-white rounded-full animate-pulse h-1.5 [animation-delay:300ms]" />
            </span>
          </div>
        </div>
        {/* User */}
        <div className="relative aspect-video bg-gradient-to-br from-red-500/80 to-blue-600/80 rounded-lg overflow-hidden">
          <div className="absolute bottom-1.5 left-1.5 bg-black/50 text-white text-[8px] md:text-[10px] px-1.5 py-0.5 rounded">You</div>
        </div>
      </div>

      {/* Question + Guidance */}
      <div className="mt-3 md:mt-4 bg-[var(--bg-muted)] rounded-lg p-2.5 md:p-4">
        <div className="bg-white rounded-lg p-2.5 md:p-4">
          <p className="text-[8px] md:text-[10px] uppercase tracking-wider text-[var(--text-body)]">Practice Question</p>
          <p className="text-[10px] md:text-sm font-bold text-[var(--text-heading)] mt-1">&ldquo;How do you handle disagreements with team members?&rdquo;</p>
          <div className="flex gap-1.5 mt-2">
            <span className="text-[7px] md:text-[9px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full">behavioural</span>
            <span className="text-[7px] md:text-[9px] bg-gray-100 text-[var(--text-body)] px-1.5 py-0.5 rounded-full">collaboration</span>
          </div>
        </div>

        {/* Feedback */}
        {showFeedback && (
          <div className="bg-white rounded-lg p-2.5 md:p-4 mt-2 animate-[fadeIn_0.5s_ease-out]">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] md:text-xs font-bold text-[var(--text-heading)]">Answer Feedback</p>
              <span className="text-xs md:text-sm font-bold text-green-600">87/100</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "Relevance", value: 23 },
                { label: "Coverage", value: 21 },
                { label: "Clarity", value: 24 },
                { label: "Depth", value: 19 },
              ].map((item) => (
                <div key={item.label} className="flex flex-col items-center gap-0.5 p-1 md:p-1.5 rounded bg-[var(--bg-muted)]">
                  <span className="text-[7px] md:text-[9px] text-[var(--text-body)]">{item.label}</span>
                  <span className="text-[10px] md:text-xs font-bold text-[var(--text-heading)]">{item.value}/25</span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-1">
              <div className="flex gap-1.5 items-start">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 mt-1 shrink-0" />
                <p className="text-[8px] md:text-[10px] text-[var(--text-body)]">Strong use of a real example with clear outcome</p>
              </div>
              <div className="flex gap-1.5 items-start">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mt-1 shrink-0" />
                <p className="text-[8px] md:text-[10px] text-[var(--text-body)]">Could expand on how you resolved the disagreement</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function AnalysisScene() {
  const [visibleItems, setVisibleItems] = useState(0)

  useEffect(() => {
    const t1 = setTimeout(() => setVisibleItems(1), 400)
    const t2 = setTimeout(() => setVisibleItems(2), 800)
    const t3 = setTimeout(() => setVisibleItems(3), 1200)
    const t4 = setTimeout(() => setVisibleItems(4), 1600)
    const t5 = setTimeout(() => setVisibleItems(5), 2000)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); clearTimeout(t5) }
  }, [])

  const improvements = [
    { type: "good", text: "Excellent use of STAR method in behavioral questions" },
    { type: "good", text: "Excellent Pace! You stayed in the ideal range throughout" },
    { type: "bad", text: "Reduce filler words ('um', 'like') — try pausing silently" },
    { type: "bad", text: "Connect experiences more directly to the specific company" },
    { type: "warn", text: "Practice the 'Why this company' question — answer was too generic" },
  ]

  const questions = [
    { num: 1, text: "Tell me about yourself", score: 88, color: "bg-green-500" },
    { num: 2, text: "Describe a challenge you overcame?", score: 70, color: "bg-orange-400" },
  ]

  return (
    <div className="flex-1 bg-white p-3 md:p-6 overflow-y-auto animate-[fadeIn_0.5s_ease-out]">
      <h2 className="text-base md:text-xl font-bold text-[var(--text-heading)]">Session Analysis</h2>
      <p className="text-[9px] md:text-xs text-[var(--text-body)] mt-0.5">Practice mode &bull; 5 questions &bull; 16 min 48 sec &bull; Today, 11:30am</p>

      <div className="mt-4 md:mt-6">
        <p className="text-xs md:text-sm font-bold text-[var(--text-heading)] mb-2 md:mb-3">Key improvement area</p>
        <div className="flex flex-col gap-1.5 md:gap-2">
          {improvements.slice(0, visibleItems).map((item, i) => (
            <div
              key={i}
              className={`flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-2.5 rounded-lg animate-[fadeIn_0.3s_ease-out] ${
                item.type === "good" ? "bg-green-50" : item.type === "bad" ? "bg-red-50" : "bg-orange-50"
              }`}
            >
              {item.type === "good" ? (
                <CheckCircle2 size={14} className="text-green-500 shrink-0" />
              ) : (
                <AlertCircle size={14} className={`shrink-0 ${item.type === "bad" ? "text-red-400" : "text-orange-400"}`} />
              )}
              <p className="text-[9px] md:text-xs text-[var(--text-heading)]">{item.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 md:mt-6">
        <p className="text-xs md:text-sm font-bold text-[var(--text-heading)] mb-2 md:mb-3">Per question breakdown</p>
        <div className="flex flex-col gap-2 md:gap-3">
          {questions.map((q) => (
            <div key={q.num} className="border border-gray-100 rounded-lg p-3 md:p-4 animate-[fadeIn_0.4s_ease-out]">
              <div className="flex items-center justify-between">
                <p className="text-[10px] md:text-sm font-semibold text-[var(--text-heading)]">Q{q.num} — {q.text}</p>
                <span className={`text-[10px] md:text-xs font-bold px-2 py-0.5 rounded-full ${
                  q.score >= 80 ? "bg-green-50 text-green-600" : "bg-orange-50 text-orange-600"
                }`}>{q.score}%</span>
              </div>
              <div className="w-full h-1.5 md:h-2 bg-gray-100 rounded-full mt-2 overflow-hidden">
                <div className={`h-full ${q.color} rounded-full transition-all duration-1000`} style={{ width: `${q.score}%` }} />
              </div>
              <div className="mt-2 md:mt-3 bg-orange-50/50 border-l-2 border-orange-300 px-2 md:px-3 py-1.5 md:py-2 rounded-r">
                <p className="text-[8px] md:text-[10px] text-[var(--text-body)] italic">
                  {q.num === 1
                    ? "Good introduction covering experience and motivation. Consider adding a specific achievement."
                    : "Solid example but could expand on the specific actions taken and lessons learned."}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function AppPreview() {
  const [sceneIndex, setSceneIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const currentScene = scenes[sceneIndex]

  useEffect(() => {
    if (paused) return
    const interval = setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % scenes.length)
    }, SCENE_DURATION)
    return () => clearInterval(interval)
  }, [paused])

  const activeNav = currentScene === "dashboard" ? "Home"
    : currentScene === "practice" || currentScene === "analysis" ? "Practice mode"
    : "Mock Interview"

  return (
    <section className="py-20 bg-[#F8FAFC]">
      <div className="max-w-6xl mx-auto px-6">
        <SectionLabel text="The Product" />

        <div className="overflow-hidden rounded-xl border border-gray-200 shadow-xl max-w-4xl mx-auto">
          {/* Browser chrome */}
          <div className="bg-[#F5F5F5] border-b border-gray-200 px-4 py-2.5 md:py-3 flex items-center gap-2">
            <span className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-full bg-[#FF5F57]" />
            <span className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-full bg-[#FEBC2E]" />
            <span className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-full bg-[#28C840]" />
            <div className="flex-1 flex justify-center">
              <div className="bg-white rounded-md px-4 py-1 text-[9px] md:text-[10px] text-gray-400 w-40 md:w-64 text-center border border-gray-100">
                prepwise.com
              </div>
            </div>
          </div>

          {/* App */}
          <div className="flex h-[420px] md:h-[560px]">
            {/* Sidebar */}
            <div className="hidden md:flex w-[180px] bg-[var(--sidebar)] shrink-0 flex-col py-5 px-3">
              <span className="text-white font-semibold text-sm px-3 mb-6">Prepwise</span>
              <nav className="flex flex-col gap-1 flex-1">
                {navItems.map((item) => {
                  const isActive = item.label === activeNav
                  return (
                    <div
                      key={item.label}
                      className={`flex items-center gap-3 h-9 px-3 rounded-xl text-xs transition-colors duration-300 ${
                        isActive
                          ? "bg-[var(--sidebar-active)] text-[var(--sidebar-active-icon)]"
                          : "text-white/50"
                      }`}
                    >
                      {item.icon === "home" ? (
                        <Home size={16} className="shrink-0" />
                      ) : (
                        <Image src={item.icon} alt="" width={16} height={16} className="shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </div>
                  )
                })}
              </nav>
              <div className="flex items-center gap-3 h-9 px-3 text-white/40 text-xs">
                <LogOut size={16} />
                <span>Sign out</span>
              </div>
            </div>

            {/* Scene content */}
            {currentScene === "dashboard" && <DashboardScene />}
            {currentScene === "mock" && <MockScene key="mock" />}
            {currentScene === "practice" && <PracticeScene key="practice" />}
            {currentScene === "analysis" && <AnalysisScene key="analysis" />}
          </div>

        </div>

        {/* Progress dots - outside the frame */}
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play preview" : "Pause preview"}
            className="mr-2 text-gray-400 hover:text-[var(--landing-black)] transition-colors"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          {scenes.map((scene, i) => (
            <button
              key={scene}
              onClick={() => setSceneIndex(i)}
              aria-label={`Show ${scene} preview`}
              aria-current={i === sceneIndex ? "true" : undefined}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === sceneIndex ? "w-6 bg-[var(--landing-black)]" : "w-1.5 bg-gray-300"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
