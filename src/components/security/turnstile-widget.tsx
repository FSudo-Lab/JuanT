'use client'

import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string
          theme?: 'light' | 'dark' | 'auto'
          callback?: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
        },
      ) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

const SCRIPT_ID = 'cf-turnstile-script'
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let scriptPromise: Promise<void> | null = null

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Turnstile script failed'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export function TurnstileWidget({
  resetKey = 0,
  onTokenChange,
  className = '',
}: {
  resetKey?: number
  onTokenChange?: (token: string) => void
  className?: string
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? ''
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenChangeRef = useRef(onTokenChange)
  onTokenChangeRef.current = onTokenChange

  const [token, setToken] = useState('')
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!siteKey) return
    let active = true

    loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return
        if (widgetIdRef.current) {
          window.turnstile.remove(widgetIdRef.current)
          widgetIdRef.current = null
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          callback: (nextToken) => {
            if (!active) return
            setToken(nextToken)
            setLoadError(false)
            onTokenChangeRef.current?.(nextToken)
          },
          'expired-callback': () => {
            if (!active) return
            setToken('')
            onTokenChangeRef.current?.('')
          },
          'error-callback': () => {
            if (!active) return
            setToken('')
            setLoadError(true)
            onTokenChangeRef.current?.('')
          },
        })
      })
      .catch(() => {
        if (active) setLoadError(true)
      })

    return () => {
      active = false
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (resetKey === 0) return
    setToken('')
    onTokenChangeRef.current?.('')
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current)
    }
  }, [resetKey])

  return (
    <div className={className}>
      <input type="hidden" name="cf-turnstile-response" value={token} />
      {!siteKey ? (
        <p role="alert" className="text-sm text-[#a12b13]">
          Security verification is not configured. Contact your administrator.
        </p>
      ) : (
        <>
          <div ref={containerRef} className="min-h-[65px]" />
          {loadError && (
            <p role="alert" className="mt-1 text-sm text-[#a12b13]">
              Security verification could not load. Reload the page and try again.
            </p>
          )}
        </>
      )}
    </div>
  )
}
