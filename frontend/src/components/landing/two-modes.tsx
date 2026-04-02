import Link from "next/link"
import { SectionLabel } from "./section-label"

const modes = [
  {
    title: "Practice",
    titleLine2: "Mode",
    number: "01",
    href: "/practice",
    description:
      "Learn as you go. AI prompts guide you through your answer in real time — showing you what the interviewer is looking for, how to cover it, and ways to improve.",
    tags: ["Real-Time Hints", "AI Guidance", "Talking Points", "Scoring Feedback"],
  },
  {
    title: "Mock",
    titleLine2: "Interview",
    number: "02",
    href: "/mock-interview",
    description:
      "Test yourself blind. No hints, no prompts — just you and the AI interviewer. Get a full performance analysis when you're done.",
    tags: ["No Hints", "Full Session", "Score & Analysis", "Star Coverage"],
  },
]

export function TwoModes() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-6xl mx-auto px-6">
        <SectionLabel text="Two Modes" />
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200">
          {modes.map((mode) => (
            <Link
              key={mode.title}
              href={mode.href}
              className="group flex flex-col gap-5 px-8 py-14 md:px-12 md:py-20 bg-white hover:bg-[var(--landing-black)] transition-colors duration-300"
            >
              <span className="text-xs font-[family-name:var(--font-dm-mono)] font-light text-[var(--text-body)] group-hover:text-white/50 transition-colors duration-300">
                {mode.number}
              </span>
              <h3 className="text-4xl md:text-5xl font-[family-name:var(--font-cormorant)] italic leading-tight text-[var(--text-heading)] group-hover:text-white transition-colors duration-300">
                {mode.title}
                <br />
                {mode.titleLine2}
              </h3>
              <p className="text-sm font-[family-name:var(--font-dm-mono)] font-light leading-relaxed max-w-sm text-[var(--text-body)] group-hover:text-white/70 transition-colors duration-300">
                {mode.description}
              </p>
              <div className="flex flex-wrap gap-2">
                {mode.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] uppercase tracking-wider border border-gray-200 group-hover:border-white/20 font-[family-name:var(--font-dm-mono)] font-light px-3 py-1.5 rounded-none text-[var(--text-body)] group-hover:text-white/70 transition-colors duration-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <span className="w-10 h-10 flex items-center justify-center mt-2 text-[var(--text-heading)] group-hover:text-white/70 transition-colors duration-300">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
