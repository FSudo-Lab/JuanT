import { demoLeaveRequests } from './employee-data'
import { demoDate, demoHolidays, demoWeekday } from './scenario'
import { dayKeys, dayLabels, demoEmployee, dayMinutes } from './team-roster'

export type RecordType = 'Regular' | 'Rest Day' | 'Holiday' | 'Leave' | 'Absent'
export type RecordStatus = 'On time' | 'Late' | 'Undertime' | 'Approved'

export type RecordLocation = { place: string; source: string }

export type AttendanceRecord = {
  date: string
  weekday: string
  type: RecordType
  note?: string
  status?: RecordStatus
  timeIn?: string
  timeOut?: string
  inLocation?: RecordLocation
  outLocation?: RecordLocation
  hours: number | null
  breakHours: number | null
  ot: number | null
  late: number | null
  total: number | null
}

export type AttendanceMonth = { key: string; label: string; records: AttendanceRecord[] }

export type ManualRequest = {
  id: string
  date: string
  kind: string
  requested: string
  reason: string
  status: 'Pending' | 'Approved' | 'Declined'
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const approvedLeaves = demoLeaveRequests.filter(({ status }) => status === 'Approved')
const clockMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
const absences = new Set(['2026-08-26'])

const pad = (value: number) => String(value).padStart(2, '0')
const round2 = (value: number) => Math.round(value * 100) / 100

function seeded(seed: number) {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

function formatClock(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${pad(hour12)}:${pad(m)} ${suffix}`
}

function emptyRecord(date: string, weekday: string, type: RecordType, note?: string): AttendanceRecord {
  return { date, weekday, type, note, hours: null, breakHours: null, ot: null, late: null, total: null }
}

function buildMonth(year: number, month: number): AttendanceMonth {
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const records: AttendanceRecord[] = []

  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${year}-${pad(month + 1)}-${pad(day)}`
    const dayKey = dayKeys[demoWeekday(date)]
    const weekday = dayLabels[dayKey].short
    const workDay = demoEmployee.schedule.days[dayKey]
    const holiday = demoHolidays.find((item) => item.date === date)
    if (holiday) {
      records.push(emptyRecord(date, weekday, 'Holiday', holiday.name))
      continue
    }

    if (!workDay.working) {
      records.push(emptyRecord(date, weekday, 'Rest Day'))
      continue
    }
    if (date >= demoDate) {
      records.push(emptyRecord(date, weekday, 'Regular', date === demoDate ? 'Today’s demo record' : 'Scheduled'))
      continue
    }
    const plannedHours = Math.max(0, dayMinutes(workDay) - (workDay.split ? 0 : demoEmployee.schedule.breakMinutes)) / 60
    const leave = approvedLeaves.find(({ start, end }) => start <= date && date <= end)
    if (leave) {
      records.push({ ...emptyRecord(date, weekday, 'Leave', leave.type), status: 'Approved', hours: plannedHours, total: plannedHours })
      continue
    }
    if (absences.has(date)) {
      records.push({ ...emptyRecord(date, weekday, 'Absent'), hours: 0, total: 0 })
      continue
    }

    const seed = year * 10000 + (month + 1) * 100 + day
    const shiftStart = clockMinutes(workDay.shift.start)
    const shiftEnd = clockMinutes(workDay.split ? workDay.second.end : workDay.shift.end)
    const inMinutes = shiftStart - 16 + Math.floor(seeded(seed) * 24)
    const outRoll = seeded(seed * 3)
    let outMinutes = shiftEnd + Math.floor(seeded(seed * 7) * 12)
    if (outRoll < 0.18) outMinutes = shiftEnd + 30 + Math.floor(seeded(seed * 11) * 90)
    else if (outRoll > 0.94) outMinutes = shiftEnd - 40 - Math.floor(seeded(seed * 13) * 30)

    const late = round2(Math.max(0, inMinutes - shiftStart) / 60)
    const undertime = round2(Math.max(0, shiftEnd - outMinutes) / 60)
    const overtimeMinutes = Math.max(0, outMinutes - shiftEnd)
    const ot = overtimeMinutes >= 30 ? Math.floor(overtimeMinutes / 30) * 0.5 : 0
    const hours = round2(Math.max(0, plannedHours - late - undertime))

    const remote = demoEmployee.remoteDays?.includes(dayKey) ?? false
    const place = remote ? 'Remote · Quezon City' : 'Makati HQ · Ayala Ave'
    const accuracy = (n: number) => `${5 + Math.floor(seeded(seed * n) * 16)} m`

    records.push({
      date,
      weekday,
      type: 'Regular',
      status: late > 0 ? 'Late' : undertime > 0 ? 'Undertime' : 'On time',
      timeIn: formatClock(inMinutes),
      timeOut: formatClock(outMinutes),
      inLocation: { place, source: `Device · ±${accuracy(17)}` },
      outLocation: { place, source: `Device · ±${accuracy(19)}` },
      hours,
      breakHours: workDay.split ? 0 : demoEmployee.schedule.breakMinutes / 60,
      ot,
      late,
      total: round2(hours + ot),
    })
  }

  return { key: `${year}-${pad(month + 1)}`, label: `${MONTHS[month]} ${year}`, records }
}

const [demoYear, demoMonth] = demoDate.split('-').map(Number)
export const attendanceMonths: AttendanceMonth[] = [2, 1, 0].map((monthsBefore) => {
  const month = new Date(Date.UTC(demoYear, demoMonth - 1 - monthsBefore, 1))
  return buildMonth(month.getUTCFullYear(), month.getUTCMonth())
})

export const manualRequests: ManualRequest[] = [
  { id: 'MAN-0218', date: '2026-10-08', kind: 'Undertime', requested: 'Out 04:10 PM', reason: 'Medical appointment', status: 'Approved' },
  { id: 'MAN-0211', date: '2026-09-18', kind: 'Missed time-out', requested: 'Out 05:34 PM', reason: 'Phone battery died before clock-out', status: 'Approved' },
  { id: 'MAN-0207', date: '2026-09-09', kind: 'Missed time-in', requested: 'In 08:26 AM', reason: 'Location services were off', status: 'Approved' },
  { id: 'MAN-0199', date: '2026-08-26', kind: 'Attendance correction', requested: 'In 08:30 AM · Out 05:30 PM', reason: 'Field visit at client site', status: 'Declined' },
]
