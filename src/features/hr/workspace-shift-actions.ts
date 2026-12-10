'use server'

import { revalidatePath } from 'next/cache'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createClient } from '@/lib/supabase/server'

type ShiftResult = { message: string; success?: boolean }
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export async function saveEmployeeShift(organizationId: string, employeeId: string, _previous: ShiftResult, form: FormData): Promise<ShiftResult> {
  const weekday = String(form.get('weekday'))
  const operation = form.get('operation')
  const start = operation === 'clear' ? null : String(form.get('start') ?? '')
  const end = operation === 'clear' ? null : String(form.get('end') ?? '')
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(employeeId) || !/^[1-7]$/.test(weekday)
    || (operation !== 'clear' && (operation !== 'save' || !timePattern.test(start!) || !timePattern.test(end!) || start === end))) {
    return { message: 'Choose a working day and two different shift times.' }
  }

  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Sign in again to save this shift.' }
    const { error } = await supabase.rpc('save_workspace_shift', {
      p_organization_id: organizationId, p_employee_id: employeeId, p_weekday: Number(weekday),
      p_start: start, p_end: end,
    })
    if (error?.code === '42501') return { message: 'An active HR role in this workspace is required to edit this schedule.' }
    if (error) return { message: 'The shift could not be saved. Try again.' }
  } catch {
    return { message: 'The shift could not be saved. Try again.' }
  }

  const root = '/account/workspaces/' + organizationId
  revalidatePath(root + '/hr/employee-management')
  revalidatePath(root + '/employee')
  revalidatePath(root + '/employee/schedule')
  return { message: operation === 'clear' ? 'Shift removed.' : 'Shift saved.', success: true }
}
