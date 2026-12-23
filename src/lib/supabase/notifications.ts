import 'server-only'

import { sendEmail, type EmailDelivery } from '@/lib/email/send'
import { notificationEmail } from '@/lib/email/templates'
import { createClient } from './server'

export type NotificationCategory = 'request_approved' | 'request_declined' | 'document_requested' | 'general'

export type WorkspaceNotification = {
  id: string
  category: NotificationCategory
  title: string
  message: string
  link: string | null
  read_at: string | null
  created_at: string
}

export type SendNotificationInput = {
  organizationId: string
  userId: string
  title: string
  message: string
  link?: string | null
  category?: NotificationCategory
  client?: Awaited<ReturnType<typeof createClient>>
}

export type SendNotificationResult =
  | { saved: false; emailStatus: null }
  | { saved: true; notificationId: string; emailStatus: EmailDelivery['status'] | 'no_recipient' }

export const notificationsPageSize = 20

export function sanitizeInternalLink(link?: string | null): string | null {
  if (typeof link !== 'string') return null
  const trimmed = link.trim()
  if (!trimmed || trimmed.length > 500 || !trimmed.startsWith('/') || trimmed.startsWith('//')) return null
  return trimmed
}

export function buildNotificationEmailLink(link?: string | null, appUrl = process.env.JUANT_APP_URL): string | null {
  const safePath = sanitizeInternalLink(link)
  if (!safePath || !appUrl || !URL.canParse(safePath, appUrl)) return null
  const url = new URL(safePath, appUrl)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) return null
  return url.href
}

/**
 * Shared helper for saving an in-app workspace notification and sending a matching email via J-40.
 * If email delivery fails, is unconfigured, or is blocked, the in-app notification remains saved.
 */
export async function sendNotification(input: SendNotificationInput): Promise<SendNotificationResult> {
  const title = input.title.trim()
  const message = input.message.trim()
  const link = sanitizeInternalLink(input.link)
  const category: NotificationCategory = input.category ?? 'general'
  if (!title || !message) return { saved: false, emailStatus: null }

  let notificationId: string | null = null
  let recipientEmail: string | null = null

  try {
    const supabase = input.client ?? await createClient()
    const { data, error } = await supabase.rpc('create_notification', {
      p_organization_id: input.organizationId,
      p_user_id: input.userId,
      p_title: title,
      p_message: message,
      p_link: link,
      p_category: category,
    })
    if (error) {
      console.error('[notifications] failed to save notification', { code: error.code })
      return { saved: false, emailStatus: null }
    }
    const row = (Array.isArray(data) ? data[0] : data) as { notification_id?: string; recipient_email?: string | null } | null
    if (!row?.notification_id) return { saved: false, emailStatus: null }
    notificationId = row.notification_id
    recipientEmail = typeof row.recipient_email === 'string' && row.recipient_email.trim() ? row.recipient_email.trim() : null
  } catch (error) {
    console.error('[notifications] unexpected error saving notification', {
      name: error instanceof Error ? error.name : 'Error',
    })
    return { saved: false, emailStatus: null }
  }

  if (!recipientEmail) {
    return { saved: true, notificationId, emailStatus: 'no_recipient' }
  }

  try {
    const emailLink = buildNotificationEmailLink(link)
    const delivery = await sendEmail({
      to: recipientEmail,
      ...notificationEmail({ title, message, link: emailLink }),
      idempotencyKey: notificationId,
    })
    return { saved: true, notificationId, emailStatus: delivery.status }
  } catch (error) {
    console.error('[notifications] unexpected error sending notification email', {
      name: error instanceof Error ? error.name : 'Error',
    })
    return { saved: true, notificationId, emailStatus: 'failed' }
  }
}

export async function getUnreadNotificationCount(organizationId: string, userId: string): Promise<number | null> {
  try {
    const supabase = await createClient()
    const { count, error } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', organizationId)
      .eq('user_id', userId)
      .is('read_at', null)
    if (error || typeof count !== 'number') return null
    return count
  } catch {
    return null
  }
}

export async function getNotificationsPage(organizationId: string, userId: string, page: number) {
  const safePage = Math.max(1, Math.floor(page))
  const from = (safePage - 1) * notificationsPageSize
  const to = safePage * notificationsPageSize - 1

  try {
    const supabase = await createClient()
    const [totalResult, unreadResult, rowsResult] = await Promise.all([
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', organizationId)
        .eq('user_id', userId),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', organizationId)
        .eq('user_id', userId)
        .is('read_at', null),
      supabase
        .from('notifications')
        .select('id,category,title,message,link,read_at,created_at')
        .eq('organization_id', organizationId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
    ])

    if (totalResult.error || unreadResult.error || rowsResult.error) {
      return { error: true as const }
    }

    return {
      error: false as const,
      rows: (rowsResult.data ?? []) as WorkspaceNotification[],
      totalCount: totalResult.count ?? 0,
      unreadCount: unreadResult.count ?? 0,
    }
  } catch {
    return { error: true as const }
  }
}

export async function markNotificationsRead(organizationId: string, before?: string | null): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.rpc('mark_notifications_read', {
      p_organization_id: organizationId,
      p_before: before ?? null,
    })
    return !error
  } catch {
    return false
  }
}

export async function markNotificationRead(organizationId: string, notificationId: string): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.rpc('mark_notification_read', {
      p_organization_id: organizationId,
      p_notification_id: notificationId,
    })
    return !error
  } catch {
    return false
  }
}
