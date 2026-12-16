import { CalendarDays, CheckCircle2, Clock3, Users } from 'lucide-react'
import { DashboardInsightsChart } from '@/features/employee/components/dashboard-insights-chart'
import { DemoEmployeeMetrics } from '@/features/employee/components/demo-employee-schedule'
import { demoLeaveDates, getUpcomingDemoLeave } from '@/lib/demo/employee-data'
import { demoCalendar, formatDemoDateRange } from '@/lib/demo/scenario'
import { demoEmployee } from '@/lib/demo/team-roster'
import { CardViewDashboard } from '@/components/dashboard/card-view-dashboard'
import { DashboardHeading } from '@/components/dashboard/dashboard-heading'
import { DashboardCards, DashboardMetrics } from '@/components/dashboard/dashboard-overview'
import { resolveRole } from '@/lib/config/roles'
import type { Metadata } from 'next'

export async function generateMetadata({ params }: { params: Promise<{ role: string }> }): Promise<Metadata> {
  const { role } = await params
  const title = role === 'system-admin' ? 'Admin' : role === 'hr' ? 'HR' : 'Dashboard'
  return { title }
}

const upcomingLeave = getUpcomingDemoLeave()
const { nextWeek } = demoCalendar

const dashboardData = {
  employee: {
    title: 'Good morning, ' + demoEmployee.name.split(' ')[0] + '.',
    description: 'Your workday at a glance. Keep momentum without the busywork.',
    cards: [
      { icon: CalendarDays, title: 'Upcoming leave', detail: upcomingLeave
        ? upcomingLeave.type + ' · ' + demoLeaveDates(upcomingLeave) + ' · ' + upcomingLeave.status
        : 'No upcoming leave', action: 'View leave', href: '/demo/dashboard/employee/leave' },
      { icon: Clock3, title: 'Next week', detail: formatDemoDateRange(nextWeek[0], nextWeek[nextWeek.length - 1]), action: 'View schedule', href: '/demo/dashboard/employee/schedule' },
    ],
  },
  hr: {
    title: 'People, moving forward.',
    description: 'A clear view of your team, their time, and what needs attention.',
    stats: [['Team members', '48'], ['Pending requests', '07'], ['This month', '92%']],
    cards: [
      { icon: Users, title: 'Team pulse', detail: '42 of 48 people checked in today', action: 'View attendance', href: '/demo/dashboard/hr/approval-center' },
      { icon: CheckCircle2, title: 'Needs your review', detail: '8 leave, overtime, and attendance requests', action: 'Open approval center', href: '/demo/dashboard/hr/approval-center' },
    ],
  },
  'system-admin': {
    title: 'The system, clearly governed.',
    description: 'Manage access, permissions, and the controls that keep every JuanT workspace dependable.',
    stats: [['Active users', '72'], ['HR users', '03'], ['Open audit items', '03']],
    cards: [
      { icon: Users, title: 'User access', detail: '72 active users across 3 workspace roles', action: 'Manage users', href: '/demo/dashboard/system-admin/users' },
    ],
  },
} as const

export default async function DashboardPage({ params }: { params: Promise<{ role: string }> }) {
  const { role: requestedRole } = await params
  const role = resolveRole(requestedRole)
  const data = dashboardData[role]

  return (
    <CardViewDashboard role={role}>
      <>
      <DashboardHeading eyebrow={`Dashboard / ${role}`} title={data.title} description={data.description} />
      {role === 'employee' ? <DemoEmployeeMetrics /> : <DashboardMetrics stats={dashboardData[role].stats} />}
      {role === 'employee' && <DashboardInsightsChart />}
      <DashboardCards cards={data.cards} />
      </>
    </CardViewDashboard>
  )
}
