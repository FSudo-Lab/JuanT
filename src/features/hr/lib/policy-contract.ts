export const leaveTypes = ['Vacation', 'Sick', 'Emergency', 'Maternity', 'Paternity', 'Bereavement', 'Unpaid', 'Other'] as const
export type LeaveType = typeof leaveTypes[number]
export type LeaveDocumentRule = { enabled: boolean; minimumDays: number }
export type LeaveDocumentRules = Partial<Record<LeaveType, LeaveDocumentRule>>

export function leaveDocumentRule(rules: LeaveDocumentRules | undefined, label: string): LeaveDocumentRule {
  const type = leaveTypes.find(type => type.toLowerCase() === label.trim().toLowerCase()) ?? 'Other'
  return rules?.[type] ?? { enabled: false, minimumDays: 1 }
}

export const policyCategories = ['Attendance', 'Leave', 'Overtime', 'Payroll', 'Other'] as const
export type PolicyRule = { id: string; name: string; category: typeof policyCategories[number]; value: string; enabled: boolean }
export type CompanyHoliday = { id: string; name: string; date: string }
export type CompanyPolicies = {
  country: string; region: string; timeZone: string
  countingMethod: 'working_days' | 'calendar_days'; workingDays: number[]; excludeHolidays: boolean
  rules: PolicyRule[]; holidays: CompanyHoliday[]; leaveDocuments?: LeaveDocumentRules
}
export type PolicySnapshot = { revision: number; settings: CompanyPolicies; updated_at: string | null }
export type PolicyState = { message: string; errors?: Record<string, string>; snapshot?: PolicySnapshot; conflict?: boolean }
export const policyUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Blank company details require an explicit HR choice; these are unsaved form suggestions.
export function emptyPolicies(): CompanyPolicies {
  return { country: '', region: '', timeZone: '', countingMethod: 'working_days', workingDays: [1, 2, 3, 4, 5], excludeHolidays: true, rules: [], holidays: [] }
}

export function isCalendarDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1900-01-01' && value <= '9999-12-31' &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}

