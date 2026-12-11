import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackToUserAccess } from '@/features/system-admin/components/back-to-user-access'
import { PlatformAuditLog } from '@/features/system-admin/components/platform-audit-log'
import { PlatformSettingsOverview } from '@/features/system-admin/components/platform-settings-overview'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { WorkspaceSection } from '@/features/workspace/components/workspace-section'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'

type PlatformSectionPageProps = {
  params: Promise<{ section: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: PlatformSectionPageProps): Promise<Metadata> {
  const { section } = await params
  const details = getWorkspaceSection('system-admin', section)
  return details ? { title: details.title } : {}
}

export default async function PlatformSectionPage({ params, searchParams }: PlatformSectionPageProps) {
  const { section } = await params
  const { user, platformAdmin, memberships, unavailable } = await getAccountAccess()
  if (!platformAdmin) notFound()

  return (
    <RoleDashboard role="system-admin" accountId={user.id} email={user.email} canSwitch={memberships.length > 0}>
      {section === 'audit-log' ? (
        <PlatformAuditLog searchParams={await searchParams} />
      ) : section === 'settings' ? (
        <PlatformSettingsOverview
          hrOrganizationIds={memberships.filter(({ role }) => role === 'hr').map(({ organizationId }) => organizationId)}
          workspaceAccessUnavailable={unavailable}
        />
      ) : (
        <WorkspaceSection
          role="system-admin"
          section={section}
          action={section === 'sample-new-account' ? <BackToUserAccess className="order-first -mb-3 @xl:order-none @xl:mb-0" /> : undefined}
        />
      )}
    </RoleDashboard>
  )
}
