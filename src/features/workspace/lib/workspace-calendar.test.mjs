import assert from 'node:assert/strict'
import test from 'node:test'
import { assignedShiftOn, nextWorkspaceWeek, proposedShiftMinimums, shiftHours, upcomingWorkspaceHolidays, workspaceDate, workspaceWeekday } from './workspace-calendar.ts'

test('Manila local date changes at 16:00 UTC', () => {
  assert.equal(workspaceDate(new Date('2026-12-09T15:59:59Z')), '2026-12-09')
  assert.equal(workspaceDate(new Date('2026-12-09T16:00:00Z')), '2026-12-10')
})

test('next week starts on Monday after the Manila reference day', () => {
  const sunday = workspaceDate(new Date('2026-12-13T15:59:59Z'))
  const monday = workspaceDate(new Date('2026-12-13T16:00:00Z'))
  assert.equal(workspaceWeekday(sunday), 7)
  assert.deepEqual(nextWorkspaceWeek(sunday), [
    '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20',
  ])
  assert.equal(nextWorkspaceWeek(monday)[0], '2026-12-21')
})

test('company holidays honor exact dates, recurrence, and leap years', () => {
  const holidays = [
    { id: 'old', name: 'Earlier date', date: '2026-12-09' },
    { id: 'holiday', name: 'Company holiday', date: '2026-12-10' },
    { id: 'newyear', name: 'Recurring year start', date: '01-01' },
    { id: 'leap', name: 'Leap day', date: '02-29' },
  ]
  assert.deepEqual(upcomingWorkspaceHolidays(holidays, '2026-12-10').map(({ date }) => date),
    ['2026-12-10', '2027-01-01', '2028-02-29'])
})

test('an overnight shift explicitly ends the next day', () => {
  assert.equal(shiftHours({ weekday: 1, start: '08:30', end: '17:30' }), '08:30–17:30')
  assert.equal(shiftHours({ weekday: 1, start: '22:00', end: '06:00' }), '22:00–06:00 (+1 day)')
})

test('assigned recurring shifts exclude today and allow dates beyond 14 days', () => {
  const shift = { weekday: 1, start: '22:00', end: '06:00' }
  const firstDate = '2026-12-15'
  assert.equal(assignedShiftOn([shift], '2026-12-14', firstDate), undefined)
  assert.equal(assignedShiftOn([shift], '2027-02-02', firstDate), undefined)
  assert.deepEqual(assignedShiftOn([shift], '2027-02-01', firstDate), shift)
})

test('proposed shifts start tomorrow in Manila and end after the start', () => {
  const now = new Date('2026-12-13T17:15:20Z')
  assert.deepEqual(proposedShiftMinimums(undefined, now), { start: '2026-12-15T00:00', end: '2026-12-15T00:00' })
  assert.deepEqual(proposedShiftMinimums('2026-12-14T23:59', now), { start: '2026-12-15T00:00', end: '2026-12-15T00:00' })
  assert.deepEqual(proposedShiftMinimums('2026-12-15T23:59', now), { start: '2026-12-15T00:00', end: '2026-12-16T00:00' })
})
