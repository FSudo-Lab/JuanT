import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageIntro } from '@/components/dashboard/primitives'
import { HrAdminInvitationForm } from '@/features/system-admin/components/hr-admin-invitation-form'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { getAccountAccess } from '@/lib/supabase/workspaces'

export const metadata: Metadata = { title: 'User access' }

export default async function UserAccessPage() {
  const { user, platformAdmin, memberships } = await getAccountAccess()
  if (!platformAdmin) notFound()

  return (
    <RoleDashboard role="system-admin" accountId={user.id} email={user.email} canSwitch={memberships.length > 0}>
      <PageIntro eyebrow="Workspace / User access" title="User access" description="" />
      <HrAdminInvitationForm />
    </RoleDashboard>
  )
}
