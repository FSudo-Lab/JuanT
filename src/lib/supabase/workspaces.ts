import { redirect } from 'next/navigation'
import { createClient } from './server'

export async function getAccountAccess() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/signin')

  const [workspaceAccess, platformAccess] = await Promise.all([
    supabase.from('organization_memberships')
      .select('organization_id, workspace_role')
      .eq('user_id', user.id)
      .eq('state', 'Active')
      .order('organization_id'),
    supabase.from('platform_administrators')
      .select('user_id')
      .eq('user_id', user.id)
      .eq('active', true)
      .maybeSingle(),
  ])

  const memberships = (workspaceAccess.data ?? []).flatMap(({ organization_id, workspace_role }) => {
    if (workspace_role !== 'Employee' && workspace_role !== 'HR') return []
    const role = workspace_role === 'HR' ? 'hr' : 'employee'
    return [{ organizationId: organization_id, role } as const]
  })

  return {
    user,
    memberships,
    platformAdmin: Boolean(platformAccess.data && !platformAccess.error),
    unavailable: Boolean(workspaceAccess.error || platformAccess.error),
  }
}
