import 'server-only'

import type { DemoResultEmail } from '@/lib/supabase/demo-booking'
import { sendEmail } from '@/lib/email/send'
import { demoResultEmail } from '@/lib/email/templates'
import { formatDemoSchedule } from './demo-request-review'

function bookingLink() {
  const appUrl = process.env.JUANT_APP_URL
  return appUrl && URL.canParse('/demo-booking', appUrl) ? new URL('/demo-booking', appUrl).href : null
}

export async function sendDemoResultEmail(result: DemoResultEmail) {
  const shared = {
    fullName: result.full_name,
    companyName: result.company_name,
    schedule: formatDemoSchedule(result.starts_at, result.ends_at) + ' (Philippine time, UTC+8)',
  }
  const content = result.decision === 'approved'
    ? demoResultEmail({ ...shared, approved: true, meetingLink: result.meeting_link })
    : demoResultEmail({ ...shared, approved: false, reason: result.rejection_reason, bookingLink: bookingLink() })

  const delivery = await sendEmail({
    to: result.email,
    ...content,
    // One claim is one logical email, so a retried request is never delivered twice.
    idempotencyKey: 'demo-result/' + result.claim_id,
  })
  return delivery.status
}
