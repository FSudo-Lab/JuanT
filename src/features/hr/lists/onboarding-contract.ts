import { isRealDate, type HrListItem } from './contract'

// J-55 Complete onboarding form rules and Onboarding summary stats. Kept free of server and React
// imports so they can be unit tested directly.

export const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
/** Weekday numbers 1 (Monday) to 7 (Sunday), matching workspace_employee_shifts. */
export const schedulePresets = [
  { label: 'Mon–Fri', days: [1, 2, 3, 4, 5] },
  { label: 'Mon–Sat', days: [1, 2, 3, 4, 5, 6] },
  { label: 'All week', days: [1, 2, 3, 4, 5, 6, 7] },
] as const
export const defaultShift = { start: '08:00', end: '17:00' }

export type CompleteOnboardingInput = {
  employeeNumber: string
  companyEmail: string
  weekdays: number[]
  start: string | null
  end: string | null
}
export type CompleteOnboardingErrors = Partial<Record<'employeeNumber' | 'companyEmail' | 'schedule', string>>

const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export function readCompleteOnboarding(get: (name: string) => unknown, getAll: (name: string) => unknown[]) {
  const text = (name: string) => {
    const value = get(name)
    return typeof value === 'string' ? value.trim() : ''
  }
  const errors: CompleteOnboardingErrors = {}
  const employeeNumber = text('employeeNumber')
  const companyEmail = text('companyEmail').toLowerCase()
  const days = [...new Set(getAll('weekday').map(String))]
  const start = text('start')
  const end = text('end')

  if (!employeeNumber) errors.employeeNumber = 'Enter the employee number.'
  else if (employeeNumber.length > 64) errors.employeeNumber = 'Use 64 characters or fewer.'
  if (!companyEmail) errors.companyEmail = 'Enter the company email.'
  else if (companyEmail.length > 254 || !emailPattern.test(companyEmail) || companyEmail.endsWith('@juant.demo')) {
    errors.companyEmail = 'Enter a valid company email address.'
  }
  if (days.some((day) => !/^[1-7]$/.test(day))) errors.schedule = 'Choose valid work days.'
  else if (days.length && (!timePattern.test(start) || !timePattern.test(end) || start === end)) {
    errors.schedule = 'Enter two different shift times for the chosen work days.'
  }

  if (Object.keys(errors).length) return { errors }
  const weekdays = days.map(Number).sort((a, b) => a - b)
  return { input: { employeeNumber, companyEmail, weekdays, start: weekdays.length ? start : null, end: weekdays.length ? end : null } satisfies CompleteOnboardingInput }
}

// ---- Summary stats -------------------------------------------------------------------------------

const dayMs = 24 * 60 * 60_000
const dayNumber = (date: string) => Date.parse(date + 'T00:00:00Z') / dayMs

/** The Philippine date a new hire entered Onboarding: the saved Not started date, else when the row was created. */
function enteredOn(item: HrListItem, toWorkspaceDate: (timestamp: string) => string) {
  const timestamp = item.statusDates['Not started'] ?? item.createdAt
  return Number.isNaN(Date.parse(timestamp)) ? null : toWorkspaceDate(timestamp)
}

export function onboardingInsights(items: readonly HrListItem[], today: string, toWorkspaceDate: (timestamp: string) => string) {
  const month = today.slice(0, 7)
  const inOnboarding = items.filter((item) => item.status === 'Not started' || item.status === 'In progress').length
  const completedDates = items.flatMap((item) => {
    const completedAt = item.statusDates.Completed
    if (item.status !== 'Completed' || !completedAt || Number.isNaN(Date.parse(completedAt))) return []
    return [{ item, completed: toWorkspaceDate(completedAt) }]
  })
  const completedThisMonth = completedDates.filter(({ completed }) => completed.startsWith(month)).length
  const durations = completedDates.flatMap(({ item, completed }) => {
    const entered = enteredOn(item, toWorkspaceDate)
    return entered && isRealDate(entered) ? [Math.max(0, dayNumber(completed) - dayNumber(entered))] : []
  })
  const averageDaysToComplete = durations.length
    ? Math.round((durations.reduce((sum, days) => sum + days, 0) / durations.length) * 10) / 10
    : null
  const newThisMonth = items.filter((item) => enteredOn(item, toWorkspaceDate)?.startsWith(month)).length
  return { inOnboarding, completedThisMonth, averageDaysToComplete, completedCount: durations.length, newThisMonth }
}
