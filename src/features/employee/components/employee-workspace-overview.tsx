import { CalendarDays, Clock3, Wallet } from 'lucide-react'
import { DashboardHeading } from '@/components/dashboard/dashboard-heading'
import { DashboardCards, DashboardMetrics } from '@/components/dashboard/dashboard-overview'
import { getNextWorkspacePayDate, getUpcomingEmployeeLeave } from '@/lib/supabase/workspace-calendar'
import { getWorkspaceEmployee } from '@/lib/supabase/workspace-staff'
import { formatWorkspaceDate, formatWorkspaceRange, shiftHours, workspaceDate, workspaceWeekday } from '@/features/workspace/lib/workspace-calendar'

export async function EmployeeWorkspaceOverview({ organizationId, userId }: { organizationId: string; userId: string }) {
  const today = workspaceDate()
  const base = '/account/workspaces/' + organizationId + '/employee'
  const [staff, leave, pay] = await Promise.all([
    getWorkspaceEmployee(organizationId),
    getUpcomingEmployeeLeave(organizationId, userId, today),
    getNextWorkspacePayDate(organizationId, today),
  ])
  const employee = staff.employee
  const shift = employee?.shifts.find(({ weekday }) => weekday === workspaceWeekday(today))
  const name = employee?.full_name?.trim().split(/\s+/)[0]
  const nextLeave = leave.request

  return (
    <>
      <DashboardHeading eyebrow="Dashboard / Employee" title={name ? 'Welcome back, ' + name + '.' : 'Welcome back.'}
        description="Review your assigned shifts, upcoming leave, and payroll schedule." />
      <div className="tabular-nums">
        <DashboardMetrics stats={[
          ['Today · Asia/Manila', formatWorkspaceDate(today)],
          ['Assigned shift', staff.error ? 'Unavailable' : shift ? shiftHours(shift) : 'No shift assigned'],
          ['Next pay date', pay.error ? 'Unavailable' : pay.date ? formatWorkspaceDate(pay.date) : 'Not scheduled'],
        ]} />
      </div>
      <div className="tabular-nums">
        <DashboardCards cards={[
          { icon: CalendarDays, title: 'Upcoming leave',
            detail: leave.error ? 'Leave requests could not be loaded.' : nextLeave
              ? formatWorkspaceRange(nextLeave.start, nextLeave.end) + ' · ' + nextLeave.status : 'No upcoming leave requests.',
            href: base + '/leave', action: 'View leave' },
          { icon: Clock3, title: 'My schedule', detail: 'See your next week and company holidays.', href: base + '/schedule', action: 'View schedule' },
          { icon: Wallet, title: 'Payroll & payslips', detail: 'See your next pay date and released payslips.', href: base + '/payroll', action: 'View payroll' },
        ]} />
      </div>
    </>
  )
}
