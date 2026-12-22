'use client'

import { useEffect, useRef } from 'react'
import { markEmployeeNotificationsRead } from '../notification-actions'

export const NOTIFICATIONS_READ_EVENT = 'juant:notifications-read'

export function NotificationsReadSync({
  organizationId,
  before,
}: {
  organizationId: string
  before: string | null
}) {
  const markedRef = useRef<string | null>(null)

  useEffect(() => {
    const key = `${organizationId}:${before ?? 'all'}`
    if (markedRef.current === key) return
    markedRef.current = key

    let cancelled = false
    markEmployeeNotificationsRead(organizationId, before).then((ok) => {
      if (ok && !cancelled) {
        window.dispatchEvent(new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { organizationId } }))
      }
    }).catch(() => {
      // Unread count will stay accurate on the next load if the network call fails.
    })

    return () => {
      cancelled = true
    }
  }, [organizationId, before])

  return null
}
