'use server'

import { describeEmailFailure, isEmailConfigured, sendEmail } from '@/lib/email/send'
import { hrAdminInvitationEmail } from '@/lib/email/templates'
import { registrationPath } from '@/features/organization-onboarding/lib/registration'
import { issueHrAdminInvitation } from '@/lib/supabase/hr-admin-invitations'
import { getAccountAccess } from '@/lib/supabase/workspaces'

type InviteResult = { success: boolean; message: string }

export async function sendHrAdminInvitation(_previous: InviteResult, form: FormData): Promise<InviteResult> {
  const { user, platformAdmin } = await getAccountAccess()
  if (!platformAdmin) return { success: false, message: 'Platform administrator access is required.' }

  const input = form.get('email')
  const email = typeof input === 'string' ? input.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith('@juant.demo')) {
    return { success: false, message: 'Enter a valid work email address.' }
  }

  const appUrl = process.env.JUANT_APP_URL
  if (!appUrl) return { success: false, message: 'Set JUANT_APP_URL before sending invitations.' }
  if (!isEmailConfigured()) {
    return { success: false, message: 'Set up the email provider (EMAIL_FROM and BREVO_API_KEY or RESEND_API_KEY) before sending invitations.' }
  }
  if (!URL.canParse(registrationPath, appUrl)) {
    return { success: false, message: 'Set JUANT_APP_URL to a valid application URL.' }
  }

  const link = new URL(registrationPath, appUrl)
  if (link.protocol !== 'https:' && !(link.protocol === 'http:' && link.hostname === 'localhost')) {
    return { success: false, message: 'Set JUANT_APP_URL to an HTTPS URL or an HTTP localhost URL for local testing.' }
  }

  let token: string | null
  try {
    token = await issueHrAdminInvitation(email, user.id)
  } catch {
    return { success: false, message: 'Could not create the invitation in Supabase. Check the secret key and confirm the J-24 migration is applied.' }
  }
  if (!token) return { success: false, message: 'An account already exists for this email.' }

  // Fragments keep the bearer token out of page requests, referrers, and access logs.
  link.hash = new URLSearchParams({ token }).toString()
  const delivery = await sendEmail({ to: email, ...hrAdminInvitationEmail({ email, link: link.href }) })
  if (delivery.status !== 'sent') {
    return { success: false, message: 'The invitation was created, but the email was not sent. ' + describeEmailFailure(delivery.status) }
  }

  return { success: true, message: `Invitation sent to ${email}.` }
}
