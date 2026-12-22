import Image from 'next/image'
import { ShieldCheck, Sparkles } from 'lucide-react'
import { LegalLinks } from '@/features/legal/legal-links'
import { LandingLabel, LandingSection } from './landing-primitives'
import { LandingCtaCard } from './landing-cta-card'
import designStyles from './landing-design.module.css'
import styles from './landing-closing.module.css'

export function LandingWhy() {
  return (
    <LandingSection id="why-juant" tabIndex={-1} aria-labelledby="why-heading" className={styles.why}>
      <div className={styles.whyGrid}>
        <div className={styles.whyIntro}>
          <LandingLabel>02 / Why JuanT</LandingLabel>
          <h2 id="why-heading">Make work feel <span>lighter.</span></h2>
        </div>
        <div className={styles.whyDetails}>
          <div className={styles.benefits}>
            <article>
              <ShieldCheck aria-hidden="true" />
              <h3>Trust, by design.</h3>
              <p>JuanT gives Employee and HR users separate workspaces based on their assigned role.</p>
            </article>
            <article>
              <Sparkles aria-hidden="true" />
              <h3>Clarity at every step.</h3>
              <p>Less chasing. Fewer spreadsheets. One beautifully organized place for the work behind your people.</p>
            </article>
          </div>
          <div className={styles.rolePreview}>
            <div className={styles.previewHeading}><span>Role views</span><span>Sample preview</span></div>
            <div className={styles.roleGrid}>
              <div>
                <span className={styles.roleLabel}>Employee view</span>
                <p>My schedule</p>
                <p>Leave requests</p>
              </div>
              <div>
                <span className={styles.roleLabel}>HR view</span>
                <p>Employee records</p>
                <p>Approval center</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </LandingSection>
  )
}

export function LandingContact() {
  return (
    <LandingSection id="contact" tabIndex={-1} aria-labelledby="contact-heading" className={styles.cta}>
      <span className={styles.ctaWatermark} aria-hidden="true">JUANT</span>
      <div className={styles.ctaRow}>
        <div className={styles.ctaCopy}>
          <LandingLabel className={styles.ctaLabel}>03 / Start here</LandingLabel>
          <h2 id="contact-heading">Your people are worth the upgrade.</h2>
        </div>
        <LandingCtaCard />
      </div>
    </LandingSection>
  )
}

export function LandingFooter() {
  return (
    <footer className={[designStyles.system, styles.footer].join(' ')}>
      <div className={styles.footerGrid}>
        <div className={styles.footerBrand}>
          <a href="#top" aria-label="JuanT home">
            <Image src="/JuanT%20Logo.jpeg" width={36} height={36} alt="" />
            <strong>JUANT<span>.</span></strong>
          </a>
          <p>People first. Always.</p>
        </div>
        <nav aria-label="Footer page links" className={styles.footerLinks}>
          <span>Explore</span>
          <a href="#platform">Platform</a>
          <a href="#why-juant">Why JuanT</a>
          <a href="#walkthrough">Product walkthrough</a>
          <a href="#contact">Contact</a>
        </nav>
        <nav aria-label="Footer account links" className={styles.footerLinks}>
          <span>JuanT</span>
          <a href="/signin">Sign in</a>
          <a href="/demo-booking">Book a demo</a>
        </nav>
        <div className={styles.footerLinks}>
          <span>Get in touch</span>
          <a href="mailto:hello@juant.ph">hello@juant.ph</a>
        </div>
      </div>
      <div className={styles.footerBottom}>
        <span>© 2026 JuanT / FSudoLab</span>
        <LegalLinks />
      </div>
    </footer>
  )
}
