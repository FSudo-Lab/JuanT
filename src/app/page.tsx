import { LandingNav } from '@/features/marketing/components/landing-nav'
import { LandingHero } from '@/features/marketing/components/landing-hero'
import { LandingPlatform, LandingWalkthrough } from '@/features/marketing/components/landing-product-overview'
import { LandingWhy, LandingContact, LandingFooter } from '@/features/marketing/components/landing-closing'
import { LandingMotion } from '@/features/marketing/components/landing-motion'
import motionStyles from '@/features/marketing/components/landing-motion.module.css'

export default function Page() {
  return (
    <main id="landing-page" data-juant-intro="complete" className={`min-h-screen overflow-x-clip bg-[#f6f6f3] text-[#111111] ${motionStyles.page}`}>
      <LandingMotion />
      <LandingNav />

      <LandingHero />

      <LandingPlatform />

      <LandingWhy />

      <LandingWalkthrough />

      <LandingContact />
      <LandingFooter />
    </main>
  )
}
