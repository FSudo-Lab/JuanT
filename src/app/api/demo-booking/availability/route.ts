import { getDemoBookingTimes } from '@/lib/supabase/demo-booking'
import { isBookingDate } from '@/features/demo-booking/lib/booking'

export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get('date')
  if (!date || !isBookingDate(date)) {
    return Response.json({ message: 'Choose a valid date.' }, { status: 400 })
  }

  const times = await getDemoBookingTimes(date)
  if (!times) {
    return Response.json({ message: 'Available times could not be loaded. Try again.' }, { status: 503 })
  }

  return Response.json({ times }, { headers: { 'Cache-Control': 'no-store' } })
}
