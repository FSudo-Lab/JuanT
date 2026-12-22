'use server'

import { revalidatePath } from 'next/cache'
import { getClientIp, normalizeEmailKey } from '@/lib/security/client-ip'
import { enforcePublicFormRateLimit } from '@/lib/security/rate-limit'
import { verifyFormTurnstile } from '@/lib/security/turnstile'
import { validateDemoBooking, type BookingResult } from './lib/booking'
import { saveDemoBooking } from '@/lib/supabase/demo-booking'

export async function submitDemoBooking(form: FormData): Promise<BookingResult> {
  const ip = await getClientIp()
  const verification = await verifyFormTurnstile(form, ip)
  if (!verification.ok) {
    return { status: 'verification_failed', message: verification.message }
  }

  const email = normalizeEmailKey(form.get('email'))
  const rateLimit = await enforcePublicFormRateLimit('demo_booking', { ip, email })
  if (!rateLimit.allowed) {
    return { status: 'rate_limited', message: rateLimit.message }
  }

  const result = validateDemoBooking(form)
  if ('errors' in result) return { status: 'invalid', errors: result.errors }

  const status = await saveDemoBooking(result.input)
  if (status === 'submitted') {
    revalidatePath('/account/system-admin')
    revalidatePath('/account/system-admin/demo-requests')
  }
  return { status }
}
