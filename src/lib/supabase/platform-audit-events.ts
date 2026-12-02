import 'server-only'
import { createClient } from './server'

export const platformAuditActions = {
  'platform_admin.granted': 'Platform admin access granted',
  'platform_admin.revoked': 'Platform admin access revoked',
} as const

type AuditAction = keyof typeof platformAuditActions

export type PlatformAuditFilters = {
  action?: AuditAction
  from?: string
  through?: string
  page: number
}

type PlatformAuditEvent = {
  id: string
  occurred_at: string
  actor_user_id: string | null
  action: AuditAction
  target_user_id: string
  outcome: 'succeeded'
  scope: 'platform'
}

type PlatformAuditResult =
  | { status: 'ready'; events: PlatformAuditEvent[]; hasNextPage: boolean }
  | { status: 'not-configured' | 'permission-denied' | 'unavailable' }

const pageSize = 50
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function isAuditAction(value: unknown): value is AuditAction {
  return typeof value === 'string' && Object.hasOwn(platformAuditActions, value)
}

function calendarDate(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value) return value
}

export function getPlatformAuditFilters(search: Record<string, string | string[] | undefined>): PlatformAuditFilters {
  const page = typeof search.page === 'string' && /^[1-9]\d*$/.test(search.page) ? Number(search.page) : 1
  return {
    action: isAuditAction(search.action) ? search.action : undefined,
    from: calendarDate(search.from),
    through: calendarDate(search.through),
    page: Number.isSafeInteger(page * pageSize) ? page : 1,
  }
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value)
}

function isPlatformAuditEvent(row: unknown): row is PlatformAuditEvent {
  if (!row || typeof row !== 'object') return false
  const event = row as Record<string, unknown>
  return isUuid(event.id)
    && typeof event.occurred_at === 'string' && Number.isFinite(Date.parse(event.occurred_at))
    && (event.actor_user_id === null || isUuid(event.actor_user_id))
    && isAuditAction(event.action)
    && isUuid(event.target_user_id)
    && event.outcome === 'succeeded'
    && event.scope === 'platform'
}

export async function readPlatformAuditEvents(filters: PlatformAuditFilters): Promise<PlatformAuditResult> {
  const client = await createClient()
  let query = client.from('platform_audit_events')
    .select('id, occurred_at, actor_user_id, action, target_user_id, outcome, scope')
    .eq('scope', 'platform')
    .eq('outcome', 'succeeded')
    .not('target_user_id', 'is', null)
    .not('occurred_at', 'is', null)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })

  query = filters.action
    ? query.eq('action', filters.action)
    : query.in('action', Object.keys(platformAuditActions))
  if (filters.from) query = query.gte('occurred_at', `${filters.from}T00:00:00.000Z`)
  if (filters.through) {
    const nextDay = new Date(`${filters.through}T00:00:00.000Z`)
    nextDay.setUTCDate(nextDay.getUTCDate() + 1)
    query = query.lt('occurred_at', nextDay.toISOString())
  }

  const offset = (filters.page - 1) * pageSize
  const { data, error } = await query.range(offset, offset + pageSize)
  if (error?.code === '42501') return { status: 'permission-denied' }
  if (error?.code === 'PGRST205' || error?.code === '42P01' || error?.code === '42703') return { status: 'not-configured' }
  if (error || !data) return { status: 'unavailable' }

  return { status: 'ready', events: data.slice(0, pageSize).filter(isPlatformAuditEvent), hasNextPage: data.length > pageSize }
}
