import 'server-only'

import { createTransport } from 'nodemailer'
import type { DemoResultEmail } from '@/lib/supabase/demo-booking'
import { formatDemoSchedule } from './demo-request-review'

export async function sendDemoResultEmail(result: DemoResultEmail) {
  const from = process.env.GMAIL_SMTP_USER?.trim()
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s/g, '')
  if (!from || pass?.length !== 16) return 'unconfigured'

  // Accept a single mailbox and keep submitted values out of email headers.
  if (!/^[a-z0-9.!#$%&'*+/=?^_{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(result.email)) return 'invalid_recipient'

  const schedule = formatDemoSchedule(result.starts_at, result.ends_at) + ' (Philippine time, UTC+8)'
  const approved = result.decision === 'approved'
  const details = approved
    ? ['Your demo request for ' + result.company_name + ' has been approved.', 'Schedule: ' + schedule,
        'Meeting link: ' + result.meeting_link, 'Open the meeting link at the scheduled time to join.']
    : ['Your demo request for ' + result.company_name + ' could not be approved.', 'Requested schedule: ' + schedule,
        'Reason: ' + result.rejection_reason, 'You can submit a new demo request for a different time.']

  try {
    const info = await createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: from, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    }).sendMail({
      from: { name: 'JuanT', address: from },
      to: { name: '', address: result.email },
      subject: approved ? 'Your JuanT demo is confirmed' : 'Update on your JuanT demo request',
      text: ['Hello ' + result.full_name + ',', ...details, 'The JuanT team'].join('\n\n'),
      disableFileAccess: true,
      disableUrlAccess: true,
    })
    return info.accepted.length === 1 ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}
