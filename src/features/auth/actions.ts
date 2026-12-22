'use server'

import { redirect } from 'next/navigation'
import { getClientIp, normalizeEmailKey } from '@/lib/security/client-ip'
import { checkSignInRateLimit, clearSignInEmailRateLimit, recordFailedSignIn } from '@/lib/security/rate-limit'
import { verifyFormTurnstile } from '@/lib/security/turnstile'
import { createClient } from '@/lib/supabase/server'

export async function signIn(_previous: string, data: FormData): Promise<string> {
  const email = data.get('email')
  const password = data.get('password')
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return 'Enter your work email and password.'
  }

  const normalizedEmail = normalizeEmailKey(email)
  const ip = await getClientIp()

  const rateLimit = await checkSignInRateLimit({ ip, email: normalizedEmail })
  if (!rateLimit.allowed) return rateLimit.message

  const verification = await verifyFormTurnstile(data, ip)
  if (!verification.ok) return verification.message

  if (email.trim().toLowerCase().endsWith('@juant.demo')) {
    const recorded = await recordFailedSignIn({ ip, email: normalizedEmail })
    return recorded.allowed ? 'Sign-in failed. Check your work email and password.' : recorded.message
  }

  try {
    const client = await createClient(true)
    const { data: result, error } = await client.auth.signInWithPassword({ email: email.trim(), password })
    if (error || !result.session) {
      if (error && (!error.status || error.status >= 500)) return 'Sign-in is temporarily unavailable.'
      const recorded = await recordFailedSignIn({ ip, email: normalizedEmail })
      return recorded.allowed ? 'Sign-in failed. Check your work email and password.' : recorded.message
    }
  } catch {
    return 'Sign-in is temporarily unavailable.'
  }

  await clearSignInEmailRateLimit(normalizedEmail)
  redirect('/account')
}

export async function signOut() {
  const client = await createClient(true)
  await client.auth.signOut({ scope: 'local' })
  redirect('/signin')
}
