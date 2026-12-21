import 'server-only'

import { randomUUID } from 'node:crypto'

// All system-generated email (invitations, demo results) goes through one transactional
// email provider: Brevo or Resend. Supabase Auth email (password recovery) uses the
// same provider through Supabase's custom SMTP setting.

export type EmailMessage = {
  to: string
  subject: string
  text: string
  /** Branded HTML version. The text version is always sent too. */
  html?: string
  /** Reuse the same key when retrying one logical email. Resend uses it to prevent duplicates. */
  idempotencyKey?: string
}

export type EmailFailure = 'unconfigured' | 'invalid_recipient' | 'blocked_recipient' | 'rejected' | 'failed'
export type EmailDelivery = { status: 'sent'; id: string } | { status: EmailFailure }

type Provider = 'brevo' | 'resend'
type Config = { provider: Provider; apiKey: string; name: string; address: string; allowed: Set<string> | null }
type Attempt = { response: Response; payload: Record<string, unknown> | null }

const mailbox = /^[a-z0-9.!#$%&'*+/=?^_{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const senderPattern = /^(?:([^<>\r\n"]{1,64}) <([^<>\s]+)>|([^<>\s]+))$/

export function isEmailAddress(value: string) {
  return value.length <= 254 && mailbox.test(value)
}

function readProvider(): Provider | null {
  const chosen = process.env.EMAIL_PROVIDER?.trim().toLowerCase()
  if (chosen === 'brevo' || chosen === 'resend') return chosen
  if (chosen) return null
  if (process.env.BREVO_API_KEY?.trim()) return 'brevo'
  if (process.env.RESEND_API_KEY?.trim()) return 'resend'
  return null
}

function readConfig(): Config | null {
  const provider = readProvider()
  if (!provider) return null
  const apiKey = (provider === 'brevo' ? process.env.BREVO_API_KEY : process.env.RESEND_API_KEY)?.trim()
  if (!apiKey?.startsWith(provider === 'brevo' ? 'xkeysib-' : 're_')) return null

  const match = senderPattern.exec(process.env.EMAIL_FROM?.trim() ?? '')
  const address = match?.[2] ?? match?.[3]
  if (!address || !isEmailAddress(address)) return null

  // Optional safety net for development and staging: only these recipients receive mail.
  const allowed = process.env.EMAIL_ALLOWED_RECIPIENTS?.split(',').map((entry) => entry.trim().toLowerCase()).filter(Boolean)
  return { provider, apiKey, name: match?.[1]?.trim() || 'JuanT', address, allowed: allowed?.length ? new Set(allowed) : null }
}

export function isEmailConfigured() {
  return readConfig() !== null
}

async function request(config: Config, message: EmailMessage, to: string, idempotencyKey: string): Promise<Attempt> {
  const init = config.provider === 'brevo'
    ? {
        url: 'https://api.brevo.com/v3/smtp/email',
        headers: { 'api-key': config.apiKey, Accept: 'application/json' } as Record<string, string>,
        body: { sender: { name: config.name, email: config.address }, to: [{ email: to }], subject: message.subject, textContent: message.text, ...(message.html ? { htmlContent: message.html } : {}) },
      }
    : {
        url: 'https://api.resend.com/emails',
        headers: { Authorization: 'Bearer ' + config.apiKey, 'Idempotency-Key': idempotencyKey } as Record<string, string>,
        body: { from: config.name + ' <' + config.address + '>', to: [to], subject: message.subject, text: message.text, ...(message.html ? { html: message.html } : {}) },
      }

  const response = await fetch(init.url, {
    method: 'POST',
    headers: { ...init.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(init.body),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  })
  const payload = await response.json().catch(() => null) as Record<string, unknown> | null
  return { response, payload }
}

function sentId(provider: Provider, { response, payload }: Attempt) {
  const id = provider === 'brevo' ? payload?.messageId : payload?.id
  return response.ok && typeof id === 'string' ? id : null
}

function logFailure(provider: Provider, status: number | null, payload: Record<string, unknown> | null) {
  // Keep recipients and message content out of server logs.
  const name = payload?.code ?? payload?.name
  console.error('[email] ' + provider + ' did not send the email', {
    status,
    name: typeof name === 'string' ? name : undefined,
    message: typeof payload?.message === 'string' ? payload.message.slice(0, 300) : undefined,
  })
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function sendEmail(message: EmailMessage): Promise<EmailDelivery> {
  const config = readConfig()
  if (!config) return { status: 'unconfigured' }

  const to = message.to.trim()
  if (!isEmailAddress(to)) return { status: 'invalid_recipient' }
  if (config.allowed && !config.allowed.has(to.toLowerCase())) return { status: 'blocked_recipient' }

  const idempotencyKey = message.idempotencyKey ?? randomUUID()
  // Resend deduplicates by idempotency key, so any temporary failure can be retried once.
  // Brevo has no idempotency key, so it is retried only when it refused the request (429).
  const canRetry = (status: number | null) =>
    status === 429 || (config.provider === 'resend' && (status === null || status >= 500))

  for (let attempt = 1; ; attempt += 1) {
    let result: Attempt
    try {
      result = await request(config, message, to, idempotencyKey)
    } catch (error) {
      if (attempt === 1 && canRetry(null)) {
        await wait(1_000)
        continue
      }
      logFailure(config.provider, null, { name: error instanceof Error ? error.name : 'Error' })
      return { status: 'failed' }
    }

    const id = sentId(config.provider, result)
    if (id) return { status: 'sent', id }

    const status = result.response.status
    if (attempt === 1 && canRetry(status)) {
      const seconds = Number(result.response.headers.get('retry-after'))
      await wait(Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 5) * 1_000 : 1_000)
      continue
    }

    logFailure(config.provider, status, result.payload)
    // Recipients are validated above, so 4xx responses point at setup: a bad or IP-restricted
    // API key, an unverified sender, no sending credits, or a sender the provider rejects.
    return { status: status >= 400 && status < 500 && status !== 429 ? 'rejected' : 'failed' }
  }
}

/** Short, user-facing explanation for a delivery that did not succeed. */
export function describeEmailFailure(status: EmailFailure) {
  switch (status) {
    case 'unconfigured':
      return 'Email is not set up. Ask your administrator to configure the email provider settings.'
    case 'invalid_recipient':
      return 'The recipient email address is not valid.'
    case 'blocked_recipient':
      return 'This environment only sends email to authorized test recipients.'
    case 'rejected':
      return 'The email provider rejected the send. Check the API key and that the sender is verified with the provider.'
    default:
      return 'Email delivery could not be confirmed. Try again in a few minutes.'
  }
}
