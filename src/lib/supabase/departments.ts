import 'server-only'

import { createClient } from './server'
import { departmentOptions, toDepartment, type Department, type DepartmentInput } from '@/features/hr/departments/contract'

// Shared department helpers (J-53). Reads go through RLS: active members of the workspace only.
// Writes go through the J-53 database functions, which require active HR of the workspace.

async function readDepartments(organizationId: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('departments')
      .select('id, name, head_name, headcount, state, row_version')
      .eq('organization_id', organizationId)
      .order('name', { ascending: true })
      .limit(1000)
    if (error || !Array.isArray(data)) return null
    return data.map(toDepartment).filter((department): department is Department => department !== null)
  } catch {
    return null
  }
}

/** Every department of the workspace, active and inactive, for the Org Structure table. */
export async function listDepartments(organizationId: string) {
  return readDepartments(organizationId)
}

/** Active departments only, sorted by name, for department dropdowns. Null when they could not be loaded. */
export async function listActiveDepartments(organizationId: string) {
  const departments = await readDepartments(organizationId)
  return departments ? departmentOptions(departments) : null
}

export type DepartmentWriteFailure = 'forbidden' | 'duplicate' | 'stale' | 'missing' | 'invalid' | 'failed'
type WriteResult = { ok: true } | { ok: false; reason: DepartmentWriteFailure }

function failure(code: string | undefined): WriteResult {
  const reasons: Record<string, DepartmentWriteFailure> = {
    '42501': 'forbidden', '23505': 'duplicate', '40001': 'stale', P0002: 'missing', '22023': 'invalid', '23514': 'invalid',
  }
  return { ok: false, reason: (code && reasons[code]) || 'failed' }
}

/** Add a department (no id) or edit one, passing the version the page showed. */
export async function saveDepartment(
  organizationId: string, department: { id: string; version: number } | null, input: DepartmentInput,
): Promise<WriteResult> {
  try {
    const supabase = await createClient(true)
    const { error } = await supabase.rpc('save_department', {
      p_organization_id: organizationId,
      p_department_id: department?.id ?? null,
      p_name: input.name,
      p_head_name: input.headName,
      p_headcount: input.headcount,
      p_expected_version: department?.version ?? null,
    })
    return error ? failure(error.code) : { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

export async function setDepartmentState(
  organizationId: string, departmentId: string, state: Department['state'], version: number,
): Promise<WriteResult> {
  try {
    const supabase = await createClient(true)
    const { error } = await supabase.rpc('set_department_state', {
      p_organization_id: organizationId, p_department_id: departmentId, p_state: state, p_expected_version: version,
    })
    return error ? failure(error.code) : { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
