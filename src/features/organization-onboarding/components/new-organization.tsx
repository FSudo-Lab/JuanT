'use client'

import { Upload, UserPlus } from 'lucide-react'
import Link from 'next/link'
import { TurnstileWidget } from '@/components/security/turnstile-widget'
import { LegalLinks } from '@/features/legal/legal-links'
import { startTransition, useActionState, useEffect, useState, type FormEvent } from 'react'
import { checkHrAdminInvitation, registerHrAdmin } from '../actions'
import { invitationErrors, logoTypes, maxLogoBytes, type InvitationStatus, type RegistrationResult } from '../lib/registration'

const panelClass = 'min-w-0 rounded-2xl border border-[#111111]/10 bg-white p-5 shadow-[0_12px_35px_rgba(17,17,17,0.08)] sm:p-8'
const inputClass = 'min-h-12 w-full min-w-0 border border-[#111111]/20 bg-white px-3 py-2 text-sm text-[#111111] outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/15'

export function NewOrganization() {
  const [invitation, setInvitation] = useState<InvitationStatus | null>(null)
  const [token, setToken] = useState('')

  useEffect(() => {
    let latestCheck = 0

    async function checkInvitation() {
      const check = ++latestCheck
      const nextToken = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
      setInvitation(null)
      setToken(nextToken)
      const status = nextToken
        ? await checkHrAdminInvitation(nextToken).catch(() => ({ status: 'unavailable' } as const))
        : { status: 'invalid' } as const
      if (check === latestCheck) setInvitation(status)
    }

    window.addEventListener('hashchange', checkInvitation)
    void checkInvitation()
    return () => {
      ++latestCheck
      window.removeEventListener('hashchange', checkInvitation)
    }
  }, [])

  return (
    <main className="flex min-h-dvh flex-col justify-center gap-4 items-center bg-[#f6f6f3] px-4 py-8 text-[#111111] sm:px-8 sm:py-12">
      {invitation?.status === 'ready'
        ? <RegistrationForm key={token} token={token} email={invitation.email} />
        : (
          <div className={`mx-auto w-full max-w-xl ${panelClass}`}>
            <h1 className="text-2xl font-bold tracking-tight">New account</h1>
            <p className="mt-3 text-sm text-[#111111]/75" role="status">
              {invitation ? invitationErrors[invitation.status] : 'Checking your invitation…'}
            </p>
            {invitation?.status === 'used' && <SignInLink />}
          </div>
        )}
      <LegalLinks />
    </main>
  )
}

function RegistrationForm({ email, token }: { email: string; token: string }) {
  const [resetKey, setResetKey] = useState(0)
  const [result, submitRegistration, pending] = useActionState(async (previous: RegistrationResult | null, form: FormData) => {
    const next = await registerHrAdmin(previous, form)
    if (!next.success) setResetKey((current) => current + 1)
    return next
  }, null)
  const [logoName, setLogoName] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    form.set('token', token)
    startTransition(() => submitRegistration(form))
  }

  if (result?.success) {
    return (
      <section className={`mx-auto w-full max-w-xl ${panelClass}`}>
        <h1 className="text-2xl font-bold tracking-tight">Your HR account is ready</h1>
        <p className="mt-3 text-sm text-[#111111]/75" role="status">
          Your company workspace was created. Sign in with {email} to get started.
        </p>
        <SignInLink />
      </section>
    )
  }

  return (
    <form onSubmit={submit} aria-busy={pending} className="mx-auto grid w-full max-w-7xl gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className={`self-start ${panelClass}`}>
        <input
          id="org-logo"
          name="logo"
          type="file"
          required
          accept={logoTypes.join(',')}
          disabled={pending}
          aria-describedby="org-logo-hint"
          className="peer sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            const valid = !file || (file.size > 0 && file.size <= maxLogoBytes && logoTypes.some((type) => type === file.type))
            event.currentTarget.setCustomValidity(valid ? '' : 'Upload a PNG or JPEG logo up to 512 KB.')
            setLogoName(file?.name ?? '')
          }}
        />
        <label htmlFor="org-logo" className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#111111]/25 bg-[#f6f6f3] p-4 text-center transition-colors hover:border-[#111111]/60 hover:bg-surface-hover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4">
          <span className="mb-1 grid size-12 place-items-center border border-[#111111]/20 bg-white shadow-sm">
            <Upload aria-hidden="true" className="size-5" />
          </span>
          <span className="font-bold">Upload logo *</span>
          <span id="org-logo-hint" className="text-sm text-[#111111]/65">PNG or JPEG, up to 512 KB</span>
          {logoName && <span className="w-full break-all text-sm">{logoName}</span>}
        </label>
      </aside>

      <section className={`${panelClass} lg:p-10`}>
        <header className="border-b border-[#111111]/10 pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.14em]">HR Admin</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] sm:text-4xl">New account</h1>
          <p className="mt-2 break-all text-sm text-[#111111]/70">Invited email {email}</p>
        </header>

        <fieldset disabled={pending} className="mt-6 min-w-0">
          <legend className="font-semibold">Company information</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr]">
            <Field name="companyName" label="Company name" autoComplete="organization" maxLength={150} />
            <Field name="hotline" label="HR hotline number" type="tel" autoComplete="tel" maxLength={30} />
            <div className="sm:col-span-2 xl:col-span-1">
              <Field name="address" label="Company address" autoComplete="street-address" maxLength={300} />
            </div>
          </div>
        </fieldset>

        <fieldset disabled={pending} className="mt-7 min-w-0">
          <legend className="font-semibold">Account password</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field name="password" label="Password" type="password" autoComplete="new-password" minLength={8} maxLength={72} />
            <Field name="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" minLength={8} maxLength={72} />
          </div>
        </fieldset>

        <TurnstileWidget resetKey={resetKey} className="mt-6" />

        {result && <p className="mt-5 text-sm font-medium text-red-700" role="alert">{result.message}</p>}
        <footer className="mt-7 flex flex-col gap-4 border-t border-[#111111]/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#111111]/65">Required fields are marked *</p>
          <button type="submit" disabled={pending} className="inline-flex min-h-12 items-center justify-center gap-2 bg-[#111111] px-6 text-sm font-bold text-white shadow-md enabled:hover:bg-dark-action-hover disabled:opacity-60">
            <UserPlus aria-hidden="true" className="size-4" />
            {pending ? 'Creating account…' : 'Create account'}
          </button>
        </footer>
      </section>
    </form>
  )
}

function Field({
  name, label, type = 'text', autoComplete, minLength, maxLength,
}: {
  name: string
  label: string
  type?: string
  autoComplete: string
  minLength?: number
  maxLength: number
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">
      <span>{label} *</span>
      <input name={name} type={type} autoComplete={autoComplete} minLength={minLength} maxLength={maxLength} required className={inputClass} />
    </label>
  )
}

function SignInLink() {
  return <Link href="/signin" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#111111] px-5 text-sm font-semibold text-white hover:bg-dark-action-hover">Sign in</Link>
}
