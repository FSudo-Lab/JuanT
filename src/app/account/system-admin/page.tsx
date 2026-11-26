import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'

export default async function SystemAdminPage() {
  const { user, platformAdmin, memberships } = await getAccountAccess()
  if (!platformAdmin) notFound()

  return (
    <RoleDashboard role="system-admin" email={user.email} canSwitch={memberships.length > 0} />
  )
}
