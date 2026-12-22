import { CalendarDays, CheckCircle2, Clock3, Users } from 'lucide-react'
import { DashboardFrame } from '@/components/dashboard/dashboard-frame'
import { LegalLinks } from '@/features/legal/legal-links'
import { DashboardHeading } from '@/components/dashboard/dashboard-heading'
import { DashboardCards, DashboardMetrics } from '@/components/dashboard/dashboard-overview'
import { AccountDashboardSidebar } from '@/components/dashboard/sidebar'
import { signOut } from '@/features/auth/actions'
import { workspaceRoleLabels } from '@/lib/config/roles'
import { getUnreadNotificationCount } from '@/lib/supabase/notifications'
import type { ReactNode } from 'react'

const pending = 'Live data is not available yet.'

const roleDetails = {
  employee: {
    title: 'Welcome back.',
    description: 'Your workday at a glance. Keep momentum without the busywork.',
    metrics: ['Today', 'Leave balance', 'Open tasks'],
    cards: [
      { icon: CalendarDays, title: 'Upcoming leave', detail: pending, section: 'leave', action: 'View leave' },
      { icon: Clock3, title: 'Time this week', detail: pending, section: 'schedule', action: 'View schedule' },
    ],
  },
  hr: {
    title: 'People, moving forward.',
    description: 'A clear view of your team, their time, and what needs attention.',
    metrics: ['Team members', 'Pending requests', 'This month'],
    cards: [
      { icon: Users, title: 'Team pulse', detail: pending, section: 'approval-center?tab=attendance', action: 'Review attendance requests' },
      { icon: CheckCircle2, title: 'Needs your review', detail: pending, section: 'approval-center', action: 'Open approval center' },
    ],
  },
  'system-admin': {
    title: 'The system, clearly governed.',
    description: 'Manage access, permissions, and the controls that keep every JuanT workspace dependable.',
    metrics: ['Active users', 'HR users', 'Open audit items'],
    cards: [{ icon: Users, title: 'User access', detail: pending, section: 'users', action: 'View user access' }],
  },
}

export async function RoleDashboard({ role, accountId, email, organizationId, canSwitch, summary, children }: {
  role: keyof typeof roleDetails
  accountId: string
  email?: string
  organizationId?: string
  canSwitch: boolean
  summary?: ReactNode
  children?: ReactNode
}) {
  const { title, description, metrics, cards } = roleDetails[role]
  const label = workspaceRoleLabels[role]
  const dashboardHref = role === 'system-admin' ? '/account/system-admin' : `/account/workspaces/${organizationId}/${role}`
  const unreadNotifications = role === 'employee' && organizationId
    ? (await getUnreadNotificationCount(organizationId, accountId)) ?? 0
    : undefined

  return (
    <DashboardFrame navigation={
      <AccountDashboardSidebar
        role={role}
        dashboardHref={dashboardHref}
        accountId={accountId}
        accountLabel={email ?? label}
        organizationId={organizationId}
        unreadNotifications={unreadNotifications}
        canSwitch={canSwitch}
        logoutAction={signOut}
      />
    }>
      {children ?? <>
        <DashboardHeading eyebrow={`Dashboard / ${label}`} title={title} description={description} />
        <DashboardMetrics stats={metrics.map((metric) => [metric, 'Unavailable'])} />
        {summary}
        <DashboardCards cards={cards.map(({ section, ...card }) => ({ ...card, href: `${dashboardHref}/${section}` }))} />
      </>}
      <footer className="border-t border-[#111111]/15 pt-2"><LegalLinks /></footer>
    </DashboardFrame>
  )
}
