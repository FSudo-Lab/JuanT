import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/app/account/role-dashboard'
import { WorkspaceSection } from '@/app/account/workspace-section'

export default async function WorkspaceSectionPage({ params }: { params: Promise<{ organizationId: string; role: string; section: string }> }) {
  const { organizationId, role, section } = await params
  const { user, memberships, platformAdmin } = await getAccountAccess()
  const membership = memberships.find((item) => item.organizationId === organizationId && item.role === role)
  if (!membership) notFound()

  return (
    <RoleDashboard role={membership.role} email={user.email} organizationId={membership.organizationId} canSwitch={platformAdmin || memberships.length > 1}>
      <WorkspaceSection role={membership.role} section={section} email={user.email} />
    </RoleDashboard>
  )
}
