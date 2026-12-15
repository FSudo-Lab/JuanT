import type { DemoBookingInput } from '@/features/demo-booking/lib/booking'
import { createClient } from './server'

import type { DemoBookingDecision } from '@/features/system-admin/lib/demo-request-review'

export type DemoResultEmailState = 'queued' | 'sending' | 'sent' | 'failed'

export type DemoResultEmail = {
  claim_id: string
  email: string
  full_name: string
  company_name: string
  starts_at: string
  ends_at: string
} & (
  | { decision: 'approved'; meeting_link: string; rejection_reason: null }
  | { decision: 'declined'; meeting_link: null; rejection_reason: string }
)

type DemoRequest = {
  id: string
  full_name: string
  email: string
  contact_number: string
  company_name: string
  company_address: string
  position: string
  employee_count: number
  starts_at: string
  ends_at: string
  meeting_link: string | null
  rejection_reason: string | null
  result_email_state: DemoResultEmailState | null
  status: 'pending' | DemoBookingDecision
  created_at: string
  reviewed_at: string | null
  demo_booking_notifications: { read_at: string | null }[]
}

export const demoRequestsPageSize = 15

export async function getDemoBookingTimes(date: string): Promise<string[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('demo_booking_available_times', { p_date: date })
    if (error || !Array.isArray(data)) return null
    return data.map(({ slot_time }) => slot_time)
  } catch {
    return null
  }
}

export async function saveDemoBooking(input: DemoBookingInput): Promise<'submitted' | 'slot_unavailable' | 'unavailable'> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('submit_demo_booking', {
      p_full_name: input.fullName,
      p_email: input.email,
      p_contact_number: input.contactNumber,
      p_company_name: input.companyName,
      p_company_address: input.companyAddress,
      p_position: input.position,
      p_employee_count: input.employeeCount,
      p_date: input.date,
      p_time: input.time,
    })

    if (!error && (data === 'submitted' || data === 'slot_unavailable')) return data
  } catch {
    // An unconfigured or unreachable backend is reported as an unavailable enquiry form.
  }
  return 'unavailable'
}

export async function readDemoRequests(page: number): Promise<{ requests: DemoRequest[]; total: number } | null> {
  try {
    const supabase = await createClient()
    const offset = (page - 1) * demoRequestsPageSize
    const { data, count, error } = await supabase.from('demo_booking_requests')
      .select('id, full_name, email, contact_number, company_name, company_address, position, employee_count, starts_at, ends_at, status, created_at, reviewed_at, meeting_link, rejection_reason, result_email_state, demo_booking_notifications(read_at)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + demoRequestsPageSize - 1)
    if (!error && data && count !== null) return { requests: data, total: count }
  } catch {
    // The workspace can still render its navigation while the queue is unavailable.
  }
  return null
}

export async function getUnreadDemoNotifications(): Promise<number | null> {
  try {
    const supabase = await createClient()
    const { count, error } = await supabase.from('demo_booking_notifications')
      .select('booking_id', { count: 'exact', head: true })
      .is('read_at', null)
    if (!error) return count
  } catch {
    // Keep the dashboard available when the demo workflow is unavailable.
  }
  return null
}

export async function reviewDemoRequest(id: string, decision: DemoBookingDecision, detail: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('review_demo_booking', {
    p_booking_id: id, p_decision: decision, p_detail: detail,
  })
  if (error) throw error
  return data === true
}

export async function claimDemoResultEmail(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('claim_demo_result_email', { p_booking_id: id }).maybeSingle<DemoResultEmail>()
  if (error) throw error
  return data
}

export async function finishDemoResultEmail(id: string, claimId: string, sent: boolean) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('finish_demo_result_email', {
    p_booking_id: id, p_claim_id: claimId, p_sent: sent,
  })
  if (error) throw error
  return data === true
}

export async function markDemoNotificationsRead() {
  const supabase = await createClient()
  const { error } = await supabase.rpc('mark_demo_notifications_read')
  if (error) throw error
}
