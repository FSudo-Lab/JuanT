import type { HrListConfig, HrListMove } from './config'

// Validation shared by the server actions and the table. Kept free of server and React imports
// so it can be unit tested directly.

export type HrListItem = {
  id: string
  status: string
  fields: Record<string, string>
  createdAt: string
  /** When each status was first reached (J-54), for example { Hired: '2026-12-22T…' }. */
  statusDates: Record<string, string>
}
export type FieldErrors = Record<string, string>
export type HrListDepartment = { id: string; name: string }
/** Extra facts the Add form needs: the workspace's active departments and today's Manila date. */
export type HrListContext = { departments?: readonly HrListDepartment[]; today?: string }

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
export const defaultFieldLength = 150

export function isRealDate(value: string) {
  if (!datePattern.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** Read and validate the Add form. Only the fields declared for the page are kept. */
export function readHrListFields(config: HrListConfig, get: (name: string) => unknown, context: HrListContext = {}) {
  const fields: Record<string, string> = {}
  const errors: FieldErrors = {}
  const text = (name: string) => {
    const raw = get(name)
    return typeof raw === 'string' ? raw.trim() : ''
  }
  for (const field of config.add.fields) {
    const value = text(field.name)
    const limit = field.maxLength ?? defaultFieldLength
    if (!value) {
      if (field.required) errors[field.name] = (field.type === 'select' || field.type === 'department' ? 'Choose ' : 'Enter ') + field.label.toLowerCase() + '.'
      continue
    }
    if (value.length > limit) errors[field.name] = field.label + ' must be ' + limit + ' characters or fewer.'
    else if (field.type === 'date' && !isRealDate(value)) errors[field.name] = 'Choose a valid date.'
    else if (field.type === 'date' && field.notFuture && context.today && value > context.today) errors[field.name] = field.label + ' cannot be in the future.'
    else if (field.type === 'email' && !emailPattern.test(value)) errors[field.name] = 'Enter a valid email address.'
    else if (field.type === 'department' && !context.departments?.some((department) => department.id === value)) {
      errors[field.name] = 'Choose an active department.'
    } else if (field.type === 'select' && !field.options?.includes(value)) errors[field.name] = 'Choose one of the listed options.'
    else {
      fields[field.name] = value
      if (field.other && value === field.other.value) {
        const other = text(field.other.name)
        if (!other) errors[field.other.name] = field.other.requiredMessage
        else if (other.length > defaultFieldLength) errors[field.other.name] = 'Use ' + defaultFieldLength + ' characters or fewer.'
        else fields[field.other.name] = other
      }
    }
  }
  return Object.keys(errors).length ? { errors } : { fields }
}

/** The configured move from one status to another, if that move is allowed. */
export function findHrListMove(config: HrListConfig, from: string, to: string): HrListMove | undefined {
  return config.moves.find((move) => move.to === to && move.from.includes(from) && from !== to)
}

/** Status buttons to show for a row in its current status. */
export function movesForStatus(config: HrListConfig, status: string) {
  return config.moves.filter((move) => move.from.includes(status) && move.to !== status)
}

export function formatListDate(value: string) {
  return new Date(value + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

/**
 * Display text for a column. Dates show as "Dec 28, 2026"; departments show their current name;
 * a select answered with its "Others" value shows the typed text; empty values show an em dash.
 */
export function displayHrListValue(
  config: HrListConfig, key: string, fields: Record<string, string>, departmentNames?: ReadonlyMap<string, string>,
) {
  const value = fields[key]
  if (!value) return '—'
  const field = config.add.fields.find((item) => item.name === key)
  if (field?.type === 'date' && isRealDate(value)) return formatListDate(value)
  if (field?.type === 'department') return departmentNames?.get(value) ?? 'Unknown department'
  if (field?.other && value === field.other.value) return fields[field.other.name] || value
  return value
}

/** Text the search box matches: everything shown in the row's columns. */
export function hrListSearchText(config: HrListConfig, item: HrListItem, departmentNames?: ReadonlyMap<string, string>) {
  return config.columns.map((column) => displayHrListValue(config, column.key, item.fields, departmentNames)).join(' ').toLowerCase()
}

function stringRecord(value: unknown) {
  const record: Record<string, string> = {}
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, entry] of Object.entries(value)) if (typeof entry === 'string') record[key] = entry
  }
  return record
}

/** Turn a saved database row into the shape the table uses, dropping anything malformed. */
export function toHrListItem(row: unknown): HrListItem | null {
  if (!row || typeof row !== 'object') return null
  const { id, status, fields, created_at: createdAt, status_dates: statusDates } = row as Record<string, unknown>
  if (typeof id !== 'string' || typeof status !== 'string' || typeof createdAt !== 'string') return null
  return { id, status, fields: stringRecord(fields), createdAt, statusDates: stringRecord(statusDates) }
}
