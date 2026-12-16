import { PageIntro, Panel, StatGrid, StatusBadge } from '@/components/dashboard/primitives'
import { getCompanyPolicies } from '@/lib/supabase/company-policies'
import { getWorkspaceEmployee } from '@/lib/supabase/workspace-staff'
import { formatWorkspaceDate, formatWorkspaceRange, nextWorkspaceWeek, shiftHours, upcomingWorkspaceHolidays, workspaceDate, workspaceWeekday } from '@/features/workspace/lib/workspace-calendar'

const weekdayLabel = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export async function EmployeeWorkspaceSchedule({ organizationId }: { organizationId: string }) {
  const today = workspaceDate()
  const week = nextWorkspaceWeek(today)
  const [staff, policy] = await Promise.all([getWorkspaceEmployee(organizationId), getCompanyPolicies(organizationId)])
  const holidays = upcomingWorkspaceHolidays(policy.snapshot?.settings.holidays ?? [], today)
  const nextHoliday = holidays[0]
  const shifts = staff.employee?.shifts ?? []
  const todayShift = shifts.find((item) => item.weekday === workspaceWeekday(today))

  return (
    <div className="flex min-w-0 flex-col gap-5 tabular-nums sm:gap-7">
      <PageIntro eyebrow="Workspace / My Schedule" title="My schedule" description="Assigned shifts and upcoming company holidays." />
      <div className="tabular-nums">
        <StatGrid label="Schedule summary" stats={[
          { label: 'Today’s shift', value: staff.error ? 'Unavailable' : todayShift ? shiftHours(todayShift) : 'No shift assigned', hint: formatWorkspaceDate(today) },
          { label: 'Scheduled days', value: staff.error ? 'Unavailable' : String(shifts.length), hint: 'Per week · Asia/Manila' },
          { label: 'Next holiday', value: policy.error ? 'Unavailable' : nextHoliday ? formatWorkspaceDate(nextHoliday.date) : 'None scheduled', hint: nextHoliday?.name },
        ]} />
      </div>
      <Panel title="Next week" description={formatWorkspaceRange(week[0], week[6]) + ' · Asia/Manila'}>
        {staff.error ? <p className="p-4 text-sm" role="status">Your schedule could not be loaded. Ask HR to verify workspace setup.</p> : (
          <ul className="grid divide-y divide-[#111111]/15 @3xl:grid-cols-7 @3xl:divide-x @3xl:divide-y-0">
            {week.map((date) => {
              const day = workspaceWeekday(date)
              const shift = shifts.find((item) => item.weekday === day)
              const holiday = holidays.find((item) => item.date === date)
              return (
                <li key={date} className="flex min-w-0 flex-wrap items-center justify-between gap-3 p-4 @3xl:flex-col @3xl:items-start @3xl:justify-start">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#111111]/60">{weekdayLabel[day - 1]}</p>
                    <time dateTime={date} className="text-sm font-semibold tabular-nums">{date.slice(-2)}</time>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold tabular-nums">{shift ? shiftHours(shift) : 'No shift'}</p>
                    {holiday && <StatusBadge tone="blue">Holiday</StatusBadge>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
      <Panel title="Upcoming holidays" description="From the company calendar in HR Settings">
        {policy.error ? <p role="status" className="p-4 text-sm">The company holiday calendar could not be loaded.</p>
          : holidays.length ? (
            <ul className="divide-y divide-[#111111]/15">
              {holidays.slice(0, 8).map(({ id, date, name }) => (
                <li key={id} className="flex min-w-0 flex-wrap justify-between gap-2 px-4 py-3 @lg:px-6">
                  <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{name}</span>
                  <time dateTime={date} className="text-sm tabular-nums">{formatWorkspaceDate(date)}</time>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm">No upcoming holidays are recorded.</p>}
      </Panel>
    </div>
  )
}
