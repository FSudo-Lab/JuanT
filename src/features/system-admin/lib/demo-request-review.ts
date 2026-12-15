import { bookingTimeZone } from '@/features/demo-booking/lib/booking'

export type DemoBookingDecision = 'approved' | 'declined'

export const meetingLinkLimit = 2048
export const rejectionReasonLimit = 1000

const dateFormat = new Intl.DateTimeFormat('en-PH', {
  timeZone: bookingTimeZone, dateStyle: 'medium', timeStyle: 'short',
})

export function formatDemoRequestDate(date: string) {
  return dateFormat.format(new Date(date))
}

export function formatDemoSchedule(startsAt: string, endsAt: string) {
  return dateFormat.formatRange(new Date(startsAt), new Date(endsAt))
}

export function readDemoDecision(form: FormData):
  { decision: DemoBookingDecision; detail: string } | { error: string } {
  const decision = form.get('decision')
  if (decision !== 'approved' && decision !== 'declined') return { error: 'Choose a review decision.' }

  const field = form.get(decision === 'approved' ? 'meetingLink' : 'rejectionReason')
  const detail = typeof field === 'string' ? field.trim() : ''
  if (decision === 'declined') {
    if (!detail || detail.length > rejectionReasonLimit) {
      return { error: 'Enter a rejection reason of 1 to ' + rejectionReasonLimit + ' characters.' }
    }
    return { decision, detail }
  }

  const error = { error: 'Enter a valid HTTPS meeting link without a username or password.' }
  if (detail.length > meetingLinkLimit || !/^https:\/\/[^/]+/i.test(detail)
      || /[\s\\]/.test(detail) || !URL.canParse(detail)) return error
  const link = new URL(detail)
  if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(link.hostname) || link.username || link.password
      || link.href.length > meetingLinkLimit) return error
  return { decision, detail: link.href }
}
