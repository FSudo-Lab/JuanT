import test from 'node:test'
import assert from 'node:assert/strict'
import { validateRequest, isRequestType, requestForms } from './request-contract.ts'
import { countLeaveDays, emptyPolicies, leaveDocumentRule, leaveTypes, validatePolicies } from '../../hr/lib/policy-contract.ts'

function validate(type, values) {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return validateRequest(type, data)
}
const samples = {
  leave: { leave_type: 'Vacation', start_date: '2026-12-04', end_date: '2026-12-05', reason: 'Family' },
  overtime: { starts_at: '2026-12-04T22:00', ends_at: '2026-12-05T02:00', utc_offset: '+08:00', reason: 'Release' },
  attendance_correction: { attendance_date: '2026-12-04', corrected_time_in: '2026-12-04T22:00', corrected_time_out: '2026-12-05T06:00', utc_offset: '+08:00', reason: 'Missed punch' },
  schedule_change: { current_schedule: '2026-12-04 16:00–00:00 (+1 day)', starts_at: '2026-12-04T22:00', ends_at: '2026-12-05T06:00', utc_offset: '+08:00', reason: 'Shift swap' },
  certificate_of_employment: { purpose: 'Housing', date_needed: '2026-12-10' },
  reimbursement: { expense_date: '2026-12-03', category: 'Transport', description: 'Client visit', amount: '123.45', currency: 'php' },
}
for (const [type, values] of Object.entries(samples)) {
  test(`${type}: valid submission and required fields`, () => {
    assert.deepEqual(validate(type, values).errors, {})
    assert.ok(Object.keys(validate(type, {}).errors).length > 0)
  })
}
test('overnight dates retain the explicit timezone', () => {
  assert.equal(validate('overtime', samples.overtime).details.ends_at, '2026-12-05T02:00+08:00')
  assert.ok(validate('overtime', { ...samples.overtime, ends_at: '2026-12-04T20:00' }).errors.ends_at)
  assert.ok(validate('overtime', { ...samples.overtime, utc_offset: '' }).errors.utc_offset)
})
test('schedule changes require and retain the selected shift', () => {
  const { current_schedule, ...request } = samples.schedule_change
  assert.ok(validate('schedule_change', request).errors.current_schedule)
  assert.equal(validate('schedule_change', { ...request, current_schedule }).details.current_schedule, current_schedule)
})
test('calendar validation rejects normalized invalid dates and reversed leave', () => {
  assert.ok(validate('leave', { ...samples.leave, start_date: '2026-02-30' }).errors.start_date)
  assert.ok(validate('leave', { ...samples.leave, end_date: '2026-12-01' }).errors.end_date)
})
test('correction requires a punch and ordered timestamps', () => {
  assert.ok(validate('attendance_correction', { attendance_date: '2026-12-04', reason: 'Test', utc_offset: '+08:00' }).errors.corrected_time_in)
  assert.ok(validate('attendance_correction', { ...samples.attendance_correction, corrected_time_out: '2026-12-04T20:00' }).errors.corrected_time_out)
})
test('money validation rejects invalid amounts and normalizes currency', () => {
  for (const amount of ['-1','0','1.234','NaN','Infinity','1e3','10000000000']) {
    assert.ok(validate('reimbursement', { ...samples.reimbursement, amount }).errors.amount)
  }
  const result = validate('reimbursement', samples.reimbursement)
  assert.equal(result.details.currency, 'PHP')
  assert.equal(result.details.amount, 123.45)
})
test('fixed dropdown options validate on the server and include Other where applicable', () => {
  for (const [type, field] of [['leave', 'leave_type'], ['certificate_of_employment', 'purpose'], ['reimbursement', 'category'], ['reimbursement', 'currency']]) {
    assert.ok(validate(type, { ...samples[type], [field]: 'Unlisted option' }).errors[field])
    assert.ok(validate(type, { ...samples[type], [field]: '' }).errors[field])
    if (field !== 'currency') assert.equal(validate(type, { ...samples[type], [field]: 'Other' }).errors[field], undefined)
  }
})
test('COE Other requires a custom purpose and stores it in the existing purpose field', () => {
  const other = { ...samples.certificate_of_employment, purpose: 'Other' }
  for (const purpose_other of [undefined, '', '   ', 'a'.repeat(2001)]) {
    assert.ok(validate('certificate_of_employment', purpose_other === undefined ? other : { ...other, purpose_other }).errors.purpose_other)
  }

  assert.deepEqual(validate('certificate_of_employment', { ...other, purpose_other: '  Professional registration  ' }), {
    details: { ...other, purpose: 'Professional registration' },
    errors: {},
  })
  assert.deepEqual(
    validate('certificate_of_employment', { ...samples.certificate_of_employment, purpose_other: 'Ignored' }).details,
    samples.certificate_of_employment,
  )
})
test('reimbursement Other requires a custom category and stores it as the expense category', () => {
  const other = { ...samples.reimbursement, category: 'Other' }
  assert.ok(validate('reimbursement', other).errors.category_other)
  assert.ok(validate('reimbursement', { ...other, category_other: '   ' }).errors.category_other)
  assert.deepEqual(validate('reimbursement', { ...other, category_other: '  Professional dues  ' }), {
    details: { ...other, category: 'Professional dues', currency: 'PHP', amount: 123.45 },
    errors: {},
  })
  assert.equal(validate('reimbursement', { ...samples.reimbursement, category_other: 'Ignored' }).details.category, 'Transport')
})
test('ignores caller-supplied identity/status and rejects unknown types', () => {
  const result = validate('leave', { ...samples.leave, status: 'Approved', requester_user_id: 'other' })
  assert.equal(result.details.status, undefined)
  assert.equal(result.details.requester_user_id, undefined)
  for (const value of ['__proto__', 'constructor', 'toString', 'unknown']) assert.equal(isRequestType(value), false)
})


