import test from 'node:test'
import assert from 'node:assert/strict'
import { demoCalendar, demoClockInstant, demoDate, demoDateKey, getDemoCalendar } from './scenario.ts'

test('the demo date, next week, next holiday, and next payday share the snapshot', () => {
  assert.equal(demoDate, '2026-10-09')
  assert.equal(demoCalendar.nextWeek[0], '2026-10-12')
  assert.equal(demoCalendar.nextWeek.at(-1), '2026-10-18')
  assert.equal(demoCalendar.upcomingHolidays[0].date, '2026-11-01')
  assert.equal(demoCalendar.nextPay?.payDate, '2026-10-15')
})

test('Manila midnight changes the local day before UTC midnight', () => {
  assert.equal(demoDateKey(new Date('2026-10-08T15:59:59.999Z')), '2026-10-08')
  assert.equal(demoDateKey(new Date('2026-10-08T16:00:00.000Z')), '2026-10-09')
})

test('Manila Sunday to Monday changes the upcoming calendar week', () => {
  const sunday = demoDateKey(new Date('2026-10-11T15:59:59Z'))
  const monday = demoDateKey(new Date('2026-10-11T16:00:00Z'))
  assert.equal(getDemoCalendar(sunday).nextWeek[0], '2026-10-12')
  assert.equal(getDemoCalendar(monday).nextWeek[0], '2026-10-19')
})

test('past holidays and pay dates drop out after a local day boundary', () => {
  const beforeMidnight = demoDateKey(new Date('2026-10-15T15:59:59Z'))
  const afterMidnight = demoDateKey(new Date('2026-10-15T16:00:00Z'))
  assert.equal(getDemoCalendar(beforeMidnight).nextPay?.payDate, '2026-10-15')
  assert.equal(getDemoCalendar(afterMidnight).nextPay?.payDate, '2026-10-31')
  assert.equal(getDemoCalendar('2026-11-02').upcomingHolidays[0].date, '2026-11-02')
  assert.equal(getDemoCalendar('2026-11-03').upcomingHolidays[0].date, '2026-11-30')
})

test('the simulated clock advances within the scenario and stops before Manila midnight', () => {
  assert.equal(demoClockInstant(0).toISOString(), '2026-10-09T02:00:00.000Z')
  assert.equal(demoClockInstant(1_000).toISOString(), '2026-10-09T02:00:01.000Z')
  const afterOneDay = demoClockInstant(24 * 60 * 60 * 1000)
  assert.equal(afterOneDay.toISOString(), '2026-10-09T15:59:59.999Z')
  assert.equal(demoDateKey(afterOneDay), demoDate)
})
