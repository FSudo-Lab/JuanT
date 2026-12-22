import { isRealDate, type HrListItem } from './contract'

// Recruitment summary stats and pipeline chart (J-54), computed from saved candidate rows.
// Dates are Philippine calendar dates ('YYYY-MM-DD'); `toWorkspaceDate` converts a saved timestamp.

export const recruitmentStages = ['Screening', 'Interview', 'Offer', 'Hired', 'Rejected'] as const

const dayMs = 24 * 60 * 60_000
const dayNumber = (date: string) => Date.parse(date + 'T00:00:00Z') / dayMs

export function recruitmentInsights(items: readonly HrListItem[], today: string, toWorkspaceDate: (timestamp: string) => string) {
  const todayNumber = dayNumber(today)
  const applied = (item: HrListItem) => (isRealDate(item.fields.applied ?? '') ? item.fields.applied : null)

  const newThisWeek = items.filter((item) => {
    const date = applied(item)
    if (!date) return false
    const age = todayNumber - dayNumber(date)
    return age >= 0 && age <= 6
  }).length

  const active = items.filter((item) => item.status !== 'Hired' && item.status !== 'Rejected').length
  const inInterview = items.filter((item) => item.status === 'Interview').length

  const hireDays = items.flatMap((item) => {
    const date = applied(item)
    const hiredAt = item.statusDates.Hired
    if (item.status !== 'Hired' || !date || !hiredAt || Number.isNaN(Date.parse(hiredAt))) return []
    return [Math.max(0, dayNumber(toWorkspaceDate(hiredAt)) - dayNumber(date))]
  })
  const averageDaysToHire = hireDays.length
    ? Math.round((hireDays.reduce((sum, days) => sum + days, 0) / hireDays.length) * 10) / 10
    : null

  const pipeline = recruitmentStages.map((stage) => ({ label: stage, value: items.filter((item) => item.status === stage).length }))

  return { newThisWeek, active, inInterview, averageDaysToHire, hiredCount: hireDays.length, pipeline }
}

export function formatDays(days: number | null) {
  if (days === null) return 'No hires yet'
  return (Number.isInteger(days) ? String(days) : days.toFixed(1)) + (days === 1 ? ' day' : ' days')
}
