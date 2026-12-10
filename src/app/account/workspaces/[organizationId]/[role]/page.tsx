import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { EmployeeWorkspaceOverview } from '@/features/employee/components/employee-workspace-overview'
import { isOrganizationWorkspaceRole, workspaceRoleLabels } from '@/lib/config/roles'

type WorkspacePageProps = { params: Promise<{ organizationId: string; role: string }> }

export async function generateMetadata({ params }: WorkspacePageProps): Promise<Metadata> {
  const { role } = await params
  if (!isOrganizationWorkspaceRole(role)) return {}
  return { title: `${workspaceRoleLabels[role]} Dashboard` }
}

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { organizationId, role } = await params
  const { user, memberships, platformAdmin } = await getAccountAccess()
  const membership = memberships.find((item) => item.organizationId === organizationId && item.role === role)
  if (!membership) notFound()

  return (
    <RoleDashboard role={membership.role} accountId={user.id} email={user.email} organizationId={membership.organizationId} canSwitch={platformAdmin || memberships.length > 1}>
      {membership.role === 'employee' ? <EmployeeWorkspaceOverview organizationId={organizationId} userId={user.id} /> : undefined}
    </RoleDashboard>
  )
}
