'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'
import { TurnstileWidget } from '@/components/security/turnstile-widget'
import { requestPasswordReset, resetPassword } from '@/features/auth/recovery-actions'

const inputClass = 'border border-[#111111]/20 bg-transparent px-4 py-3 font-normal outline-none focus:border-[#3159ff]'

export function RecoveryForm({ reset = false, code }: { reset?: boolean; code?: string }) {
  const [resetKey, setResetKey] = useState(0)
  const [message, action, pending] = useActionState(async (previous: string, form: FormData) => {
    const result = await (reset ? resetPassword : requestPasswordReset)(previous, form)
    if (!reset) setResetKey((current) => current + 1)
    return result
  }, '')
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    if (reset) setToken(new URLSearchParams(window.location.hash.slice(1)).get('token_hash') ?? '')
  }, [reset])

  if (reset && token === null && !code) return <p className="mt-5 text-sm" role="status">Loading reset form…</p>
  if (reset && !token && !code) {
    return (
      <p className="mt-5 text-sm" role="alert">
        This reset link is invalid or expired.{' '}
        <Link href="/forgot-password" className="font-semibold text-[#3159ff] underline">Request a new link</Link>.
      </p>
    )
  }

  return (
    <form action={action} className="mt-6">
      <fieldset disabled={pending} className="flex flex-col gap-5 disabled:opacity-60">
        {reset ? (
          <>
            <input type="hidden" name="token" value={token ?? ''} />
            <input type="hidden" name="code" value={code ?? ''} />
            <label className="flex flex-col gap-2 text-sm font-semibold">
              New Password
              <input name="password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="password-requirements" className={inputClass} />
            </label>
            <p id="password-requirements" className="-mt-3 text-sm text-[#111111]/70">Use at least 8 characters.</p>
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Confirm Password
              <input name="confirmPassword" type="password" autoComplete="new-password" required className={inputClass} />
            </label>
          </>
        ) : (
          <>
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Work email
              <input name="email" type="email" autoComplete="email" maxLength={254} required className={inputClass} />
            </label>
            <TurnstileWidget resetKey={resetKey} />
          </>
        )}
        <button type="submit" className="bg-[#3159ff] px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-action-hover">
          {reset ? (pending ? 'Resetting password…' : 'Reset password') : (pending ? 'Sending…' : 'Send reset link')}
        </button>
      </fieldset>
      {message && <p className="mt-4 text-sm text-red-700" role="alert">{message}</p>}
      {reset && message && (
        <Link href="/forgot-password" className="mt-3 block text-sm font-semibold text-[#3159ff] underline">Request a new link</Link>
      )}
    </form>
  )
}
