import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { LandingButton, LandingLabel, LandingSection } from './landing-primitives'
import { Landing201Preview } from './landing-201-preview'
import styles from './landing-hero.module.css'

const headcountBars = [
  { day: 'Mon', height: '58%' },
  { day: 'Tue', height: '76%' },
  { day: 'Wed', height: '66%' },
  { day: 'Thu', height: '88%' },
  { day: 'Fri', height: '72%' },
] as const

function HeroTablet() {
  return (
    <div className={styles.tabletScene}>
      <div className={styles.tablet}>
        <div className={styles.tabletScreen}>
          <div className={styles.tabletTop}>
            <div className={styles.tabletBrand}><span>JT</span><strong>JuanT workspace</strong></div>
            <span className={styles.tabletSample}>Sample preview</span>
          </div>
          <div className={styles.tabletBody}>
            <div className={styles.tabletHeading}>
              <span>Workspace / Overview</span>
              <strong>Good morning, Alex.</strong>
            </div>
            <div className={styles.dashboardGrid}>
              <section className={styles.headcountCard} aria-label="Fictional headcount chart">
                <span className={styles.dashboardLabel}>Headcount / sample week</span>
                <div className={styles.barChart} aria-hidden="true">
                  {headcountBars.map(({ day, height }) => (
                    <div className={styles.barColumn} key={day}>
                      <span className={styles.barTrack}><span className={styles.barFill} style={{ height }} /></span>
                      <span>{day}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className={styles.leaveCard} aria-label="Fictional leave calendar">
                <span className={styles.dashboardLabel}>Leave calendar</span>
                <div className={styles.calendarGrid} aria-hidden="true">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={index}>{day}</span>)}
                  {[15, 16, 17, 18, 19, 20, 21].map((date) => <span className={date === 17 ? styles.calendarMarked : ''} key={date}>{date}</span>)}
                </div>
              </section>
              <section className={styles.payslipCard}>
                <span className={styles.dashboardLabel}>Payslip status</span>
                <div className={styles.payslipRow}><strong>Apr 1–15, 2026</strong><span>Released</span></div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function LandingHero() {
  return (
    <LandingSection id="top" className={styles.hero} aria-labelledby="landing-hero-heading">
      <div className={styles.heroInner}>
        <div className={styles.copy}>
          <LandingLabel className={styles.eyebrow} data-hero-part="label">THE HUMAN OPERATING SYSTEM</LandingLabel>
          <h1 id="landing-hero-heading" className={styles.heading}>
            <span data-hero-part="headline-1">People work</span>
            <span data-hero-part="headline-2">better here.</span>
          </h1>
          <p className={styles.description} data-hero-part="text">HR, work and pay for Philippine teams.</p>
          <div className={styles.actions} data-hero-part="buttons">
            <LandingButton href="/demo-booking" className={styles.primaryAction}>Book a demo <ArrowUpRight size={18} aria-hidden="true" /></LandingButton>
            <LandingButton href="#walkthrough" variant="secondary" className={styles.secondaryAction}>See how it works</LandingButton>
          </div>
        </div>
        <div className={styles.visual}>
          <div className={styles.photoFrame}>
            <Image
              src="/juant-team-hero.png"
              alt="Four colleagues collaborating around a table"
              fill
              sizes="(max-width: 900px) 100vw, 55vw"
              preload
              className={styles.teamPhoto}
            />
          </div>
          <div className={styles.photoOverlay} aria-hidden="true" />
          <HeroTablet />
          <div className={styles.floatingPreview} data-hero-part="card"><Landing201Preview /></div>
        </div>
      </div>
    </LandingSection>
  )
}
