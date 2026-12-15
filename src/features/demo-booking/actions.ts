'use server'

import { revalidatePath } from 'next/cache'
import { validateDemoBooking, type BookingResult } from './lib/booking'
import { normalizeDemoContactNumber } from './lib/contact-number'
import { saveDemoBooking } from '@/lib/supabase/demo-booking'

export async function submitDemoBooking(form: FormData): Promise<BookingResult> {
  const result = validateDemoBooking(form)
  if ('errors' in result) return { status: 'invalid', errors: result.errors }

  const contactNumber = normalizeDemoContactNumber(result.input.contactNumber, form.get('contactCountry'))
  if (!contactNumber) {
    return { status: 'invalid', errors: { contactNumber: 'Enter a valid number for the selected country or use a full number starting with +.' } }
  }

  const status = await saveDemoBooking({ ...result.input, contactNumber })
  if (status === 'submitted') {
    revalidatePath('/account/system-admin')
    revalidatePath('/account/system-admin/demo-requests')
  }
  return { status }
}
