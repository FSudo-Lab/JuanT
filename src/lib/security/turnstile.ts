import 'server-only'

export const TURNSTILE_FIELD_NAME = 'cf-turnstile-response'
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export type TurnstileResult =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'invalid' | 'unconfigured' | 'unavailable'; message: string }

export async function verifyTurnstileToken(
  token: unknown,
  remoteIp?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()
  if (!secret) {
    return {
      ok: false,
      reason: 'unconfigured',
      message: 'Security verification is temporarily unavailable. Try again later.',
    }
  }

  if (typeof token !== 'string' || !token.trim() || token.length > 2048) {
    return {
      ok: false,
      reason: 'missing',
      message: 'Complete the security check before submitting.',
    }
  }

  const body = new URLSearchParams({
    secret,
    response: token.trim(),
  })
  if (remoteIp && remoteIp !== 'unknown') {
    body.set('remoteip', remoteIp)
  }

  try {
    const response = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'Security verification could not be completed. Please try again.',
      }
    }

    const payload = (await response.json()) as { success?: boolean }
    if (payload.success === true) return { ok: true }

    return {
      ok: false,
      reason: 'invalid',
      message: 'Security verification failed or expired. Complete the check and try again.',
    }
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      message: 'Security verification could not be completed. Please try again.',
    }
  }
}

export function verifyFormTurnstile(form: FormData, remoteIp?: string) {
  return verifyTurnstileToken(form.get(TURNSTILE_FIELD_NAME), remoteIp)
}
