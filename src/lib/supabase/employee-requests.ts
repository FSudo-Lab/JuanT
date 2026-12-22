import { createClient } from './server'
import { readRequestAttachments } from './request-attachments'
import type { RequestDetails, RequestType } from '@/features/employee/lib/request-contract'

export type EmployeeRequest = {
  id: string; request_type: RequestType; details: RequestDetails; filed_at: string
  leave_days?: number | null; leave_policy_revision?: number | null
  decline_reason?: string | null
  has_receipt?: boolean | null
  has_leave_document?: boolean | null
  leave_document_requested_at?: string | null
  approver_user_id: string | null; status: 'Pending' | 'Approved' | 'Declined'
}

async function markAttachments<T extends EmployeeRequest>(
  supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, rows: T[],
) {
  const leaveIds = rows.filter(row => row.request_type === 'leave').map(row => row.id)
  const [receipts, documents, documentRequests] = await Promise.all([
    readRequestAttachments(supabase, organizationId, rows.filter(row => row.request_type === 'reimbursement').map(row => row.id), 'reimbursement'),
    readRequestAttachments(supabase, organizationId, leaveIds, 'leave'),
    leaveIds.length ? supabase.rpc('list_leave_document_requests', { p_organization_id: organizationId, p_request_ids: leaveIds }) : Promise.resolve({ data: [], error: null }),
  ])
  const receipted = new Set(receipts?.map(receipt => receipt.request_id))
  const documented = new Set(documents?.map(document => document.request_id))
  const requestedAt = new Map(((documentRequests.error ? [] : documentRequests.data ?? []) as { request_id: string; requested_at: string }[])
    .map(request => [request.request_id, request.requested_at]))
  return rows.map(row => {
    if (row.request_type === 'reimbursement') return { ...row, has_receipt: receipts === null ? null : receipted.has(row.id) }
    if (row.request_type === 'leave') return { ...row, has_leave_document: documents === null ? null : documented.has(row.id), leave_document_requested_at: requestedAt.get(row.id) ?? null }
    return row
  })
}

export async function getEmployeeRequests(organizationId: string, userId: string, period: '30' | 'all', page: number, leaveOnly = false) {
  try {
    const supabase = await createClient()
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const scope = () => {
      let query = supabase.from('employee_requests').select('*', { count: 'exact', head: true })
        .eq('organization_id', organizationId).eq('requester_user_id', userId)
      if (leaveOnly) query = query.eq('request_type', 'leave')
      if (period === '30') query = query.gte('filed_at', since)
      return query
    }
    // Counts cover the selected period, independently of the current history page.
    const counts = await Promise.all([scope(), scope().eq('status', 'Pending'), scope().eq('status', 'Approved'), scope().eq('status', 'Declined')])
    if (counts.some(result => result.error)) return { error: true as const }
    const table = supabase.from('employee_requests')
    let query = (leaveOnly
      ? table.select('id,request_type,details,filed_at,approver_user_id,status,leave_days,leave_policy_revision')
      : table.select('id,request_type,details,filed_at,approver_user_id,status,decline_reason'))
      .eq('organization_id', organizationId).eq('requester_user_id', userId)
      .order('filed_at', { ascending: false }).order('id', { ascending: false }).range((page - 1) * 5, page * 5 - 1)
    if (leaveOnly) query = query.eq('request_type', 'leave')
    if (period === '30') query = query.gte('filed_at', since)
    const { data, error } = await query
    if (error) return { error: true as const }
    const rows = await markAttachments(supabase, organizationId, (data ?? []) as EmployeeRequest[])
    return { error: false as const, rows, counts: counts.map(result => result.count ?? 0) }
  } catch { return { error: true as const } }
}

export type ApprovalQueueStatus = 'All' | 'Pending' | 'Approved' | 'Declined'

export function isApprovalQueueStatus(value: string | undefined): value is ApprovalQueueStatus {
  return value === 'All' || value === 'Pending' || value === 'Approved' || value === 'Declined'
}

export async function getRequestApprovalQueue(
  organizationId: string,
  page: number,
  type?: RequestType,
  status: ApprovalQueueStatus = 'All',
) {
  const pageSize = 10
  type ReviewRow = EmployeeRequest & { requester_user_id: string; requester_email: string | null }
  try {
    const supabase = await createClient()
    const allRows: ReviewRow[] = []
    const seen = new Set<string>()
    let offset = 0

    for (let batch = 0; batch < 10; batch += 1) {
      const { data, error } = await supabase.rpc('list_employee_requests_for_review', {
        p_organization_id: organizationId,
        p_request_type: type ?? null,
        p_offset: offset,
      })
      if (error) return null
      const chunk = (data ?? []) as ReviewRow[]
      let added = 0
      for (const row of chunk) {
        if (!seen.has(row.id)) {
          seen.add(row.id)
          allRows.push(row)
          added += 1
        }
      }
      if (chunk.length <= pageSize || added === 0) break
      offset += chunk.length
    }

    const statusCounts: Record<ApprovalQueueStatus, number> = {
      All: allRows.length,
      Pending: allRows.filter(row => row.status === 'Pending').length,
      Approved: allRows.filter(row => row.status === 'Approved').length,
      Declined: allRows.filter(row => row.status === 'Declined').length,
    }
    const filtered = status === 'All' ? allRows : allRows.filter(row => row.status === status)
    const start = (Math.max(1, page) - 1) * pageSize
    const pageRows = filtered.slice(start, start + pageSize)

    return {
      rows: await markAttachments(supabase, organizationId, pageRows),
      hasNext: filtered.length > start + pageSize,
      statusCounts,
      pendingPreview: String(statusCounts.Pending),
    }
  } catch {
    return null
  }
}

export async function getRequestPendingCounts(organizationId: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_employee_request_pending_counts', {
      p_organization_id: organizationId,
    })
    if (error || !data) return null
    return data as Record<string, number>
  } catch {
    return null
  }
}
