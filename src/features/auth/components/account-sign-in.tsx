'use client'

import { useActionState, useState } from 'react'
import { TurnstileWidget } from '@/components/security/turnstile-widget'
import { signIn } from '@/features/auth/actions'
import { SignInForm } from './sign-in-form'

export function AccountSignIn() {
  const [resetKey, setResetKey] = useState(0)
  const [error, action, pending] = useActionState(async (previous: string, form: FormData) => {
    const result = await signIn(previous, form)
    setResetKey((current) => current + 1)
    return result
  }, '')

  return (
    <>
      <SignInForm
        action={action}
        pending={pending}
        label={pending ? 'Signing in…' : 'Sign in'}
        verification={<TurnstileWidget resetKey={resetKey} />}
      />
      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
    </>
  )
}
