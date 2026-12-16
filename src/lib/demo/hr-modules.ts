import { demoLeaveDates, demoVacationRequest } from './employee-data'
import { demoCalendar, demoCutoffLabel, demoDate, demoPayDateLabel, formatDemoDate } from './scenario'
import { demoEmployee, hoursLabel, workingDaysLabel } from './team-roster'

const nextHoliday = demoCalendar.upcomingHolidays[0]

export type HrRow = Record<string, string> & { id: string; status: string }
export type HrColumn = { key: string; label: string }
export type HrField = { name: string; label: string; type?: 'text' | 'date' | 'number' | 'select'; options?: string[] }
export type HrRowAction = { label: string; to: string; when: string[]; variant?: 'primary' | 'ghost' }

export type HrModule = {
  slug: string
  group: string
  label: string
  title: string
  description: string
  stats: { label: string; value: string; hint?: string }[]
  chart?: { title: string; description: string; unit: string; data: { label: string; value: number }[] }
  table: { title: string; description: string; columns: HrColumn[]; rows: HrRow[] }
  actions?: HrRowAction[]
  create?: { label: string; status: string; fields: HrField[] }
}

const departments = ['Engineering', 'Operations', 'Sales', 'Finance', 'People & Culture']
const approveDecline: HrRowAction[] = [
  { label: 'Approve', to: 'Approved', when: ['Pending'], variant: 'primary' },
  { label: 'Decline', to: 'Declined', when: ['Pending'] },
]

