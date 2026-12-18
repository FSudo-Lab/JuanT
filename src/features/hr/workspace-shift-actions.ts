'use server'

import { revalidatePath } from 'next/cache'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createClient } from '@/lib/supabase/server'

type ShiftResult = { message: string; success?: boolean }
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export async function saveEmployeeShift(organizationId: string, employeeId: string, _previous: ShiftResult, form: FormData): Promise<ShiftResult> {
  const weekdays = [...new Set(form.getAll('weekday').map(String))]
  const operation = form.get('operation')
  const start = operation === 'clear' ? null : String(form.get('start') ?? '')
  const end = operation === 'clear' ? null : String(form.get('end') ?? '')
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(employeeId)
    || !weekdays.length || weekdays.some((day) => !/^[1-7]$/.test(day))
    || (operation === 'clear' && weekdays.length !== 1)
    || (operation !== 'clear' && (operation !== 'save' || !timePattern.test(start!) || !timePattern.test(end!) || start === end))) {
    return { message: 'Select at least one day and enter two different shift times.' }
  }

  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Sign in again to save this shift.' }
    const shift = { p_organization_id: organizationId, p_employee_id: employeeId, p_start: start, p_end: end }
    const { error } = weekdays.length === 1
      ? await supabase.rpc('save_workspace_shift', { ...shift, p_weekday: Number(weekdays[0]) })
      : await supabase.rpc('save_workspace_shifts', { ...shift, p_weekdays: weekdays.map(Number) })
    if (error?.code === '42501') return { message: 'An active HR role in this workspace is required to edit this schedule.' }
    if (error) return { message: 'The shift could not be saved. Try again.' }
  } catch {
    return { message: 'The shift could not be saved. Try again.' }
  }

  const root = '/account/workspaces/' + organizationId
  revalidatePath(root + '/hr/employee-management')
  revalidatePath(root + '/employee')
  revalidatePath(root + '/employee/schedule')
  revalidatePath(root + '/employee/leave')
  revalidatePath(root + '/employee/requests')
  if (operation === 'clear') return { message: 'Shift removed.', success: true }
  return { message: weekdays.length === 1 ? 'Shift saved.' : 'Shift saved for ' + weekdays.length + ' days.', success: true }
}
