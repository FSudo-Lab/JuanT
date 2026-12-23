import Link from 'next/link'
import { PageIntro, Panel } from '@/components/dashboard/primitives'
import {
  getNotificationsPage,
  notificationsPageSize,
  sanitizeInternalLink,
} from '@/lib/supabase/notifications'
import { NotificationsList, type NotificationListItem } from './notifications-list'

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

  const items: NotificationListItem[] = result.error
    ? []
    : result.rows.map((notification) => ({
        id: notification.id,
        category: notification.category,
        title: notification.title,
        message: notification.message,
        href: sanitizeInternalLink(notification.link),
        timeLabel: formatTimestamp(notification.created_at),
        isUnread: notification.read_at === null,
      }))

  return (
    <>
      <PageIntro
        eyebrow="Support / Notifications"
        title="Notifications"
        description="Request decisions, document requests, and updates from HR."
      />
      {result.error ? (
        <Panel title="All notifications" description="Unable to load notifications">
          <div role="alert" className="p-5">
            <p className="text-sm">We could not load your notifications. Please try again.</p>
            <Link
              href={`${base}?page=${page}`}
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline"
            >
              Retry loading notifications
            </Link>
          </div>
        </Panel>
      ) : (
        <NotificationsList
          organizationId={organizationId}
          items={items}
          unreadCount={result.unreadCount}
          newestTimestamp={newestTimestamp}
          page={page}
          totalPages={totalPages}
          totalCount={result.totalCount}
          pageSize={notificationsPageSize}
          baseHref={base}
        />
      )}
    </>
  )
}
