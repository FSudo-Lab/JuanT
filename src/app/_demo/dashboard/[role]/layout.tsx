import type { ReactNode } from 'react'
import { ConfirmProvider } from '@/components/dashboard/confirm-dialog'
import { DashboardNavigation } from '@/components/dashboard/sidebar'
import { DashboardFrame } from '@/components/dashboard/dashboard-frame'
import { resolveRole } from '@/lib/config/roles'
import { demoDate, formatDemoDate } from '@/lib/demo/scenario'

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ role: string }> }) {
  const { role: requestedRole } = await params
  const role = resolveRole(requestedRole)

  return (
    <ConfirmProvider>
      <DashboardFrame navigation={<DashboardNavigation role={role} />}>
        <p className="text-sm font-semibold text-[#3159ff]">Demo workspace · Sample data as of <time dateTime={demoDate}>{formatDemoDate(demoDate, { month: 'long', day: 'numeric', year: 'numeric' })}</time> · Asia/Manila</p>
        {children}
      </DashboardFrame>
    </ConfirmProvider>
  )
}
