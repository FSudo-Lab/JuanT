import type { HrListConfig, HrListMove } from './config'

// Validation shared by the server actions and the table. Kept free of server and React imports
// so it can be unit tested directly.

export type HrListItem = { id: string; status: string; fields: Record<string, string>; createdAt: string }
export type FieldErrors = Record<string, string>

const datePattern = /^\d{4}-\d{2}-\d{2}$/
export const defaultFieldLength = 150

function isRealDate(value: string) {
  if (!datePattern.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** Read and validate the Add form. Only the fields declared for the page are kept. */
export function readHrListFields(config: HrListConfig, get: (name: string) => unknown) {
  const fields: Record<string, string> = {}
  const errors: FieldErrors = {}
  for (const field of config.add.fields) {
    const raw = get(field.name)
    const value = typeof raw === 'string' ? raw.trim() : ''
    const limit = field.maxLength ?? defaultFieldLength
    if (!value) {
      if (field.required) errors[field.name] = 'Enter ' + field.label.toLowerCase() + '.'
      continue
    }
    if (value.length > limit) errors[field.name] = field.label + ' must be ' + limit + ' characters or fewer.'
    else if (field.type === 'date' && !isRealDate(value)) errors[field.name] = 'Choose a valid date.'
    else if (field.type === 'select' && !field.options?.includes(value)) errors[field.name] = 'Choose one of the listed options.'
    else fields[field.name] = value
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

/** Display text for a saved field value. Dates show as "Dec 28, 2026"; empty values as an em dash. */
export function displayHrListValue(config: HrListConfig, key: string, value: string | undefined) {
  if (!value) return '—'
  const field = config.add.fields.find((item) => item.name === key)
  if (field?.type === 'date' && isRealDate(value)) {
    return new Date(value + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  }
  return value
}

/** Turn a saved database row into the shape the table uses, dropping anything malformed. */
export function toHrListItem(row: unknown): HrListItem | null {
  if (!row || typeof row !== 'object') return null
  const { id, status, fields, created_at: createdAt } = row as Record<string, unknown>
  if (typeof id !== 'string' || typeof status !== 'string' || typeof createdAt !== 'string') return null
  const values: Record<string, string> = {}
  if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
    for (const [key, value] of Object.entries(fields)) if (typeof value === 'string') values[key] = value
  }
  return { id, status, fields: values, createdAt }
}
