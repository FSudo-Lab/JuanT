'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition, type MouseEvent } from 'react'
import { Bell, CheckCircle2, FileText, XCircle, type LucideIcon } from 'lucide-react'
import { Panel } from '@/components/dashboard/primitives'
import type { NotificationCategory } from '@/lib/supabase/notifications'
import { markEmployeeNotificationRead, markEmployeeNotificationsRead } from '../notification-actions'

export const NOTIFICATIONS_READ_EVENT = 'juant:notifications-read'

export type NotificationListItem = {
  id: string
  category: NotificationCategory
  title: string
  message: string
  href: string | null
  timeLabel: string
  isUnread: boolean
}

const iconByCategory: Record<NotificationCategory, LucideIcon> = {
  request_approved: CheckCircle2,
  request_declined: XCircle,
  document_requested: FileText,
  general: Bell,
}

export function NotificationsList({
  organizationId,
  items,
  unreadCount,
  newestTimestamp,
  page,
  totalPages,
  totalCount,
  pageSize,
  baseHref,
}: {
  organizationId: string
  items: NotificationListItem[]
  unreadCount: number
  newestTimestamp: string | null
  page: number
  totalPages: number
  totalCount: number
  pageSize: number
  baseHref: string
}) {
  const router = useRouter()
  const [readIds, setReadIds] = useState<string[]>([])
  const [allMarked, setAllMarked] = useState(false)
  const [markingAll, startMarkAll] = useTransition()

  useEffect(() => {
    setReadIds([])
    setAllMarked(false)
  }, [items, unreadCount])

  const readSet = new Set(readIds)
  const remainingUnread = allMarked ? 0 : Math.max(0, unreadCount - readIds.length)

  async function handleNotificationClick(
    event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
    item: NotificationListItem,
    currentlyUnread: boolean,
  ) {
    if (!currentlyUnread) return

    const isModifiedLinkClick =
      Boolean(item.href) && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)

    if (item.href && !isModifiedLinkClick) {
      event.preventDefault()
    }

    setReadIds((previous) => (previous.includes(item.id) ? previous : [...previous, item.id]))
    window.dispatchEvent(
      new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { organizationId, delta: 1 } }),
    )

    try {
      await markEmployeeNotificationRead(organizationId, item.id)
    } catch {
      // Navigation continues even if the read-state update fails; server state stays authoritative on reload.
    }

    if (item.href && !isModifiedLinkClick) {
      router.push(item.href)
    }
  }

  function handleMarkAllRead() {
    if (remainingUnread === 0 || markingAll) return
    setAllMarked(true)
    window.dispatchEvent(
      new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { organizationId, all: true } }),
    )
    startMarkAll(async () => {
      await markEmployeeNotificationsRead(organizationId, newestTimestamp)
    })
  }

  return (
    <Panel
      title="All notifications"
      description={`${remainingUnread} unread`}
      action={
        remainingUnread > 0 ? (
          <button
            type="button"
            disabled={markingAll}
            onClick={handleMarkAllRead}
            className="inline-flex min-h-9 items-center rounded-lg border border-[#111111]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#3159ff] hover:text-[#3159ff] disabled:opacity-50"
          >
            {markingAll ? 'Marking…' : 'Mark all as read'}
          </button>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <p className="p-5 text-sm text-[#111111]/60">
          {page > 1
            ? 'No notifications on this page. Use Previous to return.'
            : 'No notifications yet. Request decisions and updates from HR will appear here.'}
        </p>
      ) : (
        <ul className="divide-y divide-[#111111]/15">
          {items.map((item) => {
            const Icon = iconByCategory[item.category] ?? Bell
            const isUnread = !allMarked && item.isUnread && !readSet.has(item.id)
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
                    {item.title}
                    {isUnread && <span className="sr-only"> (unread)</span>}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#111111]/65 break-words whitespace-pre-wrap">
                    {item.message}
                  </p>
                  {item.timeLabel && (
                    <p className="mt-1.5 font-mono text-[11px] text-[#111111]/50 sm:hidden">
                      {item.timeLabel}
                    </p>
                  )}
                </div>
                {item.timeLabel && (
                  <span className="hidden shrink-0 font-mono text-[11px] text-[#111111]/50 sm:inline">
                    {item.timeLabel}
                  </span>
                )}
              </>
            )

            return (
              <li
                key={item.id}
                className={isUnread ? 'bg-[#3159ff]/[0.05]' : undefined}
              >
                {item.href ? (
                  <Link
                    href={item.href}
                    onClick={(event) => void handleNotificationClick(event, item, isUnread)}
                    className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-[#111111]/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3159ff] sm:px-6"
                  >
                    {content}
                  </Link>
                ) : isUnread ? (
                  <button
                    type="button"
                    onClick={(event) => void handleNotificationClick(event, item, isUnread)}
                    className="flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-[#111111]/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3159ff] sm:px-6"
                  >
                    {content}
                  </button>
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
      {(totalCount > pageSize || page > 1) && (
        <nav
          aria-label="Notifications pages"
          className="flex items-center justify-between gap-3 border-t border-[#111111]/15 p-5 text-sm"
        >
          {page > 1 ? (
            <Link className="inline-flex min-h-11 items-center underline" href={`${baseHref}?page=${page - 1}`}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link className="inline-flex min-h-11 items-center underline" href={`${baseHref}?page=${page + 1}`}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </Panel>
  )
}
