const tags = [
  "Personal Building",
  "Killer Mock Interview",
  "AI-Powered Analysis",
  "View Activity Dashboard",
  "Real-Time Feedback",
  "AI Helper",
]

export function FeatureMarquee() {
  return (
    <section className="bg-[var(--landing-black)] py-4 overflow-hidden">
      <div className="flex animate-marquee whitespace-nowrap gap-8">
        {[...tags, ...tags].map((tag, i) => (
          <span
            key={i}
            className="text-xs uppercase tracking-widest text-white/70 font-[family-name:var(--font-dm-mono)] font-light flex items-center gap-8"
          >
            {tag}
            <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
          </span>
        ))}
      </div>
    </section>
  )
}
