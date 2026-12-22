'use server'

import { revalidatePath } from 'next/cache'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { saveDepartment, setDepartmentState, type DepartmentWriteFailure } from '@/lib/supabase/departments'
import { readDepartmentInput, type DepartmentFieldErrors } from './contract'

export type DepartmentFormResult = { success: boolean; message: string; errors?: DepartmentFieldErrors }

const messages: Record<DepartmentWriteFailure, string> = {
  forbidden: 'An active HR role in this workspace is required.',
  duplicate: 'A department with this name already exists in this workspace.',
  stale: 'This department was changed by someone else. The list has been refreshed; try again.',
  missing: 'This department is no longer in this workspace. Refresh the page.',
  invalid: 'Check the department details.',
  failed: 'The change could not be saved. Check your connection and try again.',
}

function refresh(organizationId: string) {
  revalidatePath('/account/workspaces/' + organizationId + '/hr/organization-structure')
}

/** Add (departmentId null) or edit a department. */
export async function saveDepartmentEntry(
  organizationId: string, departmentId: string | null, version: number | null, form: FormData,
): Promise<DepartmentFormResult> {
  if (!uuidPattern.test(organizationId) || (departmentId !== null && (!uuidPattern.test(departmentId) || !Number.isSafeInteger(version)))) {
    return { success: false, message: 'This department is not available.' }
  }
  const parsed = readDepartmentInput((name) => form.get(name))
  if ('errors' in parsed) return { success: false, message: 'Check the highlighted fields.', errors: parsed.errors }

  const result = await saveDepartment(organizationId, departmentId ? { id: departmentId, version: version! } : null, parsed.input)
  if (!result.ok) {
    if (result.reason === 'stale') refresh(organizationId)
    return {
      success: false,
      message: messages[result.reason],
      errors: result.reason === 'duplicate' ? { name: 'This name is already used in this workspace.' } : undefined,
    }
  }
  refresh(organizationId)
  return { success: true, message: (departmentId ? 'Saved changes to ' : 'Added ') + parsed.input.name + '.' }
}

export async function setDepartmentStateEntry(
  organizationId: string, departmentId: string, state: string, version: number,
): Promise<DepartmentFormResult> {
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(departmentId) || !Number.isSafeInteger(version)
    || (state !== 'Active' && state !== 'Inactive')) {
    return { success: false, message: 'This department is not available.' }
  }
  const result = await setDepartmentState(organizationId, departmentId, state, version)
  if (!result.ok && result.reason !== 'stale') return { success: false, message: messages[result.reason] }
  refresh(organizationId)
  if (!result.ok) return { success: false, message: messages.stale }
  return { success: true, message: state === 'Active' ? 'Department reactivated.' : 'Department deactivated.' }
}
