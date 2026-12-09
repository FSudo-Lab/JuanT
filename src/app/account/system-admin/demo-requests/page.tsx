import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DemoRequests } from '@/features/system-admin/components/demo-requests'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { getAccountAccess } from '@/lib/supabase/workspaces'

export const metadata: Metadata = { title: 'Demo requests' }

export default async function DemoRequestsPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const { platformAdmin, user, memberships } = await getAccountAccess()
  if (!platformAdmin) notFound()

  const { page: requestedPage } = await searchParams
  const page = typeof requestedPage === 'string' && /^\d{1,5}$/.test(requestedPage) ? Math.max(1, Number(requestedPage)) : 1

  return (
    <RoleDashboard role="system-admin" accountId={user.id} email={user.email} canSwitch={memberships.length > 0}>
      <DemoRequests page={page} />
    </RoleDashboard>
  )
}
