'use server'

import { createTransport } from 'nodemailer'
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
  const from = process.env.GMAIL_SMTP_USER?.trim()
  const appPassword = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s/g, '')
  if (!appUrl || !from || !appPassword) {
    return { success: false, message: 'Set JUANT_APP_URL, GMAIL_SMTP_USER, and GMAIL_SMTP_APP_PASSWORD before sending invitations.' }
  }
  if (appPassword.length !== 16) {
    return { success: false, message: 'GMAIL_SMTP_APP_PASSWORD must contain the full 16-character Google App Password.' }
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
  try {
    const transport = createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: from, pass: appPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
    await transport.sendMail({
      from: { name: 'JuanT', address: from },
      to: email,
      subject: 'Set up your JuanT HR workspace',
      text: `You have been invited to create your company's JuanT workspace as its HR Admin.\n\nOpen this link to enter your company information and choose your password:\n${link.href}\n\nThis invitation expires in 48 hours.`,
    })
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EAUTH') {
      return { success: false, message: 'Gmail rejected the login. Check the Gmail address and Google App Password.' }
    }
    return { success: false, message: 'Could not confirm the send with Gmail. Check the sender’s Sent folder and SMTP connectivity before retrying.' }
  }

  return { success: true, message: `Invitation sent to ${email}.` }
}
