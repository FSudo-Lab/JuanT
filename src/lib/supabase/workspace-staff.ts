import 'server-only'

import { createClient } from './server'
import type { WorkspaceShift } from '@/features/workspace/lib/workspace-calendar'

export type WorkspaceEmployee = {
  employee_id: string
  employee_number: string
  full_name: string | null
  position: string | null
  department: string | null
  workspace_role: string | null
  manager: string | null
  employment_type: string | null
  status: string | null
  shifts: WorkspaceShift[]
}

export const rosterPageSize = 20

async function readWorkspaceStaff(organizationId: string, roster: boolean, offset: number, search: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('read_workspace_staff', {
      p_organization_id: organizationId, p_roster: roster, p_offset: offset, p_query: search,
    })
    return error || !Array.isArray(data) ? null : data as WorkspaceEmployee[]
  } catch {
    return null
  }
}

export async function getWorkspaceEmployee(organizationId: string) {
  const rows = await readWorkspaceStaff(organizationId, false, 0, '')
  return { employee: rows?.[0], error: rows === null }
}

export async function getWorkspaceRoster(organizationId: string, page: number, search: string) {
  const rows = await readWorkspaceStaff(organizationId, true, (page - 1) * rosterPageSize, search)
  return rows ? { rows: rows.slice(0, rosterPageSize), hasMore: rows.length > rosterPageSize } : null
}

export async function getPendingEmployeeInvitations(organizationId: string, employeeIds: string[]) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('list_pending_employee_invitations', {
      p_org: organizationId, p_employees: employeeIds,
    })
    return error || !Array.isArray(data) ? null : new Set<string>(data)
  } catch {
    return null
  }
}

export async function getEmployeeAccountAccess(organizationId: string, employeeIds: string[]) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('read_employee_account_access', {
      p_org: organizationId, p_employees: employeeIds,
    })
    if (!error && Array.isArray(data)) {
      return new Map<string, string>(data.map(({ employee_id, account_access }) => [employee_id, account_access]))
    }
  } catch {
    // Keep pending invitations available during the account-access SQL rollout.
  }
  const pending = await getPendingEmployeeInvitations(organizationId, employeeIds)
  return pending && new Map<string, string>([...pending].map((id) => [id, 'Pending activation']))
}
