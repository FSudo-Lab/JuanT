import 'server-only'

import { createHash } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'

export const publicFormRateLimits = {
  sign_in_failed: { ipMax: 15, emailMax: 5, windowSeconds: 15 * 60 },
  forgot_password: { ipMax: 5, emailMax: 3, windowSeconds: 15 * 60 },
  new_org_signup: { ipMax: 5, emailMax: 3, windowSeconds: 15 * 60 },
  employee_signup: { ipMax: 5, emailMax: 3, windowSeconds: 15 * 60 },
  demo_booking: { ipMax: 5, emailMax: 3, windowSeconds: 15 * 60 },
} as const

export type RateLimitScope = keyof typeof publicFormRateLimits

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; message: string }

type BucketRow = { allowed: boolean; retry_after_seconds: number }

// Fallback store used when the optional Postgres rate-limit table has not yet been applied
// or when running in environments without an admin Supabase connection.
const memoryStore = new Map<string, { attempts: number; expiresAt: number }>()

export function __resetMemoryRateLimitsForTests() {
  memoryStore.clear()
}

export function hashRateLimitKey(scope: RateLimitScope, dimension: 'ip' | 'email', value: string) {
  return createHash('sha256')
    .update(`juant:rl:${scope}:${dimension}:${value.trim().toLowerCase()}`)
    .digest('hex')
}

export function formatCooldownMessage(scope: RateLimitScope, retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60))
  const unit = minutes === 1 ? 'minute' : 'minutes'
  if (scope === 'sign_in_failed') {
    return `Too many failed sign-in attempts. Wait ${minutes} ${unit} and try again.`
  }
  return `Too many attempts. Wait ${minutes} ${unit} and try again.`
}

function memoryCheck(keyHash: string, maxAttempts: number, now = Date.now()): BucketRow {
  const entry = memoryStore.get(keyHash)
  if (!entry || entry.expiresAt <= now) {
    if (entry) memoryStore.delete(keyHash)
    return { allowed: true, retry_after_seconds: 0 }
  }
  if (entry.attempts >= maxAttempts) {
    return { allowed: false, retry_after_seconds: Math.max(1, Math.ceil((entry.expiresAt - now) / 1000)) }
  }
  return { allowed: true, retry_after_seconds: 0 }
}

function memoryConsume(keyHash: string, maxAttempts: number, windowSeconds: number, now = Date.now()): BucketRow {
  const entry = memoryStore.get(keyHash)
  if (!entry || entry.expiresAt <= now) {
    memoryStore.set(keyHash, { attempts: 1, expiresAt: now + windowSeconds * 1000 })
    return { allowed: true, retry_after_seconds: 0 }
  }
  if (entry.attempts >= maxAttempts) {
    return { allowed: false, retry_after_seconds: Math.max(1, Math.ceil((entry.expiresAt - now) / 1000)) }
  }
  entry.attempts += 1
  return { allowed: true, retry_after_seconds: 0 }
}

async function checkBucket(keyHash: string, maxAttempts: number): Promise<BucketRow> {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin.rpc('check_public_rate_limit', {
      p_key_hash: keyHash,
      p_max_attempts: maxAttempts,
    }).maybeSingle<BucketRow>()
    if (!error && data && typeof data.allowed === 'boolean') return data
  } catch {
    // Fall back to in-memory limiter if DB RPC is unavailable.
  }
  return memoryCheck(keyHash, maxAttempts)
}

async function consumeBucket(keyHash: string, maxAttempts: number, windowSeconds: number): Promise<BucketRow> {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin.rpc('consume_public_rate_limit', {
      p_key_hash: keyHash,
      p_max_attempts: maxAttempts,
      p_window_seconds: windowSeconds,
    }).maybeSingle<BucketRow>()
    if (!error && data && typeof data.allowed === 'boolean') return data
  } catch {
    // Fall back to in-memory limiter if DB RPC is unavailable.
  }
  return memoryConsume(keyHash, maxAttempts, windowSeconds)
}

async function resetBucket(keyHash: string) {
  memoryStore.delete(keyHash)
  try {
    const admin = createAdminClient()
    await admin.rpc('reset_public_rate_limit', { p_key_hash: keyHash })
  } catch {
    // Ignore when DB RPC is unavailable.
  }
}

function buildChecks(scope: RateLimitScope, { ip, email }: { ip?: string | null; email?: string | null }) {
  const policy = publicFormRateLimits[scope]
  const checks: { keyHash: string; max: number }[] = []
  if (ip && ip !== 'unknown') {
    checks.push({ keyHash: hashRateLimitKey(scope, 'ip', ip), max: policy.ipMax })
  }
  if (email) {
    checks.push({ keyHash: hashRateLimitKey(scope, 'email', email), max: policy.emailMax })
  }
  return { checks, windowSeconds: policy.windowSeconds }
}

export async function enforcePublicFormRateLimit(
  scope: Exclude<RateLimitScope, 'sign_in_failed'>,
  identifiers: { ip?: string | null; email?: string | null },
): Promise<RateLimitResult> {
  const { checks, windowSeconds } = buildChecks(scope, identifiers)
  if (!checks.length) return { allowed: true }

  const results = await Promise.all(
    checks.map(({ keyHash, max }) => consumeBucket(keyHash, max, windowSeconds)),
  )
  const blocked = results.filter(row => !row.allowed)
  if (!blocked.length) return { allowed: true }

  const retryAfterSeconds = Math.max(...blocked.map(row => row.retry_after_seconds || windowSeconds))
  return {
    allowed: false,
    retryAfterSeconds,
    message: formatCooldownMessage(scope, retryAfterSeconds),
  }
}

export async function checkSignInRateLimit(identifiers: { ip?: string | null; email?: string | null }): Promise<RateLimitResult> {
  const { checks, windowSeconds } = buildChecks('sign_in_failed', identifiers)
  if (!checks.length) return { allowed: true }

  const results = await Promise.all(checks.map(({ keyHash, max }) => checkBucket(keyHash, max)))
  const blocked = results.filter(row => !row.allowed)
  if (!blocked.length) return { allowed: true }

  const retryAfterSeconds = Math.max(...blocked.map(row => row.retry_after_seconds || windowSeconds))
  return {
    allowed: false,
    retryAfterSeconds,
    message: formatCooldownMessage('sign_in_failed', retryAfterSeconds),
  }
}

export async function recordFailedSignIn(identifiers: { ip?: string | null; email?: string | null }): Promise<RateLimitResult> {
  const { checks, windowSeconds } = buildChecks('sign_in_failed', identifiers)
  if (!checks.length) return { allowed: true }

  // Record this failed attempt; if the user has now reached or exceeded the limit, block further attempts.
  const results = await Promise.all(
    checks.map(({ keyHash, max }) => consumeBucket(keyHash, max, windowSeconds)),
  )
  const blocked = results.filter(row => !row.allowed)
  if (!blocked.length) return { allowed: true }

  const retryAfterSeconds = Math.max(...blocked.map(row => row.retry_after_seconds || windowSeconds))
  return {
    allowed: false,
    retryAfterSeconds,
    message: formatCooldownMessage('sign_in_failed', retryAfterSeconds),
  }
}

export async function clearSignInEmailRateLimit(email: string | null) {
  if (!email) return
  await resetBucket(hashRateLimitKey('sign_in_failed', 'email', email))
}
