'use client'

import Link from 'next/link'
import { TurnstileWidget } from '@/components/security/turnstile-widget'
import { LegalLinks } from '@/features/legal/legal-links'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState } from 'react'
import { activateEmployee, checkEmployeeInvitation } from './actions'

type Invitation = Awaited<ReturnType<typeof checkEmployeeInvitation>>
const messages = {
  invalid: 'This invitation link is missing or invalid. Open the link in your invitation email.',
  expired: 'This invitation expired. Ask HR for a new link.',
  used: 'This invitation has already been used.',
  unavailable: 'Invitations are temporarily unavailable. Try opening this link again.',
}
const input = 'min-h-12 w-full rounded-lg border border-[#111111]/20 px-3 text-sm'

export function EmployeeSignup() {
  const [invitation, setInvitation] = useState<{ token: string; result: Invitation }>()
  useEffect(() => {
    let current = 0
    async function check() {
      const request = ++current
      const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
      setInvitation(undefined)
      const result = await checkEmployeeInvitation(token).catch(() => ({ status: 'unavailable' } as const))
      if (request === current) setInvitation({ token, result })
    }
    window.addEventListener('hashchange', check)
    void check()
    return () => {
      ++current
      window.removeEventListener('hashchange', check)
    }
  }, [])

  return (
    <main className="flex min-h-dvh items-center bg-[#f6f6f3] px-4 py-8 text-[#111111] sm:p-8">
      <section className="mx-auto w-full min-w-0 max-w-lg rounded-2xl border border-[#111111]/10 bg-white p-5 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold">Activate employee access</h1>
        {invitation?.result.status === 'ready'
          ? <ActivationForm key={invitation.token} token={invitation.token} invitation={invitation.result} />
          : <>
              <p role="status" className="mt-3 text-sm">{invitation ? messages[invitation.result.status] : 'Checking your invitation…'}</p>
              {invitation?.result.status === 'used' && <Link href="/signin" className="mt-4 inline-block underline">Sign in</Link>}
            </>}
        <div className="mt-4 border-t border-[#111111]/10 pt-2"><LegalLinks /></div>
      </section>
    </main>
  )
}

function ActivationForm({ token, invitation }: { token: string; invitation: Extract<Invitation, { status: 'ready' }> }) {
  const [resetKey, setResetKey] = useState(0)
  const [result, action, pending] = useActionState(async (previous: Awaited<ReturnType<typeof activateEmployee>> | null, form: FormData) => {
    const next = await activateEmployee(previous, form)
    if (!next.success) setResetKey((current) => current + 1)
    return next
  }, null)
  const router = useRouter()
  const destination = invitation.existing_account ? '/account' : '/signin'
  useEffect(() => {
    if (result?.success) {
      const timer = window.setTimeout(() => router.replace(destination), 3000)
      return () => window.clearTimeout(timer)
    }
  }, [result, router, destination])

  if (result?.success) {
    return (
      <div className="mt-4 grid gap-3">
        <p role="status">{result.message}</p>
        <Link href={destination} className="underline">{invitation.existing_account ? 'Go to your account' : 'Continue to Sign In'}</Link>
      </div>
    )
  }

  return (
    <form action={action} className="mt-5 grid gap-4">
      <input type="hidden" name="token" value={token} />
      <dl className="grid gap-3 rounded-xl bg-[#f6f6f3] p-4 text-sm">
        {[['Employee', invitation.employee_name], ['Work email', invitation.email], ['Company', invitation.company]].map(([label, value]) => (
          <div key={label}>
            <dt className="font-semibold">{label}</dt>
            <dd className="[overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      {invitation.existing_account && <p className="text-sm">Sign in with your existing account to activate employee access.</p>}
      <label className="grid gap-1 text-sm font-medium">Password
        <input className={input} type="password" name="password" required
          autoComplete={invitation.existing_account ? 'current-password' : 'new-password'}
          minLength={invitation.existing_account ? undefined : 8} />
      </label>
      {!invitation.existing_account && (
        <label className="grid gap-1 text-sm font-medium">Confirm password
          <input className={input} type="password" name="confirmPassword" minLength={8} autoComplete="new-password" required />
          <span className="font-normal">Use at least 8 characters and no more than 72 bytes.</span>
        </label>
      )}
      <TurnstileWidget resetKey={resetKey} />
      {result && <p role="alert" className="text-sm text-red-700">{result.message}</p>}
      <button disabled={pending} className="min-h-12 rounded-lg bg-[#111111] px-4 font-semibold text-white disabled:opacity-60">
        {pending ? 'Activating…' : invitation.existing_account ? 'Sign in and activate' : 'Activate account'}
      </button>
    </form>
  )
}
