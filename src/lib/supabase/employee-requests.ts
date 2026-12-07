import { createClient } from './server'
import type { RequestDetails, RequestType } from '@/features/employee/lib/request-contract'

export type EmployeeRequest = {
  id: string; request_type: RequestType; details: RequestDetails; filed_at: string
  leave_days?: number | null; leave_policy_revision?: number | null
  approver_user_id: string | null; status: 'Pending' | 'Approved' | 'Declined'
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
      : table.select('id,request_type,details,filed_at,approver_user_id,status'))
      .eq('organization_id', organizationId).eq('requester_user_id', userId)
      .order('filed_at', { ascending: false }).order('id', { ascending: false }).range((page - 1) * 5, page * 5 - 1)
    if (leaveOnly) query = query.eq('request_type', 'leave')
    if (period === '30') query = query.gte('filed_at', since)
    const { data, error } = await query
    if (error) return { error: true as const }
    return { error: false as const, rows: (data ?? []) as EmployeeRequest[], counts: counts.map(result => result.count ?? 0) }
  } catch { return { error: true as const } }
}
