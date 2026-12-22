// Settings for every HR page built on the shared list template (J-52). Each page only declares
// its own columns, statuses, status buttons and Add form here; the table, saving and access
// checks are shared. J-53 (Recruitment), J-54 (Onboarding) and J-58 (Offboarding) refine the
// content of their entry. The starting values follow the existing HR prototype screens.
//
// Status moves are enforced on the server from this file: a button only shows for the statuses in
// its `from` list, and the server action rejects any other move.

export const hrListKeys = ['recruitment', 'onboarding', 'offboarding'] as const
export type HrListKey = (typeof hrListKeys)[number]

export type HrListField = {
  name: string
  label: string
  type?: 'text' | 'date' | 'select'
  options?: readonly string[]
  required?: boolean
  maxLength?: number
}

export type HrListMove = {
  label: string
  to: string
  from: readonly string[]
  variant?: 'primary' | 'danger'
}

export type HrListConfig = {
  key: HrListKey
  title: string
  description: string
  columns: readonly { key: string; label: string }[]
  statuses: readonly string[]
  moves: readonly HrListMove[]
  add: { enabled: boolean; label: string; initialStatus: string; fields: readonly HrListField[] }
}

export const hrListConfigs: Record<HrListKey, HrListConfig> = {
  recruitment: {
    key: 'recruitment',
    title: 'Candidates',
    description: 'Move candidates through your hiring pipeline from screening to offer.',
    columns: [
      { key: 'candidate', label: 'Candidate' },
      { key: 'role', label: 'Role' },
      { key: 'source', label: 'Source' },
      { key: 'applied', label: 'Applied' },
    ],
    statuses: ['Screening', 'Interview', 'Offer', 'Hired', 'Rejected'],
    moves: [
      { label: 'Move to interview', to: 'Interview', from: ['Screening'], variant: 'primary' },
      { label: 'Send offer', to: 'Offer', from: ['Interview'], variant: 'primary' },
      { label: 'Mark hired', to: 'Hired', from: ['Offer'], variant: 'primary' },
      { label: 'Reject', to: 'Rejected', from: ['Screening', 'Interview', 'Offer'], variant: 'danger' },
    ],
    // The prototype has no Add form for candidates. J-53 decides how candidates are added.
    add: {
      enabled: false,
      label: 'Add candidate',
      initialStatus: 'Screening',
      fields: [
        { name: 'candidate', label: 'Candidate', required: true },
        { name: 'role', label: 'Role', required: true },
        { name: 'source', label: 'Source' },
        { name: 'applied', label: 'Applied', type: 'date' },
      ],
    },
  },
  onboarding: {
    key: 'onboarding',
    title: 'New hires',
    description: 'Get new hires productive with checklists, buddies, and first-week plans.',
    columns: [
      { key: 'hire', label: 'New hire' },
      { key: 'role', label: 'Role' },
      { key: 'start', label: 'Start date' },
      { key: 'buddy', label: 'Buddy' },
    ],
    statuses: ['Not started', 'In progress', 'Completed'],
    moves: [
      { label: 'Start', to: 'In progress', from: ['Not started'], variant: 'primary' },
      { label: 'Complete', to: 'Completed', from: ['In progress'], variant: 'primary' },
    ],
    add: {
      enabled: true,
      label: 'Add new hire',
      initialStatus: 'Not started',
      fields: [
        { name: 'hire', label: 'Name', required: true },
        { name: 'role', label: 'Role', required: true },
        { name: 'start', label: 'Start date', type: 'date', required: true },
        { name: 'buddy', label: 'Buddy' },
      ],
    },
  },
  offboarding: {
    key: 'offboarding',
    title: 'Clearance tracker',
    description: 'Exit checklists, clearance sign-offs, and asset returns.',
    columns: [
      { key: 'employee', label: 'Employee' },
      { key: 'lastDay', label: 'Last day' },
      { key: 'reason', label: 'Reason' },
    ],
    statuses: ['In progress', 'Cleared'],
    moves: [{ label: 'Mark cleared', to: 'Cleared', from: ['In progress'], variant: 'primary' }],
    add: {
      enabled: true,
      label: 'Start offboarding',
      initialStatus: 'In progress',
      fields: [
        { name: 'employee', label: 'Employee', required: true },
        { name: 'lastDay', label: 'Last day', type: 'date', required: true },
        { name: 'reason', label: 'Reason', type: 'select', required: true, options: ['Resignation', 'End of contract', 'Retirement', 'Termination'] },
      ],
    },
  },
}

/** HR workspace sections that render the shared list, keyed by their route segment. */
const hrListSections: Readonly<Record<string, HrListKey>> = {
  recruitment: 'recruitment',
  onboarding: 'onboarding',
  offboarding: 'offboarding',
}

export function hrListKeyForSection(section: string): HrListKey | undefined {
  return Object.hasOwn(hrListSections, section) ? hrListSections[section] : undefined
}

export function isHrListKey(value: unknown): value is HrListKey {
  return typeof value === 'string' && (hrListKeys as readonly string[]).includes(value)
}
