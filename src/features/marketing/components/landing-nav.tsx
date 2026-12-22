'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { LandingButton } from './landing-primitives'
import styles from './landing-design.module.css'

const sectionLinks = [
  { href: '#platform', label: 'Platform' },
  { href: '#why-juant', label: 'Why JuanT' },
  { href: '#contact', label: 'Contact' },
]

export function LandingNav({ onBookingPage = false }: { onBookingPage?: boolean }) {
  const homePath = onBookingPage ? '/' : ''
  const links = sectionLinks.map((link) => ({ ...link, href: homePath + link.href }))
  const [expanded, setExpanded] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (onBookingPage) return
    let anchorY = window.scrollY
    const updateScroll = () => {
      const y = window.scrollY
      setScrolled(y > 16)
      const keyboardFocus = !!navRef.current?.querySelector(':focus-visible')
      if (y < 112 || expanded || keyboardFocus) {
        setHidden(false)
        anchorY = y
      } else if (Math.abs(y - anchorY) >= 8) {
        setHidden(y > anchorY)
        anchorY = y
      }
    }
    updateScroll()
    window.addEventListener('scroll', updateScroll, { passive: true })
    return () => window.removeEventListener('scroll', updateScroll)
  }, [onBookingPage, expanded])

  function closeMenu() {
    setExpanded(false)
  }

  return (
    <nav
      ref={navRef}
      aria-label="Main navigation"
      className={[styles.system, styles.nav, !onBookingPage && styles.landingNav, scrolled && styles.navSolid, hidden && styles.navHidden].filter(Boolean).join(' ')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded) {
          event.preventDefault()
          closeMenu()
          menuButton.current?.focus()
        }
      }}
    >
      <div className={styles.navInner}>
        <a href={homePath + '#top'} className={styles.brand} aria-label="JuanT home" onClick={closeMenu}>
          <Image src="/JuanT%20Logo.jpeg" alt="" width={36} height={36} className={styles.brandImage} />
          <span>JUANT<span className={styles.brandMark}>.</span></span>
        </a>

        <div className={styles.desktopLinks}>
          {links.map(({ href, label }) => (
            <a key={href} href={href} className={styles.textLink}>{label}</a>
          ))}
        </div>

        <div className={styles.desktopActions}>
          <a href="/signin" aria-label="Sign in to JuanT" className={styles.textLink}>Sign in</a>
          <LandingButton href="/demo-booking" aria-current={onBookingPage ? 'page' : undefined}>
            Book a demo <ArrowUpRight size={17} aria-hidden="true" />
          </LandingButton>
        </div>

        <button
          ref={menuButton}
          type="button"
          className={styles.menuToggle}
          aria-label={expanded ? 'Close menu' : 'Open menu'}
          aria-expanded={expanded}
          aria-controls="landing-mobile-navigation"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      <div id="landing-mobile-navigation" hidden={!expanded} className={styles.mobileMenu}>
        {[...links, { href: '/signin', label: 'Sign in' }].map(({ href, label }) => (
          <a key={href} href={href} className={styles.mobileLink} onClick={closeMenu}>{label}</a>
        ))}
        <div className={styles.mobileAction}>
          <LandingButton href="/demo-booking" aria-current={onBookingPage ? 'page' : undefined} onClick={closeMenu}>
            Book a demo <ArrowUpRight size={17} aria-hidden="true" />
          </LandingButton>
        </div>
      </div>
    </nav>
  )
}
