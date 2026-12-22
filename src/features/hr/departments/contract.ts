// Department rules shared by the server actions, the table and the database helper. Kept free of
// server and React imports so it can be unit tested directly.

export type DepartmentState = 'Active' | 'Inactive'
export type Department = {
  id: string
  name: string
  headName: string | null
  headcount: number | null
  state: DepartmentState
  version: number
}
export type DepartmentOption = { id: string; name: string }
export type DepartmentInput = { name: string; headName: string | null; headcount: number | null }
export type DepartmentFieldErrors = Partial<Record<'name' | 'headName' | 'headcount', string>>

export const departmentNameMax = 100
export const departmentHeadMax = 150
export const departmentHeadcountMax = 1_000_000

/** The name HR typed, compared the way the database does: trimmed and ignoring letter case. */
export function departmentNameKey(name: string) {
  return name.trim().toLocaleLowerCase('en-US')
}

export function readDepartmentInput(get: (name: string) => unknown) {
  const text = (key: string) => {
    const value = get(key)
    return typeof value === 'string' ? value.trim() : ''
  }
  const errors: DepartmentFieldErrors = {}
  const name = text('name')
  const headName = text('headName')
  const headcountText = text('headcount')

  if (!name) errors.name = 'Enter a department name.'
  else if (name.length > departmentNameMax) errors.name = 'Use ' + departmentNameMax + ' characters or fewer.'
  if (headName.length > departmentHeadMax) errors.headName = 'Use ' + departmentHeadMax + ' characters or fewer.'

  let headcount: number | null = null
  if (headcountText) {
    if (!/^\d+$/.test(headcountText) || Number(headcountText) > departmentHeadcountMax) {
      errors.headcount = 'Enter a whole number, 0 or more.'
    } else {
      headcount = Number(headcountText)
    }
  }

  if (Object.keys(errors).length) return { errors }
  return { input: { name, headName: headName || null, headcount } satisfies DepartmentInput }
}

/** Turn a saved row into the table shape, dropping anything malformed. */
export function toDepartment(row: unknown): Department | null {
  if (!row || typeof row !== 'object') return null
  const { id, name, head_name: headName, headcount, state: savedState, row_version: version } = row as Record<string, unknown>
  // The foundation table stores a deactivated department as 'Archived'; the app calls it Inactive.
  const state = savedState === 'Active' ? 'Active' : savedState === 'Archived' || savedState === 'Inactive' ? 'Inactive' : null
  if (typeof id !== 'string' || typeof name !== 'string' || !state) return null
  const versionNumber = typeof version === 'number' ? version : typeof version === 'string' ? Number(version) : NaN
  if (!Number.isSafeInteger(versionNumber)) return null
  return {
    id,
    name,
    headName: typeof headName === 'string' && headName.trim() ? headName : null,
    headcount: typeof headcount === 'number' && Number.isInteger(headcount) ? headcount : null,
    state,
    version: versionNumber,
  }
}

/** Active departments sorted by name, for dropdowns anywhere in the workspace. */
export function departmentOptions(departments: readonly Department[]): DepartmentOption[] {
  return departments
    .filter((department) => department.state === 'Active')
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en-US', { sensitivity: 'base' }))
}
