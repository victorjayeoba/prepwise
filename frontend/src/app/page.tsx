import { Navbar } from "@/components/landing/navbar"
import { Hero } from "@/components/landing/hero"
import { FeatureMarquee } from "@/components/landing/feature-marquee"
import { AppPreview } from "@/components/landing/app-preview"
import { TwoModes } from "@/components/landing/two-modes"
import { HowItWorks } from "@/components/landing/how-it-works"
import { Testimonials } from "@/components/landing/testimonials"
import { Stats } from "@/components/landing/stats"
import { FinalCTA } from "@/components/landing/final-cta"
import { Footer } from "@/components/landing/footer"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <Hero />
      <FeatureMarquee />
      <AppPreview />
      <TwoModes />
      <HowItWorks />
      <Testimonials />
      <Stats />
      <FinalCTA />
      <Footer />
    </div>
  )
}
