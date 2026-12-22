// Settings for every HR page built on the shared list template (J-52). Each page only declares
// its own columns, statuses, status buttons and Add form here; the table, saving and access
// checks are shared. J-54 (Recruitment), J-55 (Onboarding) and J-58 (Offboarding) refine the
// content of their entry. The starting values follow the existing HR prototype screens.
//
// Status moves are enforced on the server from this file: a button only shows for the statuses in
// its `from` list, and the server action rejects any other move.

export const hrListKeys = ['recruitment', 'onboarding', 'offboarding'] as const
export type HrListKey = (typeof hrListKeys)[number]

export type HrListField = {
  name: string
  label: string
  /** department: a dropdown of the workspace's active departments (J-53); the department ID is saved. */
  type?: 'text' | 'date' | 'select' | 'email' | 'department'
  options?: readonly string[]
  required?: boolean
  maxLength?: number
  /** Dates only: reject dates after today (Philippine time). */
  notFuture?: boolean
  /** Selects only: choosing `value` shows a required text field saved as `name`, shown in the table instead. */
  other?: { value: string; name: string; label: string; requiredMessage: string }
}

export type HrListMove = {
  label: string
  to: string
  from: readonly string[]
  variant?: 'primary' | 'danger'
  /** The move needs more details: the table opens this form instead of a plain confirmation, and the
   * generic status change refuses the move. */
  opens?: 'complete-onboarding'
}

export type HrListConfig = {
  key: HrListKey
  title: string
  description: string
  columns: readonly { key: string; label: string }[]
  statuses: readonly string[]
  moves: readonly HrListMove[]
  add: { enabled: boolean; label: string; initialStatus: string; fields: readonly HrListField[] }
  /** Page-specific summary stats and chart shown above the table. */
  insights?: 'recruitment' | 'onboarding'
}

export const hrListConfigs: Record<HrListKey, HrListConfig> = {
  recruitment: {
    key: 'recruitment',
    title: 'Candidates',
    description: 'Move candidates through your hiring pipeline from screening to offer.',
    columns: [
      { key: 'candidate', label: 'Candidate' },
      { key: 'role', label: 'Role' },
      { key: 'department', label: 'Department' },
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
    // J-54: the personal email and department travel with the candidate to Onboarding (J-55).
    add: {
      enabled: true,
      label: 'Add candidate',
      initialStatus: 'Screening',
      fields: [
        { name: 'candidate', label: 'Name', required: true },
        { name: 'personalEmail', label: 'Personal email', type: 'email', required: true, maxLength: 254 },
        { name: 'role', label: 'Role', required: true },
        { name: 'department', label: 'Department', type: 'department', required: true },
        {
          name: 'source', label: 'Source', type: 'select', required: true,
          options: ['LinkedIn', 'JobStreet', 'Referral', 'Careers page', 'Others'],
          other: { value: 'Others', name: 'sourceOther', label: 'Where did the candidate come from?', requiredMessage: 'Enter where the candidate came from.' },
        },
        { name: 'applied', label: 'Applied date', type: 'date', required: true, notFuture: true },
      ],
    },
    insights: 'recruitment',
  },
  onboarding: {
    key: 'onboarding',
    title: 'New hires',
    description: 'Candidates marked Hired in Recruitment arrive here. Complete onboarding to create their employee record and send the account invitation.',
    columns: [
      { key: 'hire', label: 'New hire' },
      { key: 'role', label: 'Role' },
      { key: 'department', label: 'Department' },
    ],
    statuses: ['Not started', 'In progress', 'Completed'],
    moves: [
      { label: 'Start', to: 'In progress', from: ['Not started'], variant: 'primary' },
      { label: 'Complete', to: 'Completed', from: ['In progress'], variant: 'primary', opens: 'complete-onboarding' },
    ],
    // J-55: new hires only come from Recruitment (Mark hired), so Add is off. The fields describe the
    // values copied from the candidate, for display.
    add: {
      enabled: false,
      label: 'Add new hire',
      initialStatus: 'Not started',
      fields: [
        { name: 'hire', label: 'Name', required: true },
        { name: 'personalEmail', label: 'Personal email', type: 'email', required: true, maxLength: 254 },
        { name: 'role', label: 'Role', required: true },
        { name: 'department', label: 'Department', type: 'department', required: true },
      ],
    },
    insights: 'onboarding',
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
