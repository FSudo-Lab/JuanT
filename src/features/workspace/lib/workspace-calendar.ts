export const workspaceTimeZone = 'Asia/Manila'

const manilaDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: workspaceTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
})
const dateLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric',
})
const dateTimeLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: workspaceTimeZone, dateStyle: 'medium', timeStyle: 'short',
})
const manilaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: workspaceTimeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function workspaceDate(instant = new Date()) {
  return manilaDate.format(instant)
}

export function nextWorkspaceDate(now = new Date()) {
  return workspaceDate(new Date(now.getTime() + 24 * 60 * 60_000))
}

export function proposedShiftMinimums(start: string | undefined, now = new Date()) {
  const tomorrow = nextWorkspaceDate(now)
  const firstAllowedTime = Date.parse(`${tomorrow}T00:00+08:00`)
  const minimum = (instant: Date) => `${workspaceDate(instant)}T${manilaTime.format(instant)}`
  const startTime = start ? Date.parse(`${start}+08:00`) : NaN
  return {
    start: `${tomorrow}T00:00`,
    end: startTime >= firstAllowedTime ? minimum(new Date(startTime + 60_000)) : `${tomorrow}T00:00`,
  }
}

function civilDate(date: string) {
  return new Date(date + 'T00:00:00Z')
}

export function formatWorkspaceDate(date: string) {
  return dateLabel.format(civilDate(date))
}

export function formatWorkspaceRange(start: string, end: string) {
  return dateLabel.formatRange(civilDate(start), civilDate(end))
}

export function formatWorkspaceTimestamp(timestamp: string) {
  return dateTimeLabel.format(new Date(timestamp))
}

export function workspaceWeekday(date: string) {
  return civilDate(date).getUTCDay() || 7
}

export function nextWorkspaceWeek(today: string) {
  const first = civilDate(today)
  first.setUTCDate(first.getUTCDate() + 8 - workspaceWeekday(today))
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(first)
    day.setUTCDate(day.getUTCDate() + index)
    return day.toISOString().slice(0, 10)
  })
}

export type WorkspaceShift = { weekday: number; start: string; end: string }

export function shiftHours(shift: WorkspaceShift) {
  return shift.start + '–' + shift.end + (shift.end < shift.start ? ' (+1 day)' : '')
}

export function assignedShiftOn(shifts: WorkspaceShift[] | null, date: string, firstDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < firstDate) return undefined
  return shifts?.find(shift => shift.weekday === workspaceWeekday(date))
}

export function upcomingWorkspaceHolidays(holidays: { id: string; name: string; date: string }[], today: string) {
  const year = Number(today.slice(0, 4))
  return holidays.flatMap(({ id, name, date }) => {
    const recurring = date.length === 5
    const candidates = recurring ? [year, year + 1, year + 2, year + 3, year + 4].map((value) => value + '-' + date) : [date]
    const next = candidates.find((value) => {
      const day = civilDate(value)
      return value >= today && Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value
    })
    return next ? [{ id, name, date: next }] : []
  }).sort((a, b) => a.date.localeCompare(b.date))
}
