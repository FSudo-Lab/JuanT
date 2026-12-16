'use client'

import { DashboardMetrics } from '@/components/dashboard/dashboard-overview'
import { Panel, StatGrid, StatusBadge } from '@/components/dashboard/primitives'
import { leaveBalances } from '@/lib/demo/employee-data'
import { demoCalendar, demoDate, demoWeekday, formatDemoDate, formatDemoDateRange } from '@/lib/demo/scenario'
import { useDemoSchedules } from '@/lib/demo/schedule-overrides'
import { dayKeys, dayLabels, demoEmployee, hoursLabel, shiftLabel, workingDaysLabel } from '@/lib/demo/team-roster'

export function DemoEmployeeMetrics() {
  const schedules = useDemoSchedules()
  const schedule = schedules[demoEmployee.id] ?? demoEmployee.schedule
  const day = schedule.days[dayKeys[demoWeekday(demoDate)]]
  const vacation = leaveBalances.find(({ type }) => type === 'Vacation leave')

  return <DashboardMetrics stats={[
    ['Today · ' + formatDemoDate(demoDate), demoCalendar.upcomingHolidays[0]?.date === demoDate ? 'Holiday' : shiftLabel(day)],
    ['Vacation leave balance', vacation ? (vacation.total - vacation.used) + ' days' : '—'],
    ['Open tasks', '06'],
  ]} />
}

export function DemoEmployeeSchedule() {
  const schedules = useDemoSchedules()
  const schedule = schedules[demoEmployee.id] ?? demoEmployee.schedule
  const { nextWeek, upcomingHolidays } = demoCalendar
  const nextHoliday = upcomingHolidays[0]
  const remoteDays = demoEmployee.remoteDays ?? []
  const working = dayKeys.filter((key) => schedule.days[key].working)
  const remote = working.filter((key) => remoteDays.includes(key)).length
  const onsite = working.length - remote

  return (
    <>
      <StatGrid label="Schedule summary" stats={[
        { label: 'Shift', value: hoursLabel(schedule), hint: workingDaysLabel(schedule) },
        { label: 'Work arrangement', value: remote && onsite ? 'Hybrid' : remote ? 'Remote' : onsite ? 'Onsite' : 'No working days',
          hint: working.length ? onsite + ' onsite · ' + remote + ' remote' : undefined },
        { label: 'Next holiday', value: nextHoliday ? formatDemoDate(nextHoliday.date) : 'No upcoming holidays', hint: nextHoliday?.name },
      ]} />
      <Panel title="Next week" description={formatDemoDateRange(nextWeek[0], nextWeek[nextWeek.length - 1])}>
        <ul className="grid divide-y divide-[#111111]/15 @3xl:grid-cols-7 @3xl:divide-x @3xl:divide-y-0">
          {nextWeek.map((date) => {
            const key = dayKeys[demoWeekday(date)]
            const day = schedule.days[key]
            const holiday = upcomingHolidays.find((item) => item.date === date)
            const arrangement = !day.working || holiday ? 'Off' : remoteDays.includes(key) ? 'Remote' : 'Onsite'
            return (
              <li key={date} className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-4 py-3 @3xl:flex-col @3xl:items-start @3xl:justify-start">
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#111111]/65">{dayLabels[key].short}</p>
                  <time dateTime={date} className="text-sm font-semibold">{formatDemoDate(date)}</time>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2 @3xl:flex-col @3xl:items-start">
                  <p className="text-sm font-semibold">{holiday?.name ?? shiftLabel(day)}</p>
                  <StatusBadge tone={arrangement === 'Onsite' ? 'blue' : arrangement === 'Remote' ? 'dark' : 'neutral'}>{arrangement}</StatusBadge>
                </div>
              </li>
            )
          })}
        </ul>
      </Panel>
      <Panel title="Upcoming holidays" description="Holidays in the demo scenario">
        {upcomingHolidays.length ? (
          <ul className="divide-y divide-[#111111]/15">
            {upcomingHolidays.map(({ date, name, type }) => (
              <li key={date} className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-4 py-3 @md:px-6">
                <div>
                  <p className="font-semibold">{name}</p>
                  <time dateTime={date} className="text-sm text-[#111111]/70">{formatDemoDate(date, { weekday: 'short', month: 'short', day: 'numeric' })}</time>
                </div>
                <StatusBadge tone={type === 'Regular holiday' ? 'blue' : 'neutral'}>{type}</StatusBadge>
              </li>
            ))}
          </ul>
        ) : <p className="p-4 text-sm">No upcoming holidays in this scenario.</p>}
      </Panel>
    </>
  )
}
