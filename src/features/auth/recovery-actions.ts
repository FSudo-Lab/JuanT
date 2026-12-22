'use server'

import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getClientIp } from '@/lib/security/client-ip'
import { enforcePublicFormRateLimit } from '@/lib/security/rate-limit'
import { verifyFormTurnstile } from '@/lib/security/turnstile'

const recoveryUnavailable = 'Password recovery is temporarily unavailable. Try again later.'
const invalidLink = 'This reset link is invalid or expired. Request a new link.'

async function createRecoveryClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key?.startsWith('sb_publishable_')) throw new Error('Supabase is not configured.')

  const cookieStore = await cookies()
  const storageKey = 'juant-password-recovery'
  const verifierKey = `${storageKey}-code-verifier`
  const sessionStorage = new Map<string, string>()

  return createClient(url, key, {
    auth: {
      flowType: 'pkce',
      storageKey,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (key) => key === verifierKey ? cookieStore.get(key)?.value ?? null : sessionStorage.get(key) ?? null,
        setItem(key, value) {
          if (key === verifierKey) {
            cookieStore.set(key, value, {
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.JUANT_APP_URL?.startsWith('https://'),
              path: '/',
              maxAge: 3600,
            })
          } else {
            sessionStorage.set(key, value)
          }
        },
        removeItem(key) {
          if (key === verifierKey) cookieStore.delete(key)
          else sessionStorage.delete(key)
        },
      },
    },
  })
}

export async function requestPasswordReset(_previous: string, data: FormData): Promise<string> {
  const input = data.get('email')
  const email = typeof input === 'string' ? input.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid work email address.'
  }

  const ip = await getClientIp()
  const rateLimit = await enforcePublicFormRateLimit('forgot_password', { ip, email })
  if (!rateLimit.allowed) return rateLimit.message

  const verification = await verifyFormTurnstile(data, ip)
  if (!verification.ok) return verification.message

  try {
    const redirectTo = new URL('/reset-password', process.env.JUANT_APP_URL)
    if (redirectTo.protocol !== 'https:' && !(redirectTo.protocol === 'http:' && redirectTo.hostname === 'localhost')) {
      return recoveryUnavailable
    }

    // Supabase checks registration before mailing and returns success for unknown emails.
    const client = await createRecoveryClient()
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo.href,
    })
    if (error && (!error.status || error.status >= 500)) return recoveryUnavailable
  } catch {
    return recoveryUnavailable
  }

  redirect('/forgot-password?requested=1')
}

export async function resetPassword(_previous: string, data: FormData): Promise<string> {
  const token = data.get('token')
  const code = data.get('code')
  const password = data.get('password')
  const tokenHash = typeof token === 'string' && token.length <= 512 ? token : ''
  const recoveryCode = typeof code === 'string' && code.length <= 512 ? code : ''
  if (!tokenHash && !recoveryCode) return invalidLink
  if (typeof password !== 'string' || password.length < 8 || !password.trim()) {
    return 'Enter a password with at least 8 characters.'
  }
  if (Buffer.byteLength(password) > 72) return 'Use a password no longer than 72 bytes.'
  if (password !== data.get('confirmPassword')) return 'The passwords do not match.'

  try {
    const client = await createRecoveryClient()
    const { data: recovery, error: verificationError } = tokenHash
      ? await client.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
      : await client.auth.exchangeCodeForSession(recoveryCode)
    if (verificationError && (!verificationError.status || verificationError.status >= 500)) {
      return recoveryUnavailable
    }
    if (verificationError || !recovery.session) return invalidLink
    if (!tokenHash && (!('redirectType' in recovery) || recovery.redirectType !== 'recovery')) return invalidLink

    const { error } = await client.auth.updateUser({ password })
    // The recovery session is isolated from the browser's normal sign-in session.
    await client.auth.signOut({ scope: 'local' }).catch(() => undefined)
    if (error?.code === 'same_password') return 'Choose a different password and request a new reset link.'
    if (error?.code === 'weak_password') return 'Choose a stronger password and request a new reset link.'
    if (error) return 'Could not update your password. Request a new reset link to try again.'
  } catch {
    return recoveryUnavailable
  }

  redirect('/signin?passwordReset=1')
}
