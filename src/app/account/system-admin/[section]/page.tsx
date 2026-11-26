import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { WorkspaceSection } from '@/features/workspace/components/workspace-section'

export default async function PlatformSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  const { user, platformAdmin, memberships } = await getAccountAccess()
  if (!platformAdmin) notFound()

  return (
    <RoleDashboard role="system-admin" email={user.email} canSwitch={memberships.length > 0}>
      <WorkspaceSection role="system-admin" section={section} />
    </RoleDashboard>
  )
}
