'use server'

import { revalidatePath } from 'next/cache'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { claimDemoResultEmail, finishDemoResultEmail, markDemoNotificationsRead, reviewDemoRequest } from '@/lib/supabase/demo-booking'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { readDemoDecision } from './lib/demo-request-review'
import { sendDemoResultEmail } from './lib/demo-result-email'

const queuePath = '/account/system-admin/demo-requests'

async function deliverDemoResult(id: string) {
  try {
    const result = await claimDemoResultEmail(id)
    if (!result) return 'Email is already sent or another attempt is in progress. Check the delivery status.'
    const delivery = await sendDemoResultEmail(result)
    if (!await finishDemoResultEmail(id, result.claim_id, delivery === 'sent')) {
      return 'Email delivery could not be confirmed. Check the sender inbox before retrying.'
    }
    if (delivery === 'sent') return 'The email provider accepted the client notification.'
    if (delivery === 'unconfigured') return 'Email setup is incomplete. Configure the Gmail SMTP sender and retry.'
    if (delivery === 'invalid_recipient') return 'The request has an invalid email address. Verify the client address.'
    return 'The send could not be confirmed. Check the sender inbox before retrying.'
  } catch {
    return 'Email delivery could not be confirmed. Check the sender inbox before retrying.'
  }
}

export async function decideDemoRequest(id: string, _feedback: string, form: FormData) {
  const { platformAdmin } = await getAccountAccess()
  if (!platformAdmin) return 'Platform administrator access is required.'
  if (!uuidPattern.test(id)) return 'Choose a valid demo request.'
  const input = readDemoDecision(form)
  if ('error' in input) return input.error

  try {
    if (!await reviewDemoRequest(id, input.decision, input.detail)) {
      return 'This request was already reviewed or its preferred time has passed. Refresh the queue.'
    }
  } catch {
    return 'The decision could not be saved. Check that the J-25 database setup is applied, then try again.'
  }

  const feedback = await deliverDemoResult(id)
  revalidatePath(queuePath)
  return 'Decision saved. ' + feedback
}

export async function retryDemoResultEmail(id: string, _feedback: string) {
  const { platformAdmin } = await getAccountAccess()
  if (!platformAdmin) return 'Platform administrator access is required.'
  if (!uuidPattern.test(id)) return 'Choose a valid demo request.'

  const feedback = await deliverDemoResult(id)
  revalidatePath(queuePath)
  return feedback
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
  revalidatePath(queuePath)
  return 'Notifications marked as read.'
}
