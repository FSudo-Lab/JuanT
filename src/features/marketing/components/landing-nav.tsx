'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'

const sectionLinks = [
  { href: '#platform', label: 'Platform' },
  { href: '#why-juant', label: 'Why JuanT' },
  { href: '#contact', label: 'Contact' },
]

export function LandingNav({ onBookingPage = false }: { onBookingPage?: boolean }) {
  const homePath = onBookingPage ? '/' : ''
  const links = sectionLinks.map((link) => ({ ...link, href: homePath + link.href }))
  const [expanded, setExpanded] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  return (
    <nav
      aria-label="Main navigation"
      className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between border-x border-[#111111]/10 px-5 py-5 sm:px-8 lg:px-10"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded && menuButton.current?.getClientRects().length) {
          event.preventDefault()
          setExpanded(false)
          menuButton.current.focus()
        }
      }}
    >
      <a href={homePath + '#top'} className="flex items-center gap-3 font-mono text-sm font-bold tracking-[-0.04em]" aria-label="JuanT home">
        <Image src="/JuanT%20Logo.jpeg" alt="" width={32} height={32} className="size-8 rounded-lg" />
        <span>JUANT<span className="text-[#3159ff]">.</span></span>
      </a>
      <div className="hidden items-center gap-8 text-sm font-medium md:flex">
        {links.map(({ href, label }) => (
          <a key={href} href={href} className="transition-opacity hover:opacity-60">{label}</a>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <a href="/signin" aria-label="Sign in to JuanT" className="relative z-10 hidden cursor-pointer text-sm font-semibold underline-offset-4 transition-opacity hover:opacity-60 hover:underline md:block">Sign in</a>
        <Link href="/demo-booking" aria-current={onBookingPage ? "page" : undefined} onClick={() => setExpanded(false)} className="inline-flex items-center gap-2 rounded-lg bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-action-hover">Book a demo <ArrowUpRight aria-hidden="true" /></Link>
        <button
          ref={menuButton}
          type="button"
          className="grid size-10 place-items-center border border-[#111111]/15 md:hidden"
          aria-label={expanded ? 'Close menu' : 'Open menu'}
          aria-expanded={expanded}
          aria-controls="landing-mobile-navigation"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      <div id="landing-mobile-navigation" hidden={!expanded} className="w-full md:hidden">
        <ul className="mt-4 divide-y divide-[#111111]/10 border-y border-[#111111]/10 text-sm font-semibold">
          {[...links, { href: '/signin', label: 'Sign in' }].map(({ href, label }) => (
            <li key={href}>
              <a href={href} onClick={() => setExpanded(false)} className="block rounded-lg px-2 py-3 hover:bg-surface-hover">{label}</a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
