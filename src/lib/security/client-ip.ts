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

function isLocalHost(host: string | null) {
  if (!host) return false
  const normalized = host.trim().toLowerCase()
  return (
    normalized === 'localhost' ||
    normalized.startsWith('localhost:') ||
    normalized === '127.0.0.1' ||
    normalized.startsWith('127.0.0.1:') ||
    normalized === '[::1]' ||
    normalized.startsWith('[::1]:')
  )
}

export function resolveClientIpFromHeaders(headerList: { get: (name: string) => string | null }) {
  const fromProxy =
    firstHeaderIp(headerList.get('cf-connecting-ip')) ??
    firstHeaderIp(headerList.get('x-vercel-forwarded-for')) ??
    firstHeaderIp(headerList.get('x-forwarded-for')) ??
    firstHeaderIp(headerList.get('x-real-ip'))

  if (fromProxy) return fromProxy
  return isLocalHost(headerList.get('host')) ? '127.0.0.1' : 'unknown'
}

export async function getClientIp() {
  try {
    return resolveClientIpFromHeaders(await headers())
  } catch {
    return 'unknown'
  }
}

export function normalizeEmailKey(value: unknown) {
  if (typeof value !== 'string') return null
  const normalized = value.trim().toLowerCase()
  return normalized.length > 0 && normalized.length <= 254 ? normalized : null
}
