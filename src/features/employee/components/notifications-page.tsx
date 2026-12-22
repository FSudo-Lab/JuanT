import Link from 'next/link'
import { Bell, CheckCircle2, FileText, XCircle, type LucideIcon } from 'lucide-react'
import { PageIntro, Panel } from '@/components/dashboard/primitives'
import {
  getNotificationsPage,
  notificationsPageSize,
  sanitizeInternalLink,
  type NotificationCategory,
} from '@/lib/supabase/notifications'
import { NotificationsReadSync } from './notifications-read-sync'

const iconByCategory: Record<NotificationCategory, LucideIcon> = {
  request_approved: CheckCircle2,
  request_declined: XCircle,
  document_requested: FileText,
  general: Bell,
}

const manilaDateTime = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Manila',
})

function formatTimestamp(iso: string) {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  return manilaDateTime.format(parsed)
}

export async function NotificationsPage({
  organizationId,
  userId,
  page,
}: {
  organizationId: string
  userId: string
  page: number
}) {
  const result = await getNotificationsPage(organizationId, userId, page)
  const base = `/account/workspaces/${organizationId}/employee/notifications`
  const totalPages = result.error ? 1 : Math.max(1, Math.ceil(result.totalCount / notificationsPageSize))
  const newestTimestamp = !result.error && result.rows.length > 0 ? result.rows[0].created_at : null

  return (
    <>
      <PageIntro
        eyebrow="Support / Notifications"
        title="Notifications"
        description="Request decisions, document requests, and updates from HR."
      />
      {!result.error && result.unreadCount > 0 && (
        <NotificationsReadSync organizationId={organizationId} before={newestTimestamp} />
      )}
      <Panel
        title="All notifications"
        description={result.error ? 'Unable to load notifications' : `${result.unreadCount} unread`}
      >
        {result.error ? (
          <div role="alert" className="p-5">
            <p className="text-sm">We could not load your notifications. Please try again.</p>
            <Link
              href={`${base}?page=${page}`}
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline"
            >
              Retry loading notifications
            </Link>
          </div>
        ) : (
          <>
            {result.rows.length === 0 ? (
              <p className="p-5 text-sm text-[#111111]/60">
                {page > 1
                  ? 'No notifications on this page. Use Previous to return.'
                  : 'No notifications yet. Request decisions and updates from HR will appear here.'}
              </p>
            ) : (
              <ul className="divide-y divide-[#111111]/15">
                {result.rows.map((notification) => {
                  const Icon = iconByCategory[notification.category] ?? Bell
                  const isUnread = notification.read_at === null
                  const href = sanitizeInternalLink(notification.link)
                  const timeLabel = formatTimestamp(notification.created_at)
                  const content = (
                    <>
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                          isUnread
                            ? 'bg-[#3159ff] text-white'
                            : 'border border-[#111111]/15 text-[#111111]/60'
                        }`}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">
                          {notification.title}
                          {isUnread && <span className="sr-only"> (unread)</span>}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-[#111111]/65 break-words whitespace-pre-wrap">
                          {notification.message}
                        </p>
                        {timeLabel && (
                          <p className="mt-1.5 font-mono text-[11px] text-[#111111]/50 sm:hidden">
                            {timeLabel}
                          </p>
                        )}
                      </div>
                      {timeLabel && (
                        <span className="hidden shrink-0 font-mono text-[11px] text-[#111111]/50 sm:inline">
                          {timeLabel}
                        </span>
                      )}
                    </>
                  )

                  return (
                    <li
                      key={notification.id}
                      className={isUnread ? 'bg-[#3159ff]/[0.05]' : undefined}
                    >
                      {href ? (
                        <Link
                          href={href}
                          className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-[#111111]/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3159ff] sm:px-6"
                        >
                          {content}
                        </Link>
                      ) : (
                        <div className="flex items-start gap-4 px-5 py-4 sm:px-6">
                          {content}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {(result.totalCount > notificationsPageSize || page > 1) && (
              <nav
                aria-label="Notifications pages"
                className="flex items-center justify-between gap-3 border-t border-[#111111]/15 p-5 text-sm"
              >
                {page > 1 ? (
                  <Link className="inline-flex min-h-11 items-center underline" href={`${base}?page=${page - 1}`}>
                    Previous
                  </Link>
                ) : (
                  <span />
                )}
                <span>
                  Page {page} of {totalPages}
                </span>
                {page < totalPages ? (
                  <Link className="inline-flex min-h-11 items-center underline" href={`${base}?page=${page + 1}`}>
                    Next
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </Panel>
    </>
  )
}
