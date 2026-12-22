'use server'

import { revalidatePath } from 'next/cache'
import { markNotificationsRead } from '@/lib/supabase/notifications'
import { uuidPattern } from './lib/request-contract'

export async function markEmployeeNotificationsRead(organizationId: string, before?: string | null) {
  if (!uuidPattern.test(organizationId)) return false
  const ok = await markNotificationsRead(organizationId, before)
  if (ok) {
    revalidatePath(`/account/workspaces/${organizationId}/employee`, 'layout')
  }
  return ok
}