test('leave document policies match selectable types and use the company day count', () => {
  assert.deepEqual(leaveTypes, requestForms.leave.fields[0].options)
  const calendar = { ...emptyPolicies(), country: 'Philippines', timeZone: 'Asia/Manila' }
  const rules = { Sick: { enabled: true, minimumDays: 3 }, Other: { enabled: true, minimumDays: 2 } }
  const { settings } = validatePolicies({ ...calendar, leaveDocuments: rules })
  assert.deepEqual(settings.leaveDocuments, rules)
  const sick = leaveDocumentRule(settings.leaveDocuments, ' sick ')
  assert.equal(countLeaveDays('2026-12-18', '2026-12-21', settings) >= sick.minimumDays, false)
  assert.equal(countLeaveDays('2026-12-18', '2026-12-22', settings) >= sick.minimumDays, true)
  assert.equal(leaveDocumentRule(settings.leaveDocuments, 'Study leave').minimumDays, 2)
  assert.equal(leaveDocumentRule(settings.leaveDocuments, 'Vacation').enabled, false)
  assert.equal(leaveDocumentRule(undefined, 'Sick').enabled, false)
  assert.ok(validatePolicies({ ...calendar, leaveDocuments: { Sick: { enabled: true, minimumDays: 0 } } }).errors['leaveDocuments.Sick'])
  assert.ok(validatePolicies({ ...calendar, leaveDocuments: { Sick: { enabled: true, minimumDays: 1.5 } } }).errors['leaveDocuments.Sick'])
})

test('working-day leave compares the assigned schedule against the company calendar', () => {
  const calendar = { ...emptyPolicies(), excludeHolidays: false }
  const start = '2026-12-18', end = '2026-12-21'
  assert.equal(countLeaveDays(start, end, calendar), 2)
  assert.equal(countLeaveDays(start, end, calendar, [5, 6, 7]), 3)
  assert.equal(countLeaveDays(start, end, calendar, [6]), 1)
  assert.equal(countLeaveDays(start, end, calendar, []), 2)
  assert.equal(countLeaveDays(start, end, { ...calendar, countingMethod: 'calendar_days' }, [6]), 4)
  assert.equal(countLeaveDays(start, end, { ...calendar, excludeHolidays: true, holidays: [{ id: 'holiday', name: 'Holiday', date: '12-19' }] }, [5, 6, 7]), 2)
})
