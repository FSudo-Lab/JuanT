export const bookingTimeZone = 'Asia/Manila'
const bookingWindowDays = 60
const isoDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: bookingTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
})

export const enquiryFields = [
  { name: 'fullName', label: 'Full name', type: 'text', autoComplete: 'name', maxLength: 120 },
  { name: 'email', label: 'Email address', type: 'email', autoComplete: 'email', maxLength: 254 },
  { name: 'contactNumber', label: 'Contact number', type: 'tel', autoComplete: 'tel', maxLength: 30 },
  { name: 'companyName', label: 'Company name', type: 'text', autoComplete: 'organization', maxLength: 150 },
  { name: 'companyAddress', label: 'Company address', type: 'text', autoComplete: 'street-address', maxLength: 300 },
  { name: 'position', label: 'Position', type: 'text', autoComplete: 'organization-title', maxLength: 120 },
] as const

type TextField = typeof enquiryFields[number]['name']
type BookingField = TextField | 'employeeCount' | 'date' | 'time'
export type BookingErrors = Partial<Record<BookingField, string>>
export type DemoBookingInput = Record<TextField, string> & { employeeCount: number; date: string; time: string }

export type BookingResult =
  | { status: 'invalid'; errors: BookingErrors }
  | { status: 'verification_failed' | 'rate_limited'; message: string }
  | { status: 'submitted' | 'slot_unavailable' | 'unavailable' }

export function bookingDateBounds(now = new Date()) {
  const min = isoDate.format(now)
  const lastDay = new Date(min + 'T00:00:00Z')
  lastDay.setUTCDate(lastDay.getUTCDate() + bookingWindowDays)
  return { min, max: lastDay.toISOString().slice(0, 10) }
}

export function isBookingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value
}

export function validateDemoBooking(form: FormData): { input: DemoBookingInput } | { errors: BookingErrors } {
  function readValue(name: BookingField) {
    const value = form.get(name)
    return typeof value === 'string' ? value.trim() : ''
  }

  const errors: BookingErrors = {}
  const fields: Record<TextField, string> = {
    fullName: '', email: '', contactNumber: '', companyName: '', companyAddress: '', position: '',
  }

  for (const { name, label, maxLength } of enquiryFields) {
    const value = readValue(name)
    fields[name] = value
    if (!value) errors[name] = 'Enter your ' + label.toLowerCase() + '.'
    else if (value.length > maxLength) errors[name] = 'Use ' + maxLength + ' characters or fewer.'
  }

  if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    errors.email = 'Enter an email address such as name@example.com.'
  }
  const phoneDigits = fields.contactNumber.replace(/\D/g, '').length
  if (!errors.contactNumber && (!/^\+?[0-9(). -]+$/.test(fields.contactNumber) || phoneDigits < 7 || phoneDigits > 15)) {
    errors.contactNumber = 'Enter a valid contact number with 7 to 15 digits.'
  }

  const count = readValue('employeeCount')
  const employeeCount = Number(count)
  if (!/^\d{1,7}$/.test(count) || employeeCount < 1 || employeeCount > 1_000_000) {
    errors.employeeCount = 'Enter a whole number between 1 and 1,000,000.'
  }

  const date = readValue('date')
  const time = readValue('time')
  const { min, max } = bookingDateBounds()
  if (!isBookingDate(date) || date < min || date > max) {
    errors.date = 'Choose a date within the booking calendar.'
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    errors.time = 'Choose an available time.'
  }

  if (Object.keys(errors).length) return { errors }
  return { input: { ...fields, employeeCount, date, time } }
}
