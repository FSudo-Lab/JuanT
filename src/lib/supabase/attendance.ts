import 'server-only'

import { createClient } from './server'

type AttendanceRecord = {
  id: string
  clock_in_at: string
  clock_out_at: string | null
}

type AttendanceResult =
  | { status: 'ready'; records: AttendanceRecord[]; open: Pick<AttendanceRecord, 'id' | 'clock_in_at'> | null }
  | { status: 'not-configured' | 'unavailable' }

export async function getAttendance(organizationId: string, userId: string): Promise<AttendanceResult> {
  try {
    const supabase = await createClient()
    const scopedRecords = () => supabase.from('qa_attendance_records')
      .select('id,clock_in_at,clock_out_at')
      .eq('organization_id', organizationId)
      .eq('employee_user_id', userId)

    const [history, open] = await Promise.all([
      scopedRecords().order('clock_in_at', { ascending: false }).limit(10),
      scopedRecords().is('clock_out_at', null).maybeSingle(),
    ])

    const error = history.error ?? open.error
    if (error?.code === 'PGRST205' || error?.code === '42P01' || error?.code === '42703') {
      return { status: 'not-configured' }
    }
    if (error) return { status: 'unavailable' }

    return {
      status: 'ready',
      records: history.data ?? [],
      open: open.data ? { id: open.data.id, clock_in_at: open.data.clock_in_at } : null,
    }
  } catch {
    return { status: 'unavailable' }
  }
}
