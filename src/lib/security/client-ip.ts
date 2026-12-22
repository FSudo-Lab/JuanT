import 'server-only'

import { headers } from 'next/headers'

function firstHeaderIp(value: string | null) {
  if (!value) return null
  const candidate = value.split(',')[0]?.trim() ?? ''
  if (!candidate || candidate.length > 64) return null
  // Allow IPv4, IPv6, and optional bracketed/port-stripped values.
  const cleaned = candidate.replace(/^\[|\]$/g, '')
  return /^[0-9a-fA-F:.]+$/.test(cleaned) ? cleaned.toLowerCase() : null
}

export async function getClientIp() {
  try {
    const headerList = await headers()
    return (
      firstHeaderIp(headerList.get('cf-connecting-ip')) ??
      firstHeaderIp(headerList.get('x-vercel-forwarded-for')) ??
      firstHeaderIp(headerList.get('x-forwarded-for')) ??
      firstHeaderIp(headerList.get('x-real-ip')) ??
      'unknown'
    )
  } catch {
    return 'unknown'
  }
}

export function normalizeEmailKey(value: unknown) {
  if (typeof value !== 'string') return null
  const normalized = value.trim().toLowerCase()
  return normalized.length > 0 && normalized.length <= 254 ? normalized : null
}
