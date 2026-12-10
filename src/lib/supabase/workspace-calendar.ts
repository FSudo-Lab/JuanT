import 'server-only'

import { isCalendarDate } from '@/features/hr/lib/policy-contract'
import { createClient } from './server'

export async function getUpcomingEmployeeLeave(organizationId: string, userId: string, today: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('employee_requests').select('details,status')
      .eq('organization_id', organizationId).eq('requester_user_id', userId).eq('request_type', 'leave')
      .in('status', ['Approved', 'Pending'])
      .gte('details->>start_date', today).order('details->>start_date').order('id').limit(1).maybeSingle()

    const start = data?.details?.start_date
    const end = data?.details?.end_date
    if (error) return { error: true as const }
    if (!data || !isCalendarDate(start) || !isCalendarDate(end) || end < start) return { error: false as const }
    return { error: false as const, request: { start, end, status: data.status as 'Pending' | 'Approved' } }
  } catch {
    return { error: true as const }
  }
}

export async function getNextWorkspacePayDate(organizationId: string, today: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('workspace_pay_dates').select('pay_date')
      .eq('organization_id', organizationId).gte('pay_date', today)
      .order('pay_date').limit(1).maybeSingle()
    return { date: data?.pay_date as string | undefined, error: Boolean(error) }
  } catch {
    return { date: undefined, error: true }
  }
}
