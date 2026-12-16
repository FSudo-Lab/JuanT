'use server'

import { revalidatePath } from 'next/cache'
import { validateDemoBooking, type BookingResult } from './lib/booking'
import { saveDemoBooking } from '@/lib/supabase/demo-booking'

export async function submitDemoBooking(form: FormData): Promise<BookingResult> {
  const result = validateDemoBooking(form)
  if ('errors' in result) return { status: 'invalid', errors: result.errors }

  const status = await saveDemoBooking(result.input)
  if (status === 'submitted') {
    revalidatePath('/account/system-admin')
    revalidatePath('/account/system-admin/demo-requests')
  }
  return { status }
}
