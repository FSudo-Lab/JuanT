'use server'

import { revalidatePath } from 'next/cache'
import { markNotificationRead, markNotificationsRead } from '@/lib/supabase/notifications'
import { uuidPattern } from './lib/request-contract'

export async function markEmployeeNotificationRead(organizationId: string, notificationId: string) {
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(notificationId)) return false
  const ok = await markNotificationRead(organizationId, notificationId)
  if (ok) {
    revalidatePath(`/account/workspaces/${organizationId}/employee`, 'layout')
  }
  return ok
}

export async function markEmployeeNotificationsRead(organizationId: string, before?: string | null) {
  if (!uuidPattern.test(organizationId)) return false
  const ok = await markNotificationsRead(organizationId, before)
  if (ok) {
    revalidatePath(`/account/workspaces/${organizationId}/employee`, 'layout')
  }
  return ok
}
