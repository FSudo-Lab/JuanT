import { requestForms, type RequestDetails, type RequestType } from '@/features/employee/lib/request-contract'
import type { NotificationCategory } from '@/lib/supabase/notifications'

const manilaDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'Asia/Manila',
})

function formatDate(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const parsed = new Date(String(value))
  if (Number.isNaN(parsed.getTime())) return null
  return manilaDate.format(parsed)
}

function requestLabel(requestType: string): string {
  return requestType in requestForms
    ? requestForms[requestType as RequestType].label
    : 'Employee request'
}

function summarizeRequest(requestType: string, details: RequestDetails | null | undefined): string {
  const safe = details ?? {}
  if (requestType === 'leave') {
    const type = typeof safe.leave_type === 'string' && safe.leave_type.trim() ? `${safe.leave_type.trim()} leave` : 'leave'
    const start = formatDate(safe.start_date)
    const end = formatDate(safe.end_date)
    if (start && end) return `${type} request (${start === end ? start : `${start}–${end}`})`
    return `${type} request`
  }
  if (requestType === 'reimbursement') {
    const description = typeof safe.description === 'string' && safe.description.trim() ? safe.description.trim() : null
    const amount = Number(safe.amount)
    const currency = typeof safe.currency === 'string' && safe.currency.trim() ? safe.currency.trim() : ''
    const formattedAmount = Number.isFinite(amount) && amount > 0 && currency ? `${currency} ${amount.toFixed(2)}` : null
    if (description && formattedAmount) return `reimbursement request (${description} · ${formattedAmount})`
    if (description) return `reimbursement request (${description})`
    return 'reimbursement request'
  }
  if (requestType === 'overtime') {
    const start = formatDate(safe.starts_at)
    return start ? `overtime request (${start})` : 'overtime request'
  }
  if (requestType === 'attendance_correction') {
    const date = formatDate(safe.attendance_date)
    return date ? `attendance correction request (${date})` : 'attendance correction request'
  }
  if (requestType === 'schedule_change') {
    const start = formatDate(safe.starts_at)
    return start ? `schedule change request (${start})` : 'schedule change request'
  }
  if (requestType === 'certificate_of_employment') {
    const purpose = typeof safe.purpose === 'string' && safe.purpose.trim() ? safe.purpose.trim() : null
    return purpose ? `Certificate of Employment request (${purpose})` : 'Certificate of Employment request'
  }
  return 'request'
}

export function buildRequestDecisionNotification({
  organizationId,
  requestType,
  details,
  decision,
  declineReason,
}: {
  organizationId: string
  requestType: string
  details?: RequestDetails | null
  decision: 'Approved' | 'Declined'
  declineReason?: string | null
}): {
  title: string
  message: string
  link: string
  category: NotificationCategory
} {
  const label = requestLabel(requestType)
  const summary = summarizeRequest(requestType, details)
  const approved = decision === 'Approved'
  const cleanReason = typeof declineReason === 'string' ? declineReason.trim() : ''
  const link = requestType === 'leave'
    ? `/account/workspaces/${organizationId}/employee/leave`
    : `/account/workspaces/${organizationId}/employee/requests`

  const title = approved ? `${label} request approved` : `${label} request declined`
  const baseMessage = approved
    ? `HR approved your ${summary}.`
    : `HR declined your ${summary}.`
  const message = !approved && cleanReason
    ? `${baseMessage} Reason: ${cleanReason}`
    : baseMessage

  return {
    title,
    message,
    link,
    category: approved ? 'request_approved' : 'request_declined',
  }
}

export function buildLeaveDocumentRequestNotification({
  organizationId,
  details,
}: {
  organizationId: string
  details?: RequestDetails | null
}): {
  title: string
  message: string
  link: string
  category: NotificationCategory
} {
  const summary = summarizeRequest('leave', details)
  return {
    title: 'Supporting document requested',
    message: `HR requested a supporting document for your ${summary}. Upload it in Leave Management so your request can be reviewed.`,
    link: `/account/workspaces/${organizationId}/employee/leave`,
    category: 'document_requested',
  }
}
