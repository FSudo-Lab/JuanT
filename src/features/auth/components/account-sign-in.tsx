'use client'

import { useActionState } from 'react'
import { signIn } from '@/features/auth/actions'
import { SignInForm } from './sign-in-form'

export function AccountSignIn() {
  const [error, action, pending] = useActionState(signIn, '')
  return (
    <>
      <SignInForm action={action} pending={pending} label={pending ? 'Signing in…' : 'Sign in'} />
      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
    </>
  )
}
