import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { WorkspaceSection } from '@/features/workspace/components/workspace-section'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'

type PlatformSectionPageProps = { params: Promise<{ section: string }> }

export async function generateMetadata({ params }: PlatformSectionPageProps): Promise<Metadata> {
  const { section } = await params
  const details = getWorkspaceSection('system-admin', section)
  return details ? { title: details.title } : {}
}

export default async function PlatformSectionPage({ params }: PlatformSectionPageProps) {
  const { section } = await params
  const { user, platformAdmin, memberships } = await getAccountAccess()
  if (!platformAdmin) notFound()

  return (
    <RoleDashboard role="system-admin" accountId={user.id} email={user.email} canSwitch={memberships.length > 0}>
      <WorkspaceSection role="system-admin" section={section} />
    </RoleDashboard>
  )
}
