'use server'

import { revalidatePath } from 'next/cache'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createClient } from '@/lib/supabase/server'

export type ClockInState = { message: string; success?: boolean }

export async function recordWorkspacePunch(organizationId: string, _previous: ClockInState, form: FormData): Promise<ClockInState> {
  const direction = form.get('direction')
  const attendanceId = form.get('attendanceId')
  const timingOut = direction === 'out'
  const label = timingOut ? 'Time Out' : 'Time In'
  if (!uuidPattern.test(organizationId) || (direction !== 'in' && direction !== 'out')
    || (timingOut && (typeof attendanceId !== 'string' || !uuidPattern.test(attendanceId)))) {
    return { message: 'Reload this page and try again.' }
  }

  let message: string
  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Sign in again to record your time.' }

    const result = timingOut
      ? await supabase.rpc('workspace_clock_out', { p_organization_id: organizationId, p_attendance_id: attendanceId })
      : await supabase.rpc('qa_clock_in', { p_organization_id: organizationId })
        .single<{ attendance_id: string; already_clocked_in: boolean }>()

    if (['PGRST202', '42883', '42P01'].includes(result.error?.code ?? '')) {
      return { message: label + ' setup is missing for this workspace.' }
    }
    if (result.error?.code === '42501') return { message: 'An active Employee or HR membership is required.' }
    if (result.error) return { message: 'Could not confirm ' + label + '. Please try again.' }

    const data = result.data
    if (timingOut) {
      if (data !== 'recorded' && data !== 'already_recorded') return { message: 'This time entry is unavailable. Reload the page.' }
      message = data === 'already_recorded' ? 'This shift is already timed out.' : 'Time Out recorded.'
    } else {
      if (!data?.attendance_id || typeof data.already_clocked_in !== 'boolean') {
        return { message: 'Could not confirm Time In. Please try again.' }
      }
      message = data.already_clocked_in ? 'You are already timed in.' : 'Time In recorded.'
    }
  } catch {
    return { message: label + ' is unavailable. Please try again.' }
  }

  for (const role of ['employee', 'hr']) {
    revalidatePath('/account/workspaces/' + organizationId + '/' + role + '/attendance')
  }
  return { success: true, message }
}
