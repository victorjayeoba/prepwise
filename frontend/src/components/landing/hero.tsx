"use client"

import { useRef, useEffect } from "react"
import Link from "next/link"
import { SectionLabel } from "./section-label"
import { useAuthContext } from "@/context/auth-context"

export function Hero() {
  const { user } = useAuthContext()
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = true
      videoRef.current.play().catch(() => {})
    }
  }, [])

  return (
    <section className="max-w-6xl mx-auto px-6 pt-10 pb-10 md:pt-20 md:pb-16">
      <div className="flex flex-col md:flex-row items-center justify-between gap-8 md:gap-16">
        <div className="flex-1 max-w-xl">
          <SectionLabel text="AI Interview Preparation" />
          <h1 className="mt-2 md:mt-4 font-[family-name:var(--font-cormorant)] text-[var(--landing-black)]">
            <span className="block text-5xl md:text-[96px] font-light leading-[1.1] tracking-[-1px]">Walk in</span>
            <span className="block text-5xl md:text-[96px] font-normal italic leading-[1.1] tracking-[-1px]">Ready.</span>
          </h1>
          <p className="mt-6 md:mt-10 text-xs md:text-[13px] text-[#888888] font-[family-name:var(--font-dm-mono)] font-light leading-[1.8] max-w-md">
            Prepwise gives you a private space to practice, stumble, and improve — before it counts. Guided
            practice and real mock interviews, powered by AI.
          </p>
          <Link
            href={user ? "/dashboard" : "/auth"}
            className="inline-block mt-6 md:mt-10 text-xs uppercase tracking-widest font-[family-name:var(--font-dm-mono)] font-light bg-[var(--text-heading)] text-white px-6 md:px-8 py-3 md:py-3.5 rounded-none hover:opacity-90 transition-opacity"
          >
            {user ? "Go to Dashboard" : "Start for Free"}
          </Link>
        </div>
        <div className="w-full md:w-[500px] h-[240px] md:h-[420px] rounded-none overflow-hidden bg-gray-100 shrink-0">
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
          >
            <source src="/landing_asset/prepwise_hero.mp4" type="video/mp4" />
          </video>
        </div>
      </div>
    </section>
  )
}
