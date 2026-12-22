'use client'

import { useEffect } from 'react'

export function LandingMotion() {
  useEffect(() => {
    const page = document.getElementById('landing-page')
    if (!page || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!('IntersectionObserver' in window)) return

    const sections = page.querySelectorAll<HTMLElement>(':scope > section:not(#top), :scope > footer')
    const observer = new IntersectionObserver((entries, currentObserver) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        ;(entry.target as HTMLElement).dataset.juantReveal = 'shown'
        currentObserver.unobserve(entry.target)
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' })

    sections.forEach((section, index) => {
      section.style.setProperty('--juant-reveal-delay', (index % 3) * 60 + 'ms')
      section.dataset.juantReveal = 'waiting'
      observer.observe(section)
    })

    return () => observer.disconnect()
  }, [])

  return null
}
