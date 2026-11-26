import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !key?.startsWith('sb_publishable_')) {
    throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and a Supabase publishable key in .env.local.')
  }

  return createBrowserClient(url, key)
}
