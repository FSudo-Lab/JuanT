'use server'

import { revalidatePath } from 'next/cache'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { markDemoNotificationsRead, reviewDemoRequest } from '@/lib/supabase/demo-booking'

export async function decideDemoRequest(id: string, _feedback: string, form: FormData) {
  const { platformAdmin } = await getAccountAccess()
  if (!platformAdmin) return 'Platform administrator access is required.'

  const decision = form.get('decision')
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(id)
    || (decision !== 'approved' && decision !== 'declined')) {
    return 'Choose a valid request and decision.'
  }

  try {
    const reviewed = await reviewDemoRequest(id, decision)
    if (!reviewed) return 'This request was already reviewed or its preferred time has passed. Refresh the queue.'
  } catch {
    return 'The decision could not be saved. Try again.'
  }

  revalidatePath('/account/system-admin/demo-requests')
  return 'Decision saved.'
}

export async function acknowledgeDemoNotifications(_feedback: string) {
  const { platformAdmin } = await getAccountAccess()
  if (!platformAdmin) return 'Platform administrator access is required.'

  try {
    await markDemoNotificationsRead()
  } catch {
    return 'Notifications could not be marked as read. Try again.'
  }

  revalidatePath('/account/system-admin')
  revalidatePath('/account/system-admin/demo-requests')
  return 'Notifications marked as read.'
}
