'use client'

import { useEffect, useRef } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import { LandingButton } from './landing-primitives'
import styles from './landing-closing.module.css'

const areas = ['People', 'Work', 'Pay']

export function LandingCtaCard() {
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const card = cardRef.current
    const section = document.getElementById('contact')
    if (!card || !section || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return

    card.dataset.animated = 'true'
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        card.dataset.visible = 'true'
        observer.disconnect()
      }
    }, { threshold: 0.2 })
    observer.observe(section)

    return () => observer.disconnect()
  }, [])

  return (
    <div ref={cardRef} className={styles.ctaCard}>
      <span className={styles.ctaFolderTab}>201 / NEXT STEP</span>
      <ul className={styles.ctaChecklist} aria-label="JuanT areas">
        {areas.map((area) => (
          <li key={area}>
            <span className={styles.ctaCheckBox} aria-hidden="true"><Check className={styles.ctaCheck} size={16} strokeWidth={2.5} /></span>
            <span>{area}</span>
          </li>
        ))}
      </ul>
      <div className={styles.ctaActions}>
        <LandingButton href="/demo-booking" variant="secondary" className={styles.ctaButton}>
          Book a demo <ArrowUpRight size={18} aria-hidden="true" />
        </LandingButton>
        <a href="mailto:hello@juant.ph">hello@juant.ph <ArrowUpRight size={17} aria-hidden="true" /></a>
      </div>
    </div>
  )
}
