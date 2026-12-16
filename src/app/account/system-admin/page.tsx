import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { DemoRequestNotice } from '@/features/system-admin/components/demo-requests'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { workspaceRoleLabels } from '@/lib/config/roles'

export const metadata: Metadata = { title: `${workspaceRoleLabels['system-admin']} Dashboard` }

export default async function SystemAdminPage() {
  const { user, platformAdmin, memberships } = await getAccountAccess()
  if (!platformAdmin) notFound()

  return (
    <RoleDashboard role="system-admin" accountId={user.id} email={user.email} canSwitch={memberships.length > 0} summary={<DemoRequestNotice />} />
  )
}
