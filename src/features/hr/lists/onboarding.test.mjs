import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// J-55: Complete onboarding form rules and Onboarding summary stats.
const dir = mkdtempSync(join(tmpdir(), 'juant-onboarding-'))
const compile = (name) => ts.transpileModule(readFileSync(new URL('./' + name, import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
writeFileSync(join(dir, 'contract.mjs'), compile('contract.ts'))
writeFileSync(join(dir, 'onboarding-contract.mjs'), compile('onboarding-contract.ts').replace("from './contract'", "from './contract.mjs'"))
const onboarding = await import(pathToFileURL(join(dir, 'onboarding-contract.mjs')).href)

const read = (values, days = []) => onboarding.readCompleteOnboarding((name) => values[name], (name) => (name === 'weekday' ? days : []))
const toManila = (timestamp) => new Date(Date.parse(timestamp) + 8 * 3600_000).toISOString().slice(0, 10)
const row = (status, statusDates = {}, createdAt = '2026-12-01T00:00:00Z') => ({ id: Math.random() + '', status, fields: {}, createdAt, statusDates })

test('employee number and company email are required; the company email must be valid', () => {
  assert.deepEqual(Object.keys(read({}).errors).sort(), ['companyEmail', 'employeeNumber'])
  for (const email of ['ana', 'ana@example', 'ana @example.com', 'ana@juant.demo']) {
    assert.match(read({ employeeNumber: 'E-1', companyEmail: email }).errors.companyEmail, /valid company email/, email)
  }
  assert.match(read({ employeeNumber: 'x'.repeat(65), companyEmail: 'a@co.ph' }).errors.employeeNumber, /64/)
  assert.deepEqual(read({ employeeNumber: ' E-1 ', companyEmail: ' Ana@Company.PH ' }).input,
    { employeeNumber: 'E-1', companyEmail: 'ana@company.ph', weekdays: [], start: null, end: null })
})

test('the schedule needs valid days and two different times when days are chosen', () => {
  const base = { employeeNumber: 'E-1', companyEmail: 'ana@company.ph' }
  assert.deepEqual(read({ ...base, start: '08:00', end: '17:00' }, ['5', '1', '3', '1']).input.weekdays, [1, 3, 5])
  assert.equal(read({ ...base, start: '08:00', end: '17:00' }, ['1']).input.start, '08:00')
  assert.equal(read({ ...base, start: '22:00', end: '06:00' }, ['1']).input.end, '06:00', 'overnight shifts are allowed')
  assert.match(read({ ...base, start: '08:00', end: '08:00' }, ['1']).errors.schedule, /two different/)
  assert.match(read({ ...base, start: '', end: '17:00' }, ['1']).errors.schedule, /two different/)
  assert.match(read({ ...base, start: '08:00', end: '17:00' }, ['8']).errors.schedule, /valid work days/)
  assert.deepEqual(read({ ...base, start: '08:00', end: '08:00' }).input.weekdays, [], 'no days means no schedule yet')
})

test('the schedule presets are Mon-Fri, Mon-Sat and All week', () => {
  assert.deepEqual(onboarding.schedulePresets.map((preset) => [preset.label, preset.days.join('')]),
    [['Mon–Fri', '12345'], ['Mon–Sat', '123456'], ['All week', '1234567']])
})

test('Onboarding summary stats come from the saved dates', () => {
  const today = '2026-12-22'
  const items = [
    row('Not started', { 'Not started': '2026-12-20T02:00:00Z' }),
    row('In progress', { 'Not started': '2026-11-28T02:00:00Z', 'In progress': '2026-12-02T02:00:00Z' }),
    row('Completed', { 'Not started': '2026-12-01T02:00:00Z', Completed: '2026-12-11T02:00:00Z' }),
    row('Completed', { 'Not started': '2026-12-10T02:00:00Z', Completed: '2026-12-14T17:00:00Z' }),
    row('Completed', { 'Not started': '2026-11-01T02:00:00Z', Completed: '2026-11-21T02:00:00Z' }),
    row('Completed', {}, '2026-12-05T00:00:00Z'),
  ]
  const result = onboarding.onboardingInsights(items, today, toManila)
  assert.equal(result.inOnboarding, 2)
  assert.equal(result.completedThisMonth, 2, 'November completions and rows without a Completed date are not counted')
  assert.equal(result.averageDaysToComplete, 11.7, '10, 5 (Dec 15 in Manila) and 20 days')
  assert.equal(result.completedCount, 3)
  assert.equal(result.newThisMonth, 4, 'entered in December, falling back to the created date')
  assert.equal(onboarding.onboardingInsights([], today, toManila).averageDaysToComplete, null)
})
