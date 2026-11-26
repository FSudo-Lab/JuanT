import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'

export default async function WorkspacePage({ params }: { params: Promise<{ organizationId: string; role: string }> }) {
  const { organizationId, role } = await params
  const { user, memberships, platformAdmin } = await getAccountAccess()
  const membership = memberships.find((item) => item.organizationId === organizationId && item.role === role)
  if (!membership) notFound()

  return (
    <RoleDashboard role={membership.role} email={user.email} organizationId={membership.organizationId} canSwitch={platformAdmin || memberships.length > 1} />
  )
}
