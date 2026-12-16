'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function signIn(_previous: string, data: FormData): Promise<string> {
  const email = data.get('email')
  const password = data.get('password')
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return 'Enter your work email and password.'
  }
  if (email.trim().toLowerCase().endsWith('@juant.demo')) {
    return 'Sign-in failed. Check your work email and password.'
  }

  try {
    const client = await createClient(true)
    const { data: result, error } = await client.auth.signInWithPassword({ email: email.trim(), password })
    if (error || !result.session) {
      if (error && (!error.status || error.status >= 500)) return 'Sign-in is temporarily unavailable.'
      return 'Sign-in failed. Check your work email and password.'
    }
  } catch {
    return 'Sign-in is temporarily unavailable.'
  }

  redirect('/account')
}

export async function signOut() {
  const client = await createClient(true)
  await client.auth.signOut({ scope: 'local' })
  redirect('/signin')
}
