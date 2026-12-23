export const reimbursementCurrencies = {
  PHP: 'Philippine peso',
  USD: 'US dollar',
  EUR: 'Euro',
  SGD: 'Singapore dollar',
  AUD: 'Australian dollar',
} as const

export type ReimbursementCurrency = keyof typeof reimbursementCurrencies
export type ReimbursementMinimums = Partial<Record<ReimbursementCurrency, number>>
export const reimbursementCurrencyCodes = Object.keys(reimbursementCurrencies) as ReimbursementCurrency[]

export function formatReimbursementMinimum(amount: number, currency: ReimbursementCurrency) {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency, currencyDisplay: 'code' }).format(amount)
}

export type RequestField = { name: string; label: string; type: 'text' | 'date' | 'datetime-local' | 'number' | 'select' | 'schedule-calendar'; optional?: boolean; options?: readonly string[]; showWhen?: { field: string; value: string }; saveAs?: string }
export const requestForms = {
  leave: { label: 'Leave', fields: [
    { name: 'leave_type', label: 'Leave type', type: 'select', options: ['Vacation', 'Sick', 'Emergency', 'Maternity', 'Paternity', 'Bereavement', 'Unpaid', 'Other'] },
    { name: 'leave_type_other', label: 'Please Specify', type: 'text', showWhen: { field: 'leave_type', value: 'Other' }, saveAs: 'leave_type' },
    { name: 'start_date', label: 'Start date', type: 'date' },
    { name: 'end_date', label: 'End date', type: 'date' },
    { name: 'reason', label: 'Reason', type: 'text' },
  ] },
  overtime: { label: 'Overtime', fields: [
    { name: 'starts_at', label: 'Start date and time', type: 'datetime-local' },
    { name: 'ends_at', label: 'End date and time', type: 'datetime-local' },
    { name: 'reason', label: 'Reason', type: 'text' },
  ] },
  attendance_correction: { label: 'Attendance correction', fields: [
    { name: 'attendance_date', label: 'Attendance date', type: 'date' },
    { name: 'corrected_time_in', label: 'Corrected time-in date and time', type: 'datetime-local', optional: true },
    { name: 'corrected_time_out', label: 'Corrected time-out date and time', type: 'datetime-local', optional: true },
    { name: 'reason', label: 'Reason', type: 'text' },
  ] },
  schedule_change: { label: 'Schedule change', fields: [
    { name: 'current_schedule', label: 'Schedule to change', type: 'schedule-calendar' },
    { name: 'starts_at', label: 'Proposed shift start date and time', type: 'datetime-local' },
    { name: 'ends_at', label: 'Proposed shift end date and time', type: 'datetime-local' },
    { name: 'reason', label: 'Reason', type: 'text' },
  ] },
  certificate_of_employment: { label: 'Certificate of Employment', fields: [
    { name: 'purpose', label: 'Purpose', type: 'select', options: ['Employment', 'Housing', 'Loan application', 'Visa application', 'Bank account', 'Other'] },
    { name: 'purpose_other', label: 'Please Specify', type: 'text', showWhen: { field: 'purpose', value: 'Other' }, saveAs: 'purpose' },
    { name: 'date_needed', label: 'Date needed', type: 'date' },
    { name: 'remarks', label: 'Remarks', type: 'text', optional: true },
  ] },
  reimbursement: { label: 'Reimbursement', fields: [
    { name: 'expense_date', label: 'Expense date', type: 'date' },
    { name: 'category', label: 'Expense category', type: 'select', options: ['Transport', 'Meals', 'Accommodation', 'Office supplies', 'Communication', 'Training', 'Other'] },
    { name: 'category_other', label: 'Please Specify', type: 'text', showWhen: { field: 'category', value: 'Other' }, saveAs: 'category' },
    { name: 'description', label: 'Description', type: 'text' },
    { name: 'currency', label: 'Currency', type: 'select', options: reimbursementCurrencyCodes },
    { name: 'amount', label: 'Amount', type: 'number' },
  ] },
} satisfies Record<string, { label: string; fields: RequestField[] }>

export type RequestType = keyof typeof requestForms
export type RequestDetails = Record<string, string | number>
export type RequestState = { message: string; errors?: Record<string, string>; id?: string; reimbursementMinimums?: ReimbursementMinimums; amountErrorCurrency?: string }
export function isRequestType(value: string): value is RequestType {
  return Object.hasOwn(requestForms, value)
}
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
}

export function validateRequest(type: RequestType, data: FormData) {
  const details: RequestDetails = {}
  const errors: Record<string, string> = {}
  const fields: readonly RequestField[] = requestForms[type].fields
  const offset = String(data.get('utc_offset') ?? '')
  const hasTimes = fields.some(field => field.type === 'datetime-local')
  if (hasTimes && !/^[+-](?:0\d|1[0-4]):[0-5]\d$/.test(offset)) errors.utc_offset = 'Enter an offset such as +08:00.'
  for (const field of fields) {
    if (field.showWhen && details[field.showWhen.field] !== field.showWhen.value) continue
    const raw = data.get(field.name)
    const value = typeof raw === 'string' ? raw.trim() : ''
    if (!value) {
      if (!field.optional) errors[field.name] = `${field.label} is required.`
      continue
    }
    if (value.length > 2000) { errors[field.name] = 'Use 2,000 characters or fewer.'; continue }
    const normalized = field.name === 'currency' ? value.toUpperCase() : value
    if (field.options && !field.options.includes(normalized)) errors[field.name] = `Choose a listed ${field.label.toLowerCase()}.`
    if (field.type === 'date' && !validDate(value)) errors[field.name] = 'Enter a valid date.'
    if (field.type === 'datetime-local') {
      const timestamp = `${value}${offset}`
      if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || !validDate(value.slice(0, 10)) || !Number.isFinite(Date.parse(timestamp))) {
        errors[field.name] = 'Enter a valid date and time.'
      }
      details[field.name] = timestamp
    } else if (field.type === 'number') {
      if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) <= 0 || Number(value) > 9999999999.99) errors[field.name] = 'Enter a positive amount with at most two decimal places.'
      details[field.name] = Number(value)
    } else details[field.saveAs ?? field.name] = normalized
  }
  if (type === 'reimbursement' && !/^[A-Z]{3}$/.test(String(details.currency ?? ''))) errors.currency = 'Use a three-letter currency code, such as PHP.'
  if (type === 'leave' && details.start_date && details.end_date && details.end_date < details.start_date) errors.end_date = 'End date must be on or after start date.'
  if (details.starts_at && details.ends_at && Date.parse(String(details.ends_at)) <= Date.parse(String(details.starts_at))) errors.ends_at = 'End must follow start. For overnight work, select the following date.'
  if (type === 'attendance_correction') {
    if (!details.corrected_time_in && !details.corrected_time_out) errors.corrected_time_in = 'Provide at least one corrected time.'
    if (details.corrected_time_in && details.corrected_time_out && Date.parse(String(details.corrected_time_out)) <= Date.parse(String(details.corrected_time_in))) errors.corrected_time_out = 'Time-out must follow time-in.'
  }
  return { details, errors }
}

export function reimbursementReceiptHref(organizationId: string, requestId: string) {
  return '/api/workspaces/' + organizationId + '/reimbursement-receipts/' + requestId
}

export function leaveDocumentHref(organizationId: string, requestId: string) {
  return '/api/workspaces/' + organizationId + '/leave-documents/' + requestId
}