export function validatePolicies(input: unknown): { settings?: CompanyPolicies; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: { settings: 'Enter valid policy settings.' } }
  const raw = input as Record<string, unknown>
  const text = (value: unknown, key: string, max: number, optional = false) => {
    const normalized = typeof value === 'string' ? value.trim() : ''
    if ((!normalized && !optional) || normalized.length > max || typeof value !== 'string') errors[key] = `Enter ${optional ? 'up to' : 'between 1 and'} ${max} characters.`
    return normalized
  }
  const country = text(raw.country, 'country', 100)
  const region = text(raw.region, 'region', 100, true)
  let timeZone = text(raw.timeZone, 'timeZone', 100)
  try { timeZone = new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone } catch { errors.timeZone = 'Choose a valid time zone.' }
  if (typeof raw.countingMethod !== 'string' || !['working_days', 'calendar_days'].includes(raw.countingMethod)) errors.countingMethod = 'Choose how leave days are counted.'
  const workingDays = Array.isArray(raw.workingDays) ? raw.workingDays : []
  if (!Array.isArray(raw.workingDays) || workingDays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || new Set(workingDays).size !== workingDays.length || workingDays.length === 0) errors.workingDays = 'Select at least one unique company working day.'
  if (typeof raw.excludeHolidays !== 'boolean') errors.excludeHolidays = 'Choose whether to exclude holidays.'
  if (!Array.isArray(raw.rules) || raw.rules.length > 100) errors.rules = 'Use at most 100 policy rules.'
  if (!Array.isArray(raw.holidays) || raw.holidays.length > 500) errors.holidays = 'Use at most 500 holidays.'
  const ids = new Set<string>(), names = new Set<string>(), dates = new Set<string>()
  const id = (value: unknown, key: string) => {
    if (typeof value !== 'string' || !policyUuid.test(value) || ids.has(value.toLowerCase())) errors[key] = 'Each entry must have a unique valid ID. Remove and add this entry again.'
    const normalized = typeof value === 'string' ? value.toLowerCase() : ''
    ids.add(normalized)
    return normalized
  }
  const rules = (Array.isArray(raw.rules) ? raw.rules.slice(0, 100) : []).map((item, index) => {
    const rule = item && typeof item === 'object' ? item : {}
    const key = `rules.${index}`
    const name = text(rule.name, `${key}.name`, 100)
    if (names.has(name.toLowerCase())) errors[`${key}.name`] = 'Use a different policy name.'
    names.add(name.toLowerCase())
    if (!policyCategories.includes(rule.category)) errors[`${key}.category`] = 'Choose a listed category.'
    if (typeof rule.enabled !== 'boolean') errors[`${key}.enabled`] = 'Choose Enabled or Disabled.'
    return { id: id(rule.id, `${key}.id`), name, category: rule.category, value: text(rule.value, `${key}.value`, 2000), enabled: rule.enabled } as PolicyRule
  })
  const holidays = (Array.isArray(raw.holidays) ? raw.holidays.slice(0, 500) : []).map((item, index) => {
    const holiday = item && typeof item === 'object' ? item : {}
    const key = `holidays.${index}`
    // Recurring dates use MM-DD. Validate against a leap year to allow February 29.
    const recurring = typeof holiday.date === 'string' && /^\d{2}-\d{2}$/.test(holiday.date)
    if (!isCalendarDate(recurring ? `2000-${holiday.date}` : holiday.date)) errors[`${key}.date`] = 'Enter a valid holiday date.'
    else if (dates.has(holiday.date)) errors[`${key}.date`] = 'A holiday already exists on this date.'
    dates.add(holiday.date)
    return { id: id(holiday.id, `${key}.id`), name: text(holiday.name, `${key}.name`, 100), date: holiday.date } as CompanyHoliday
  })
  const leaveDocuments: LeaveDocumentRules = {}
  if (raw.leaveDocuments !== undefined) {
    if (!raw.leaveDocuments || typeof raw.leaveDocuments !== 'object' || Array.isArray(raw.leaveDocuments)) {
      errors.leaveDocuments = 'Enter valid supporting document rules.'
    } else {
      for (const [type, rule] of Object.entries(raw.leaveDocuments)) {
        if (!leaveTypes.includes(type as LeaveType) || !rule || typeof rule !== 'object' ||
          typeof rule.enabled !== 'boolean' || !Number.isInteger(rule.minimumDays) || rule.minimumDays < 1 || rule.minimumDays > 3661) {
          errors[`leaveDocuments.${type}`] = 'Choose a valid leave type and a minimum of 1 to 3661 whole days.'
        } else {
          leaveDocuments[type as LeaveType] = { enabled: rule.enabled, minimumDays: rule.minimumDays }
        }
      }
    }
  }
  if (Object.keys(errors).length) return { errors }
  return { errors, settings: { country, region, timeZone, countingMethod: raw.countingMethod as CompanyPolicies['countingMethod'], workingDays: [...workingDays].sort(), excludeHolidays: raw.excludeHolidays as boolean, rules, holidays, ...(raw.leaveDocuments === undefined ? {} : { leaveDocuments }) } }
}

// J-13 will call this with a saved snapshot and preserve the revision/days on submission.
export function countLeaveDays(start: string, end: string, settings: CompanyPolicies, assignedWeekdays: readonly number[] = []): number {
  if (!isCalendarDate(start) || !isCalendarDate(end) || end < start) throw new Error('Choose a valid date range.')
  const holidays = new Set(settings.holidays.map(holiday => holiday.date))
  const first = Date.parse(start), last = Date.parse(end), dayMs = 86400000
  if ((last - first) / dayMs > 3660) throw new Error('Choose a date range of at most ten years.')
  const workingDays = assignedWeekdays.length ? assignedWeekdays.map(day => day % 7) : settings.workingDays
  let days = 0
  for (let timestamp = first; timestamp <= last; timestamp += dayMs) {
    const date = new Date(timestamp)
    if (settings.countingMethod === 'working_days' && !workingDays.includes(date.getUTCDay())) continue
    const isoDate = date.toISOString().slice(0, 10)
    if (settings.excludeHolidays && (holidays.has(isoDate) || holidays.has(isoDate.slice(5)))) continue
    days++
  }
  return days
}
