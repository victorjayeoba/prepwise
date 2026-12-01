import Link from "next/link";

export function FinalCTA() {
  return (
    <section className="py-[120px] border-b border-black/10 bg-white">
      <div className="max-w-3xl mx-auto px-6 flex flex-col items-center text-center gap-4">
        {/* Headline */}
        <h2 className="font-[family-name:var(--font-cormorant)] text-[#0A0A0A] tracking-[-1px] md:tracking-[-2.4px]">
          <span className="block text-[36px] md:text-[64px] leading-[1.1] font-light">Your Next Interview</span>
          <span className="block text-[36px] md:text-[64px] leading-[1.1] font-normal italic">Starts here.</span>
        </h2>

        {/* Copy */}
        <p className="text-[13px] leading-[23px] text-[#888888] max-w-[683px] font-[family-name:var(--font-dm-mono)]">
          No generic tips. Just honest, AI-powered practice that prepares you
          for the real thing.
        </p>

        {/* CTA Button */}
        <Link
          href="/auth"
          className="mt-4 inline-flex items-center justify-center px-10 py-4 bg-[#0A0A0A] text-[#F7F6F2] text-[11px] tracking-[1.65px] uppercase font-[family-name:var(--font-dm-mono)] hover:opacity-80 transition-opacity"
        >
          Start for free
        </Link>
      </div>
    </section>
  );
}