export const hrModules: HrModule[] = [
  {
    slug: 'approval-center',
    group: 'Workspace',
    label: 'Approval Center',
    title: 'Approval center',
    description: 'Every request waiting on HR, in one queue. Approve or decline without leaving the page.',
    stats: [
      { label: 'Pending', value: '08', hint: 'Across all request types' },
      { label: 'Approved this week', value: '21' },
      { label: 'Declined this week', value: '03' },
      { label: 'Avg. turnaround', value: '6.4h', hint: 'Target under 24h' },
    ],
    table: {
      title: 'Request queue',
      description: 'Oldest requests first',
      columns: [
        { key: 'request', label: 'Request' },
        { key: 'employee', label: 'Employee' },
        { key: 'type', label: 'Type' },
        { key: 'filed', label: 'Filed' },
      ],
      rows: [
        { id: 'a1', request: demoVacationRequest.type + ' · ' + demoLeaveDates(demoVacationRequest),
          employee: demoEmployee.name, type: 'Leave', filed: formatDemoDate(demoVacationRequest.filed), status: demoVacationRequest.status },
        { id: 'a2', request: 'Overtime · 2.5h', employee: 'Bea Ramos', type: 'Overtime', filed: 'Oct 9', status: 'Pending' },
        { id: 'a3', request: 'Manual time-in · Oct 7', employee: 'Carlo Dizon', type: 'Attendance', filed: 'Oct 9', status: 'Pending' },
        { id: 'a4', request: 'Transport reimbursement', employee: 'Dana Lim', type: 'Reimbursement', filed: 'Oct 9', status: 'Pending' },
        { id: 'a5', request: 'Change of address', employee: 'Enzo Reyes', type: 'Profile', filed: 'Oct 6', status: 'Approved' },
        { id: 'a6', request: 'Sick leave · Oct 3', employee: 'Faye Tan', type: 'Leave', filed: 'Oct 4', status: 'Declined' },
      ],
    },
    actions: approveDecline,
  },
  {
    slug: 'employee-management',
    group: 'People Management',
    label: 'Employee Management',
    title: 'Employee management',
    description: 'Your full roster with employment status, department, and position.',
    stats: [
      { label: 'Headcount', value: '48' },
      { label: 'Regular', value: '41' },
      { label: 'Probationary', value: '05' },
      { label: 'On leave today', value: '02' },
    ],
    table: {
      title: 'Employee roster',
      description: 'All active and inactive records',
      columns: [
        { key: 'name', label: 'Name' },
        { key: 'empNo', label: 'Employee no.' },
        { key: 'department', label: 'Department' },
        { key: 'position', label: 'Position' },
        { key: 'type', label: 'Type' },
      ],
      rows: [
        { id: demoEmployee.id, name: demoEmployee.name, empNo: demoEmployee.empNo, department: demoEmployee.department,
          position: demoEmployee.position, type: 'Regular', status: demoEmployee.status },
        { id: 'e2', name: 'Bea Ramos', empNo: 'JT-0118', department: 'Operations', position: 'Ops Specialist', type: 'Regular', status: 'Active' },
        { id: 'e3', name: 'Carlo Dizon', empNo: 'JT-0201', department: 'Sales', position: 'Account Executive', type: 'Probationary', status: 'Probation' },
        { id: 'e4', name: 'Dana Lim', empNo: 'JT-0097', department: 'Finance', position: 'Payroll Officer', type: 'Regular', status: 'Active' },
        { id: 'e5', name: 'Enzo Reyes', empNo: 'JT-0210', department: 'Engineering', position: 'QA Analyst', type: 'Probationary', status: 'Probation' },
        { id: 'e6', name: 'Faye Tan', empNo: 'JT-0065', department: 'People & Culture', position: 'HR Generalist', type: 'Regular', status: 'Inactive' },
      ],
    },
    actions: [
      { label: 'Regularize', to: 'Active', when: ['Probation'], variant: 'primary' },
      { label: 'Deactivate', to: 'Inactive', when: ['Active'] },
      { label: 'Reactivate', to: 'Active', when: ['Inactive'] },
    ],
    create: {
      label: 'Add employee',
      status: 'Probation',
      fields: [
        { name: 'name', label: 'Full name' },
        { name: 'empNo', label: 'Employee no.' },
        { name: 'department', label: 'Department', type: 'select', options: departments },
        { name: 'position', label: 'Position' },
        { name: 'type', label: 'Type', type: 'select', options: ['Probationary', 'Regular', 'Contractual'] },
      ],
    },
  },
  {
    slug: 'organization-structure',
    group: 'People Management',
    label: 'Organization Structure',
    title: 'Organization structure',
    description: 'Departments, reporting lines, and where your open roles sit.',
    stats: [
      { label: 'Departments', value: '05' },
      { label: 'Team leads', value: '09' },
      { label: 'Open roles', value: '06' },
      { label: 'Avg. span of control', value: '5.3' },
    ],
    chart: {
      title: 'Headcount by department',
      description: 'Current active employees',
      unit: 'people',
      data: [
        { label: 'Engineering', value: 18 },
        { label: 'Operations', value: 11 },
        { label: 'Sales', value: 9 },
        { label: 'Finance', value: 5 },
        { label: 'People', value: 5 },
      ],
    },
    table: {
      title: 'Departments',
      description: 'Reporting to the CEO unless noted',
      columns: [
        { key: 'department', label: 'Department' },
        { key: 'head', label: 'Head' },
        { key: 'reportsTo', label: 'Reports to' },
        { key: 'headcount', label: 'Headcount' },
        { key: 'openRoles', label: 'Open roles' },
      ],
      rows: [
        { id: 'o1', department: 'Engineering', head: 'Miguel Santos', reportsTo: 'CEO', headcount: '18', openRoles: '3', status: 'Active' },
        { id: 'o2', department: 'Operations', head: 'Bea Ramos', reportsTo: 'COO', headcount: '11', openRoles: '1', status: 'Active' },
        { id: 'o3', department: 'Sales', head: 'Rico Villanueva', reportsTo: 'CEO', headcount: '9', openRoles: '2', status: 'Active' },
        { id: 'o4', department: 'Finance', head: 'Dana Lim', reportsTo: 'CFO', headcount: '5', openRoles: '0', status: 'Active' },
        { id: 'o5', department: 'People & Culture', head: 'Maria Santos', reportsTo: 'CEO', headcount: '5', openRoles: '0', status: 'Active' },
      ],
    },
    actions: [
      { label: 'Archive', to: 'Archived', when: ['Active'] },
      { label: 'Restore', to: 'Active', when: ['Archived'] },
    ],
    create: {
      label: 'Add department',
      status: 'Active',
      fields: [
        { name: 'department', label: 'Department name' },
        { name: 'head', label: 'Department head' },
        { name: 'reportsTo', label: 'Reports to' },
        { name: 'headcount', label: 'Headcount', type: 'number' },
        { name: 'openRoles', label: 'Open roles', type: 'number' },
      ],
    },
  },
  {
    slug: '201-files',
    group: 'People Management',
    label: 'Employee 201 Files',
    title: 'Employee 201 files',
    description: 'Track each employee’s pre-employment and government requirements.',
    stats: [
      { label: 'Complete files', value: '39', hint: 'of 48 employees' },
      { label: 'Incomplete', value: '07' },
      { label: 'For review', value: '02' },
      { label: 'Expiring IDs', value: '04', hint: 'Next 30 days' },
    ],
    table: {
      title: '201 file status',
      description: 'Requirements submitted per employee',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'missing', label: 'Missing' },
        { key: 'completion', label: 'Submitted' },
        { key: 'updated', label: 'Last updated' },
      ],
      rows: [
        { id: 'f1', employee: demoEmployee.name, missing: '—', completion: '12 / 12', updated: 'Oct 2', status: 'Complete' },
        { id: 'f2', employee: 'Carlo Dizon', missing: 'NBI clearance, TIN', completion: '10 / 12', updated: 'Oct 7', status: 'Incomplete' },
        { id: 'f3', employee: 'Enzo Reyes', missing: 'Diploma', completion: '11 / 12', updated: 'Oct 9', status: 'For review' },
        { id: 'f4', employee: 'Bea Ramos', missing: '—', completion: '12 / 12', updated: 'Sep 18', status: 'Complete' },
        { id: 'f5', employee: 'Gino Navarro', missing: 'Medical, SSS E-1', completion: '9 / 12', updated: 'Oct 1', status: 'Incomplete' },
      ],
    },
    actions: [
      { label: 'Verify', to: 'Complete', when: ['For review'], variant: 'primary' },
      { label: 'Send reminder', to: 'Reminded', when: ['Incomplete'] },
    ],
    create: {
      label: 'Upload requirement',
      status: 'For review',
      fields: [
        { name: 'employee', label: 'Employee' },
        { name: 'missing', label: 'Requirement uploaded' },
        { name: 'completion', label: 'Submitted (e.g. 11 / 12)' },
        { name: 'updated', label: 'Date', type: 'date' },
      ],
    },
  },
  {
    slug: 'company-documents',
    group: 'People Management',
    label: 'Company Documents',
    title: 'Company documents',
    description: 'Company forms, templates, and policies employees can access.',
    stats: [
      { label: 'Published', value: '24' },
      { label: 'Drafts', value: '03' },
      { label: 'Downloads this month', value: '186' },
      { label: 'Pending COE requests', value: '04' },
    ],
    table: {
      title: 'Form library',
      description: 'Visible to employees once published',
      columns: [
        { key: 'form', label: 'Document' },
        { key: 'category', label: 'Category' },
        { key: 'version', label: 'Version' },
        { key: 'updated', label: 'Updated' },
      ],
      rows: [
        { id: 'd1', form: 'Employee Handbook 2026', category: 'Policy', version: 'v3.2', updated: 'Sep 30', status: 'Published' },
        { id: 'd2', form: 'Leave Application Form', category: 'Form', version: 'v1.4', updated: 'Aug 12', status: 'Published' },
        { id: 'd3', form: 'Hybrid Work Policy', category: 'Policy', version: 'v2.0', updated: 'Oct 8', status: 'Draft' },
        { id: 'd4', form: 'Certificate of Employment', category: 'Template', version: 'v1.1', updated: 'Jul 3', status: 'Published' },
        { id: 'd5', form: 'Expense Claim Form', category: 'Form', version: 'v1.0', updated: 'Oct 9', status: 'Draft' },
      ],
    },
    actions: [
      { label: 'Publish', to: 'Published', when: ['Draft'], variant: 'primary' },
      { label: 'Archive', to: 'Archived', when: ['Published'] },
    ],
    create: {
      label: 'New document',
      status: 'Draft',
      fields: [
        { name: 'form', label: 'Title' },
        { name: 'category', label: 'Category', type: 'select', options: ['Policy', 'Form', 'Template'] },
        { name: 'version', label: 'Version' },
        { name: 'updated', label: 'Date', type: 'date' },
      ],
    },
  },
  {
    slug: 'recruitment',
    group: 'Talent Acquisition',
    label: 'Recruitment',
    title: 'Recruitment',
    description: 'Move candidates through your hiring pipeline from screening to offer.',
    stats: [
      { label: 'Open roles', value: '06' },
      { label: 'Active candidates', value: '32' },
      { label: 'Interviews this week', value: '09' },
      { label: 'Time to hire', value: '24d', hint: 'Median, last 90 days' },
    ],
    chart: {
      title: 'Pipeline',
      description: 'Candidates per stage',
      unit: 'candidates',
      data: [
        { label: 'Applied', value: 58 },
        { label: 'Screening', value: 17 },
        { label: 'Interview', value: 9 },
        { label: 'Offer', value: 4 },
        { label: 'Hired', value: 2 },
      ],
    },
    table: {
      title: 'Candidates',
      description: 'Most recent applicants',
      columns: [
        { key: 'candidate', label: 'Candidate' },
        { key: 'role', label: 'Role' },
        { key: 'source', label: 'Source' },
        { key: 'applied', label: 'Applied' },
      ],
      rows: [
        { id: 'r1', candidate: 'Hana Uy', role: 'Backend Engineer', source: 'LinkedIn', applied: 'Oct 3', status: 'Interview' },
        { id: 'r2', candidate: 'Ivan Bautista', role: 'Account Executive', source: 'Referral', applied: 'Oct 5', status: 'Screening' },
        { id: 'r3', candidate: 'Jasmine Ong', role: 'Product Designer', source: 'JobStreet', applied: 'Sep 28', status: 'Offer' },
        { id: 'r4', candidate: 'Kevin Aquino', role: 'Backend Engineer', source: 'Careers page', applied: 'Oct 8', status: 'Screening' },
        { id: 'r5', candidate: 'Lia Mendoza', role: 'Ops Specialist', source: 'Referral', applied: 'Sep 20', status: 'Hired' },
      ],
    },
    actions: [
      { label: 'Move to interview', to: 'Interview', when: ['Screening'], variant: 'primary' },
      { label: 'Send offer', to: 'Offer', when: ['Interview'], variant: 'primary' },
      { label: 'Mark hired', to: 'Hired', when: ['Offer'], variant: 'primary' },
      { label: 'Reject', to: 'Rejected', when: ['Screening', 'Interview', 'Offer'] },
    ],
    create: {
      label: 'Add candidate',
      status: 'Screening',
      fields: [
        { name: 'candidate', label: 'Candidate name' },
        { name: 'role', label: 'Role' },
        { name: 'source', label: 'Source', type: 'select', options: ['LinkedIn', 'JobStreet', 'Referral', 'Careers page'] },
        { name: 'applied', label: 'Applied on', type: 'date' },
      ],
    },
  },
  {
    slug: 'onboarding',
    group: 'Talent Acquisition',
    label: 'Onboarding',
    title: 'Onboarding',
    description: 'Get new hires productive with checklists, buddies, and first-week plans.',
    stats: [
      { label: 'In onboarding', value: '04' },
      { label: 'Starting this month', value: '03' },
      { label: 'Checklist completion', value: '71%' },
      { label: '30-day retention', value: '100%' },
    ],
    table: {
      title: 'New hires',
      description: 'Onboarding progress',
      columns: [
        { key: 'hire', label: 'New hire' },
        { key: 'role', label: 'Role' },
        { key: 'start', label: 'Start date' },
        { key: 'checklist', label: 'Checklist' },
        { key: 'buddy', label: 'Buddy' },
      ],
      rows: [
        { id: 'n1', hire: 'Lia Mendoza', role: 'Ops Specialist', start: 'Oct 1', checklist: '9 / 12', buddy: 'Bea Ramos', status: 'In progress' },
        { id: 'n2', hire: 'Enzo Reyes', role: 'QA Analyst', start: 'Sep 15', checklist: '12 / 12', buddy: demoEmployee.name, status: 'Completed' },
        { id: 'n3', hire: 'Jasmine Ong', role: 'Product Designer', start: 'Oct 20', checklist: '0 / 12', buddy: 'Miguel Santos', status: 'Not started' },
        { id: 'n4', hire: 'Carlo Dizon', role: 'Account Executive', start: 'Sep 22', checklist: '10 / 12', buddy: 'Rico Villanueva', status: 'In progress' },
      ],
    },
    actions: [
      { label: 'Start', to: 'In progress', when: ['Not started'], variant: 'primary' },
      { label: 'Complete', to: 'Completed', when: ['In progress'], variant: 'primary' },
    ],
    create: {
      label: 'Add new hire',
      status: 'Not started',
      fields: [
        { name: 'hire', label: 'Name' },
        { name: 'role', label: 'Role' },
        { name: 'start', label: 'Start date', type: 'date' },
        { name: 'buddy', label: 'Buddy' },
      ],
    },
  },
  {
    slug: 'attendance-management',
    group: 'Time & Attendance',
    label: 'Attendance Management',
    title: 'Attendance management',
    description: 'Scenario-day check-ins, late arrivals, and attendance exceptions.',
    stats: [
      { label: 'Checked in today', value: '42', hint: 'of 48 scheduled' },
      { label: 'Late', value: '03' },
      { label: 'Absent', value: '01' },
      { label: 'On leave', value: '02' },
    ],
    chart: {
      title: 'Attendance rate',
      description: 'This week, % of scheduled employees present',
      unit: '%',
      data: [
        { label: 'Mon', value: 96 },
        { label: 'Tue', value: 94 },
        { label: 'Wed', value: 98 },
        { label: 'Thu', value: 92 },
        { label: 'Fri', value: 88 },
      ],
    },
    table: {
      title: 'Today · ' + formatDemoDate(demoDate),
      description: 'Sample attendance for the scenario date',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'department', label: 'Department' },
        { key: 'in', label: 'In' },
        { key: 'out', label: 'Out' },
        { key: 'location', label: 'Location' },
      ],
      rows: [
        { id: 't1', employee: demoEmployee.name, department: demoEmployee.department, in: '—', out: '—', location: '—', status: 'Not checked in' },
        { id: 't2', employee: 'Bea Ramos', department: 'Operations', in: '08:51 AM', out: '—', location: 'Remote', status: 'Late' },
        { id: 't3', employee: 'Carlo Dizon', department: 'Sales', in: '—', out: '—', location: '—', status: 'Absent' },
        { id: 't4', employee: 'Dana Lim', department: 'Finance', in: '08:12 AM', out: '—', location: 'Makati HQ', status: 'On time' },
        { id: 't5', employee: 'Faye Tan', department: 'People & Culture', in: '—', out: '—', location: '—', status: 'On leave' },
        { id: 't6', employee: 'Gino Navarro', department: 'Engineering', in: '09:05 AM', out: '—', location: 'Makati HQ', status: 'Late' },
      ],
    },
    actions: [{ label: 'Excuse', to: 'Excused', when: ['Late', 'Absent'] }],
  },
  {
    slug: 'schedules-shifts',
    group: 'Time & Attendance',
    label: 'Schedules & Shifts',
    title: 'Schedules & shifts',
    description: 'Define shift templates and assign them to teams.',
    stats: [
      { label: 'Shift templates', value: '06' },
      { label: 'Assigned employees', value: '48' },
      { label: 'Night differential', value: '07', hint: 'Employees on night shift' },
      { label: 'Unassigned', value: '00' },
    ],
    table: {
      title: 'Shift templates',
      description: 'Published shifts are visible in employee schedules',
      columns: [
        { key: 'shift', label: 'Shift' },
        { key: 'hours', label: 'Hours' },
        { key: 'days', label: 'Days' },
        { key: 'assigned', label: 'Assigned' },
        { key: 'location', label: 'Setup' },
      ],
      rows: [
        { id: 's1', shift: 'Day shift', hours: hoursLabel(demoEmployee.schedule), days: workingDaysLabel(demoEmployee.schedule), assigned: '31', location: 'Hybrid', status: 'Active' },
        { id: 's2', shift: 'Mid shift', hours: '12:00 – 21:00', days: 'Mon – Fri', assigned: '10', location: 'Onsite', status: 'Active' },
        { id: 's3', shift: 'Night shift', hours: '22:00 – 07:00', days: 'Mon – Fri', assigned: '7', location: 'Onsite', status: 'Active' },
        { id: 's4', shift: 'Weekend support', hours: '09:00 – 18:00', days: 'Sat – Sun', assigned: '0', location: 'Remote', status: 'Draft' },
      ],
    },
    actions: [
      { label: 'Publish', to: 'Active', when: ['Draft'], variant: 'primary' },
      { label: 'Disable', to: 'Disabled', when: ['Active'] },
    ],
    create: {
      label: 'New shift',
      status: 'Draft',
      fields: [
        { name: 'shift', label: 'Shift name' },
        { name: 'hours', label: 'Hours (e.g. 08:00 – 17:00)' },
        { name: 'days', label: 'Days' },
        { name: 'location', label: 'Setup', type: 'select', options: ['Onsite', 'Hybrid', 'Remote'] },
      ],
    },
  },
  {
    slug: 'leave-management',
    group: 'Time & Attendance',
    label: 'Leave Management',
    title: 'Leave management',
    description: 'Review leave applications and keep an eye on team availability.',
    stats: [
      { label: 'Pending', value: '04' },
      { label: 'On leave today', value: '02' },
      { label: 'Approved this month', value: '17' },
      { label: 'Avg. credits left', value: '9.6d' },
    ],
    table: {
      title: 'Leave applications',
      description: 'Filed in the last 30 days',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'type', label: 'Type' },
        { key: 'dates', label: 'Dates' },
        { key: 'days', label: 'Days' },
      ],
      rows: [
        { id: 'l1', employee: demoEmployee.name, type: demoVacationRequest.type,
          dates: demoLeaveDates(demoVacationRequest), days: String(demoVacationRequest.days), status: demoVacationRequest.status },
        { id: 'l2', employee: 'Gino Navarro', type: 'Sick', dates: 'Oct 13', days: '1', status: 'Pending' },
        { id: 'l3', employee: 'Faye Tan', type: 'Vacation', dates: 'Oct 9 – 11', days: '3', status: 'Approved' },
        { id: 'l4', employee: 'Hana Uy', type: 'Emergency', dates: 'Oct 15', days: '1', status: 'Pending' },
        { id: 'l5', employee: 'Bea Ramos', type: 'Vacation', dates: 'Nov 3 – 4', days: '2', status: 'Pending' },
        { id: 'l6', employee: 'Dana Lim', type: 'Sick', dates: 'Sep 29', days: '1', status: 'Declined' },
      ],
    },
    actions: approveDecline,
  },
  {
    slug: 'overtime',
    group: 'Time & Attendance',
    label: 'Overtime & Holiday Work',
    title: 'Overtime & holiday work',
    description: 'Approve overtime, rest day, and holiday work before payroll cutoff.',
    stats: [
      { label: 'Pending', value: '05' },
      { label: 'OT hours this cutoff', value: '46.5' },
      { label: 'Holiday work', value: '03', hint: nextHoliday ? 'Next: ' + formatDemoDate(nextHoliday.date) : undefined },
      { label: 'Est. OT cost', value: '₱38,420' },
    ],
    table: {
      title: 'Overtime filings',
      description: demoCutoffLabel ? demoCutoffLabel + ' cutoff' : 'Historical overtime filings',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'date', label: 'Date' },
        { key: 'type', label: 'Type' },
        { key: 'hours', label: 'Hours' },
        { key: 'reason', label: 'Reason' },
      ],
      rows: [
        { id: 'ot1', employee: 'Bea Ramos', date: 'Oct 9', type: 'Regular OT', hours: '2.5', reason: 'Month-end inventory', status: 'Pending' },
        { id: 'ot2', employee: demoEmployee.name, date: 'Oct 9', type: 'Regular OT', hours: '1.0', reason: 'Release support', status: 'Pending' },
        { id: 'ot3', employee: 'Gino Navarro', date: 'Oct 4', type: 'Rest day', hours: '6.0', reason: 'Server migration', status: 'Approved' },
        { id: 'ot4', employee: 'Dana Lim', date: 'Oct 8', type: 'Regular OT', hours: '3.0', reason: 'Payroll run', status: 'Pending' },
        { id: 'ot5', employee: 'Carlo Dizon', date: 'Oct 2', type: 'Regular OT', hours: '2.0', reason: 'Client demo', status: 'Declined' },
      ],
    },
    actions: approveDecline,
  },
  {
    slug: 'payroll-runs',
    group: 'Compensation',
    label: 'Payroll',
    title: 'Payroll',
    description: 'Prepare, process, and release payroll per cutoff.',
    stats: [
      { label: 'Next pay date', value: demoPayDateLabel },
      { label: 'Gross this cutoff', value: '₱1.92M' },
      { label: 'Net this cutoff', value: '₱1.54M' },
      { label: 'Employees', value: '48' },
    ],
    chart: {
      title: 'Net payroll',
      description: 'Per cutoff, in ₱ thousands',
      unit: 'K',
      data: [
        { label: 'Aug 1–15', value: 1482 },
        { label: 'Aug 16–31', value: 1495 },
        { label: 'Sep 1–15', value: 1510 },
        { label: 'Sep 16–30', value: 1528 },
        ...(demoCutoffLabel ? [{ label: demoCutoffLabel, value: 1540 }] : []),
      ],
    },
    table: {
      title: 'Payroll runs',
      description: 'Released runs generate payslips automatically',
      columns: [
        { key: 'cutoff', label: 'Cutoff' },
        { key: 'employees', label: 'Employees' },
        { key: 'gross', label: 'Gross' },
        { key: 'net', label: 'Net' },
        { key: 'payDate', label: 'Pay date' },
      ],
      rows: [
        ...(demoCutoffLabel ? [{ id: 'p1', cutoff: demoCutoffLabel, employees: '48', gross: '₱1,921,400', net: '₱1,540,210', payDate: demoPayDateLabel, status: 'Draft' }] : []),
        { id: 'p2', cutoff: 'Sep 16 – 30', employees: '47', gross: '₱1,905,800', net: '₱1,528,330', payDate: 'Sep 30', status: 'Released' },
        { id: 'p3', cutoff: 'Sep 1 – 15', employees: '47', gross: '₱1,884,100', net: '₱1,510,045', payDate: 'Sep 15', status: 'Released' },
      ],
    },
    actions: [
      { label: 'Process', to: 'Processing', when: ['Draft'], variant: 'primary' },
      { label: 'Release', to: 'Released', when: ['Processing'], variant: 'primary' },
    ],
    create: {
      label: 'New payroll run',
      status: 'Draft',
      fields: [
        { name: 'cutoff', label: 'Cutoff (e.g. Oct 16 – 31)' },
        { name: 'employees', label: 'Employees', type: 'number' },
        { name: 'payDate', label: 'Pay date', type: 'date' },
      ],
    },
  },
  {
    slug: 'loans-reimbursements',
    group: 'Compensation',
    label: 'Loans & Reimbursements',
    title: 'Loans & reimbursements',
    description: 'Company loans, government loan deductions, and expense reimbursements.',
    stats: [
      { label: 'Pending', value: '03' },
      { label: 'Active loans', value: '12' },
      { label: 'Outstanding balance', value: '₱486K' },
      { label: 'Reimbursed this month', value: '₱24,180' },
    ],
    table: {
      title: 'Applications',
      description: 'Approved items are deducted or paid in the next payroll',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'type', label: 'Type' },
        { key: 'amount', label: 'Amount' },
        { key: 'terms', label: 'Terms' },
        { key: 'filed', label: 'Filed' },
      ],
      rows: [
        { id: 'ln1', employee: 'Dana Lim', type: 'Reimbursement', amount: '₱1,850', terms: 'One-time', filed: 'Oct 9', status: 'Pending' },
        { id: 'ln2', employee: 'Gino Navarro', type: 'Company loan', amount: '₱40,000', terms: '12 months', filed: 'Oct 6', status: 'Pending' },
        { id: 'ln3', employee: 'Bea Ramos', type: 'SSS salary loan', amount: '₱25,000', terms: '24 months', filed: 'Sep 12', status: 'Approved' },
        { id: 'ln4', employee: demoEmployee.name, type: 'Reimbursement', amount: '₱3,200', terms: 'One-time', filed: 'Oct 1', status: 'Paid' },
        { id: 'ln5', employee: 'Hana Uy', type: 'Pag-IBIG loan', amount: '₱18,000', terms: '24 months', filed: 'Oct 8', status: 'Pending' },
      ],
    },
    actions: [...approveDecline, { label: 'Mark paid', to: 'Paid', when: ['Approved'], variant: 'primary' }],
  },
  {
    slug: 'government-contributions',
    group: 'Compensation',
    label: 'Government Contributions & Tax',
    title: 'Government contributions & tax',
    description: 'SSS, PhilHealth, Pag-IBIG, and BIR withholding due dates and remittances.',
    stats: [
      { label: 'Due this month', value: '04' },
      { label: 'Total remittance', value: '₱312K' },
      { label: 'Next deadline', value: 'Oct 15', hint: 'Pag-IBIG' },
      { label: 'Overdue', value: '00' },
    ],
    table: {
      title: 'Remittances',
      description: 'September 2026 applicable month',
      columns: [
        { key: 'agency', label: 'Agency' },
        { key: 'period', label: 'Period' },
        { key: 'employee', label: 'EE share' },
        { key: 'employer', label: 'ER share' },
        { key: 'due', label: 'Due' },
      ],
      rows: [
        { id: 'g1', agency: 'SSS', period: 'Sep 2026', employee: '₱48,600', employer: '₱92,400', due: 'Oct 31', status: 'Pending' },
        { id: 'g2', agency: 'PhilHealth', period: 'Sep 2026', employee: '₱32,500', employer: '₱32,500', due: 'Oct 15', status: 'Filed' },
        { id: 'g3', agency: 'Pag-IBIG', period: 'Sep 2026', employee: '₱9,600', employer: '₱9,600', due: 'Oct 15', status: 'Pending' },
        { id: 'g4', agency: 'BIR 1601-C', period: 'Sep 2026', employee: '₱86,900', employer: '—', due: 'Oct 10', status: 'Remitted' },
      ],
    },
    actions: [
      { label: 'Mark filed', to: 'Filed', when: ['Pending'], variant: 'primary' },
      { label: 'Mark remitted', to: 'Remitted', when: ['Filed'], variant: 'primary' },
    ],
  },
  {
    slug: 'evaluations',
    group: 'Employee Development',
    label: 'Evaluations',
    title: 'Evaluations',
    description: 'Run review cycles and track KPI scores across teams.',
    stats: [
      { label: 'Cycle', value: 'H2 2026' },
      { label: 'Reviews completed', value: '62%' },
      { label: 'Avg. KPI score', value: '4.1', hint: 'out of 5' },
      { label: 'Overdue reviews', value: '03' },
    ],
    chart: {
      title: 'Average KPI score',
      description: 'By department, out of 5',
      unit: '/5',
      data: [
        { label: 'Engineering', value: 4.3 },
        { label: 'Operations', value: 4.0 },
        { label: 'Sales', value: 3.8 },
        { label: 'Finance', value: 4.2 },
        { label: 'People', value: 4.4 },
      ],
    },
    table: {
      title: 'Reviews',
      description: 'H2 2026 review cycle',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'reviewer', label: 'Reviewer' },
        { key: 'score', label: 'KPI score' },
        { key: 'rating', label: 'Rating' },
      ],
      rows: [
        { id: 'k1', employee: demoEmployee.name, reviewer: 'Miguel Santos', score: '4.4', rating: 'Exceeds', status: 'In review' },
        { id: 'k2', employee: 'Bea Ramos', reviewer: 'COO', score: '4.1', rating: 'Meets', status: 'Completed' },
        { id: 'k3', employee: 'Carlo Dizon', reviewer: 'Rico Villanueva', score: '—', rating: '—', status: 'Not started' },
        { id: 'k4', employee: 'Dana Lim', reviewer: 'CFO', score: '4.2', rating: 'Meets', status: 'In review' },
        { id: 'k5', employee: 'Gino Navarro', reviewer: 'Miguel Santos', score: '—', rating: '—', status: 'Not started' },
      ],
    },
    actions: [
      { label: 'Start review', to: 'In review', when: ['Not started'], variant: 'primary' },
      { label: 'Complete', to: 'Completed', when: ['In review'], variant: 'primary' },
    ],
  },
  {
    slug: 'eval-surveys',
    group: 'Employee Development',
    label: 'Eval Surveys',
    title: 'Eval surveys',
    description: 'Pulse surveys, eNPS, and anonymous suggestions from your people.',
    stats: [
      { label: 'eNPS', value: '+42' },
      { label: 'Survey response rate', value: '86%' },
      { label: 'Open suggestions', value: '05' },
      { label: 'Recognitions this month', value: '37' },
    ],
    chart: {
      title: 'Engagement score',
      description: 'Monthly pulse, out of 100',
      unit: '',
      data: [
        { label: 'May', value: 72 },
        { label: 'Jun', value: 74 },
        { label: 'Jul', value: 73 },
        { label: 'Aug', value: 77 },
        { label: 'Sep', value: 80 },
      ],
    },
    table: {
      title: 'Surveys & suggestions',
      description: 'Latest items',
      columns: [
        { key: 'topic', label: 'Topic' },
        { key: 'type', label: 'Type' },
        { key: 'responses', label: 'Responses' },
        { key: 'date', label: 'Date' },
      ],
      rows: [
        { id: 'en1', topic: 'October pulse check', type: 'Survey', responses: '38 / 48', date: 'Oct 7', status: 'Open' },
        { id: 'en2', topic: 'More flexible Fridays', type: 'Suggestion', responses: '—', date: 'Oct 6', status: 'New' },
        { id: 'en3', topic: 'Better standing desks', type: 'Suggestion', responses: '—', date: 'Oct 2', status: 'New' },
        { id: 'en4', topic: 'Q3 engagement survey', type: 'Survey', responses: '45 / 47', date: 'Sep 15', status: 'Closed' },
      ],
    },
    actions: [
      { label: 'Close survey', to: 'Closed', when: ['Open'] },
      { label: 'Acknowledge', to: 'Acknowledged', when: ['New'], variant: 'primary' },
    ],
    create: {
      label: 'New survey',
      status: 'Open',
      fields: [
        { name: 'topic', label: 'Survey title' },
        { name: 'type', label: 'Type', type: 'select', options: ['Survey', 'Pulse'] },
        { name: 'date', label: 'Launch date', type: 'date' },
      ],
    },
  },
  {
    slug: 'offboarding',
    group: 'Employee Lifecycle',
    label: 'Offboarding & Clearance',
    title: 'Offboarding & clearance',
    description: 'Exit checklists, clearance sign-offs, and asset returns.',
    stats: [
      { label: 'In offboarding', value: '03' },
      { label: 'Pending sign-offs', value: '07' },
      { label: 'Assets to return', value: '04' },
      { label: 'Exit interviews', value: '02', hint: 'Scheduled' },
    ],
    table: {
      title: 'Clearance tracker',
      description: 'Departments must sign off before final pay',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'lastDay', label: 'Last day' },
        { key: 'reason', label: 'Reason' },
        { key: 'clearance', label: 'Sign-offs' },
      ],
      rows: [
        { id: 'of1', employee: 'Faye Tan', lastDay: 'Oct 15', reason: 'Resignation', clearance: '4 / 6', status: 'In progress' },
        { id: 'of2', employee: 'Paolo Garcia', lastDay: 'Oct 31', reason: 'Resignation', clearance: '1 / 6', status: 'In progress' },
        { id: 'of3', employee: 'Rina Castro', lastDay: 'Sep 30', reason: 'End of contract', clearance: '6 / 6', status: 'Cleared' },
      ],
    },
    actions: [{ label: 'Mark cleared', to: 'Cleared', when: ['In progress'], variant: 'primary' }],
    create: {
      label: 'Start offboarding',
      status: 'In progress',
      fields: [
        { name: 'employee', label: 'Employee' },
        { name: 'lastDay', label: 'Last day', type: 'date' },
        { name: 'reason', label: 'Reason', type: 'select', options: ['Resignation', 'End of contract', 'Retirement', 'Termination'] },
      ],
    },
  },
  {
    slug: 'final-pay',
    group: 'Employee Lifecycle',
    label: 'Final Pay',
    title: 'Final pay',
    description: 'Compute and release last pay within 30 days of separation.',
    stats: [
      { label: 'For computation', value: '02' },
      { label: 'For approval', value: '01' },
      { label: 'Released this year', value: '06' },
      { label: 'Avg. release time', value: '18d', hint: 'Legal limit 30d' },
    ],
    table: {
      title: 'Final pay',
      description: 'Includes prorated 13th month and leave conversion',
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'lastDay', label: 'Last day' },
        { key: 'amount', label: 'Amount' },
        { key: 'components', label: 'Components' },
      ],
      rows: [
        { id: 'fp1', employee: 'Rina Castro', lastDay: 'Sep 30', amount: '₱48,920', components: 'Salary, 13th month, 4d leave', status: 'For approval' },
        { id: 'fp2', employee: 'Faye Tan', lastDay: 'Oct 15', amount: '—', components: 'Pending clearance', status: 'Computing' },
        { id: 'fp3', employee: 'Paolo Garcia', lastDay: 'Oct 31', amount: '—', components: 'Pending clearance', status: 'Computing' },
        { id: 'fp4', employee: 'Leo Fernandez', lastDay: 'Aug 29', amount: '₱36,410', components: 'Salary, 13th month', status: 'Released' },
      ],
    },
    actions: [
      { label: 'Submit', to: 'For approval', when: ['Computing'] },
      { label: 'Approve', to: 'Approved', when: ['For approval'], variant: 'primary' },
      { label: 'Release', to: 'Released', when: ['Approved'], variant: 'primary' },
    ],
  },
  {
    slug: 'reports-analytics',
    group: 'Insights & System',
    label: 'Reports & Analytics',
    title: 'Reports & analytics',
    description: 'Workforce metrics and exportable reports for leadership and compliance.',
    stats: [
      { label: 'Turnover (YTD)', value: '6.2%' },
      { label: 'Absenteeism', value: '2.1%' },
      { label: 'Avg. tenure', value: '2.8y' },
      { label: 'Cost per hire', value: '₱18.4K' },
    ],
    chart: {
      title: 'Headcount trend',
      description: 'End of month, 2026',
      unit: 'people',
      data: [
        { label: 'May', value: 42 },
        { label: 'Jun', value: 43 },
        { label: 'Jul', value: 45 },
        { label: 'Aug', value: 46 },
        { label: 'Sep', value: 47 },
        { label: 'Oct', value: 48 },
      ],
    },
    table: {
      title: 'Reports',
      description: 'Generate on demand or on a schedule',
      columns: [
        { key: 'report', label: 'Report' },
        { key: 'category', label: 'Category' },
        { key: 'period', label: 'Period' },
        { key: 'owner', label: 'Owner' },
      ],
      rows: [
        { id: 'rp1', report: 'Monthly headcount', category: 'Workforce', period: 'Sep 2026', owner: 'Maria Santos', status: 'Ready' },
        { id: 'rp2', report: 'Attendance summary', category: 'Time', period: 'Oct 1 – 15', owner: 'Maria Santos', status: 'Scheduled' },
        { id: 'rp3', report: 'Payroll register', category: 'Payroll', period: 'Sep 16 – 30', owner: 'Dana Lim', status: 'Ready' },
        { id: 'rp4', report: 'Turnover analysis', category: 'Workforce', period: 'Q3 2026', owner: 'Maria Santos', status: 'Scheduled' },
      ],
    },
    actions: [{ label: 'Generate', to: 'Ready', when: ['Scheduled'], variant: 'primary' }],
    create: {
      label: 'New report',
      status: 'Scheduled',
      fields: [
        { name: 'report', label: 'Report name' },
        { name: 'category', label: 'Category', type: 'select', options: ['Workforce', 'Time', 'Payroll', 'Compliance'] },
        { name: 'period', label: 'Period' },
        { name: 'owner', label: 'Owner' },
      ],
    },
  },
  {
    slug: 'hr-settings',
    group: 'Insights & System',
    label: 'Settings',
    title: 'Settings',
    description: 'Company-wide policies that drive attendance, leave, and payroll rules.',
    stats: [
      { label: 'Policies', value: '08' },
      { label: 'Enabled', value: '07' },
      { label: 'Admins', value: '03' },
      { label: 'Last change', value: 'Oct 8' },
    ],
    table: {
      title: 'Policy rules',
      description: 'Changes apply from the next cutoff',
      columns: [
        { key: 'setting', label: 'Setting' },
        { key: 'category', label: 'Category' },
        { key: 'value', label: 'Value' },
        { key: 'updated', label: 'Updated' },
      ],
      rows: [
        { id: 'hs1', setting: 'Grace period', category: 'Attendance', value: '10 minutes', updated: 'Aug 1', status: 'Enabled' },
        { id: 'hs2', setting: 'Geofenced time-in', category: 'Attendance', value: '150 m radius', updated: 'Sep 2', status: 'Enabled' },
        { id: 'hs3', setting: 'Leave filing lead time', category: 'Leave', value: '3 working days', updated: 'Jan 5', status: 'Enabled' },
        { id: 'hs4', setting: 'Leave conversion', category: 'Leave', value: 'Up to 5 days / year', updated: 'Jan 5', status: 'Enabled' },
        { id: 'hs5', setting: 'Auto-approve OT under 1h', category: 'Overtime', value: 'Team lead only', updated: 'Oct 8', status: 'Disabled' },
        { id: 'hs6', setting: 'Payroll cutoff', category: 'Payroll', value: '15th & end of month', updated: 'Jan 5', status: 'Enabled' },
      ],
    },
    actions: [
      { label: 'Disable', to: 'Disabled', when: ['Enabled'] },
      { label: 'Enable', to: 'Enabled', when: ['Disabled'], variant: 'primary' },
    ],
  },
]

export function getHrModule(slug: string) {
  return hrModules.find((module) => module.slug === slug)
}
