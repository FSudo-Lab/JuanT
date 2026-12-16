import { notFound } from 'next/navigation'
import type { Role } from './navigation'

export const workspaceRoleLabels = {
  employee: 'Employee',
  hr: 'HR',
  'system-admin': 'System Admin',
} satisfies Record<Role, string>

export function isOrganizationWorkspaceRole(role: string): role is 'employee' | 'hr' {
  return role === 'employee' || role === 'hr'
}

export function resolveRole(requestedRole: string): Role {
  if (requestedRole === 'hr' || requestedRole === 'system-admin') return requestedRole
  return 'employee'
}

export async function requireAnyRole(params: Promise<{ role: string }>): Promise<Role> {
  const { role } = await params
  if (role !== 'employee' && role !== 'hr' && role !== 'system-admin') notFound()
  return role
}

export async function requireEmployee(params: Promise<{ role: string }>) {
  const { role } = await params
  if (role !== 'employee') notFound()
}
