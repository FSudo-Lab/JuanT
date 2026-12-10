// The prototype takes place on Friday morning, 9 October 2026 in Manila.
export const demoTimeZone = 'Asia/Manila'
export const demoReferenceInstant = '2026-10-09T10:00:00+08:00'
const dateKeyFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: demoTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
})

export function demoDateKey(instant: Date) {
  return dateKeyFormat.format(instant)
}

export const demoDate = demoDateKey(new Date(demoReferenceInstant))

function civilDate(day: string) {
  return new Date(day + 'T00:00:00Z')
}

export function addDemoDays(day: string, count: number) {
  const date = civilDate(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

export function demoWeekday(day: string) {
  return (civilDate(day).getUTCDay() + 6) % 7
}

export function formatDemoDate(day: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return civilDate(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

export function formatDemoDateRange(start: string, end: string) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric',
  })
  return format.formatRange(civilDate(start), civilDate(end))
}

export const demoHolidays = [
  { date: '2026-08-21', name: 'Ninoy Aquino Day', type: 'Special non-working' },
  { date: '2026-08-31', name: 'National Heroes Day', type: 'Regular holiday' },
  { date: '2026-11-01', name: 'All Saints’ Day', type: 'Special non-working' },
  { date: '2026-11-02', name: 'All Souls’ Day', type: 'Special non-working' },
  { date: '2026-11-30', name: 'Bonifacio Day', type: 'Regular holiday' },
  { date: '2026-12-25', name: 'Christmas Day', type: 'Regular holiday' },
]

const payPeriods = [
  { start: '2026-10-01', end: '2026-10-15', payDate: '2026-10-15' },
  { start: '2026-10-16', end: '2026-10-31', payDate: '2026-10-31' },
  { start: '2026-11-01', end: '2026-11-15', payDate: '2026-11-15' },
]

export function getDemoCalendar(reference = demoDate) {
  const nextMonday = addDemoDays(reference, 7 - demoWeekday(reference))
  return {
    nextWeek: Array.from({ length: 7 }, (_, index) => addDemoDays(nextMonday, index)),
    upcomingHolidays: demoHolidays.filter(({ date }) => date >= reference),
    nextPay: payPeriods.find(({ payDate }) => payDate >= reference),
  }
}

export const demoCalendar = getDemoCalendar()
const nextPay = demoCalendar.nextPay
export const demoPayDateLabel = nextPay ? formatDemoDate(nextPay.payDate) : 'No scheduled pay date'
export const demoCutoffLabel = nextPay ? formatDemoDateRange(nextPay.start, nextPay.end) : undefined

export function demoClockInstant(elapsedMs: number) {
  const start = Date.parse(demoReferenceInstant)
  const end = Date.parse(addDemoDays(demoDate, 1) + 'T00:00:00+08:00') - 1
  return new Date(Math.min(start + Math.max(elapsedMs, 0), end))
}

