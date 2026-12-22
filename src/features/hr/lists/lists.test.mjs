import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Compile the real config, contract, recruitment insights and server actions into a temporary
// folder. The database helpers, cache revalidation, department lookup, Manila date and uuid
// pattern imports are replaced with test doubles, so no Next.js server or Supabase is needed.
const dir = mkdtempSync(join(tmpdir(), 'juant-hr-lists-'))
const compile = (name) => ts.transpileModule(readFileSync(new URL('./' + name, import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
writeFileSync(join(dir, 'config.mjs'), compile('config.ts'))
writeFileSync(join(dir, 'contract.mjs'), compile('contract.ts'))
writeFileSync(join(dir, 'recruitment-insights.mjs'), compile('recruitment-insights.ts').replace("from './contract'", "from './contract.mjs'"))
writeFileSync(join(dir, 'actions.mjs'), compile('actions.ts')
  .replace(/^'use server';/, '')
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = (path) => globalThis.__hrList.paths.push(path);')
  .replace(/import \{ uuidPattern \} from '@\/features\/employee\/lib\/request-contract';/,
    'const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;')
  .replace(/import \{ addHrListItem, setHrListItemStatus \} from '@\/lib\/supabase\/hr-lists';/,
    'const addHrListItem = (...args) => globalThis.__hrList.add(...args); const setHrListItemStatus = (...args) => globalThis.__hrList.move(...args);')
  .replace(/import \{ listActiveDepartments \} from '@\/lib\/supabase\/departments';/,
    'const listActiveDepartments = async (...args) => globalThis.__hrList.departments(...args);')
  .replace(/import \{ workspaceDate \} from '@\/features\/workspace\/lib\/workspace-calendar';/,
    'const workspaceDate = () => globalThis.__hrList.today;')
  .replace("from './config'", "from './config.mjs'")
  .replace("from './contract'", "from './contract.mjs'"))

const { hrListConfigs, hrListKeyForSection, isHrListKey } = await import(pathToFileURL(join(dir, 'config.mjs')).href)
const contract = await import(pathToFileURL(join(dir, 'contract.mjs')).href)
const insights = await import(pathToFileURL(join(dir, 'recruitment-insights.mjs')).href)
const actions = await import(pathToFileURL(join(dir, 'actions.mjs')).href)

const org = '11111111-1111-4111-8111-111111111111'
const item = '22222222-2222-4222-8222-222222222222'
const submission = '33333333-3333-4333-8333-333333333333'
const engineering = '44444444-4444-4444-8444-444444444444'
const archived = '55555555-5555-4555-8555-555555555555'
const today = '2026-12-22'

function fake({ add = { ok: true, id: item }, move = { ok: true }, departments = [{ id: engineering, name: 'Engineering' }] } = {}) {
  globalThis.__hrList = {
    paths: [], calls: [], today,
    add: async (...args) => { globalThis.__hrList.calls.push(['add', ...args]); return add },
    move: async (...args) => { globalThis.__hrList.calls.push(['move', ...args]); return move },
    departments: async () => departments,
  }
  return globalThis.__hrList
}

const form = (values) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}
const candidate = (overrides = {}) => ({
  submissionId: submission, candidate: 'Ana Reyes', personalEmail: 'ana.reyes@example.com', role: 'Developer',
  department: engineering, source: 'LinkedIn', applied: '2026-12-20', ...overrides,
})
const row = (status, fields = {}, statusDates = {}) => ({ id: status + Math.random(), status, fields, createdAt: '2026-12-01T00:00:00Z', statusDates })

test('every page configuration is internally consistent', () => {
  for (const [key, config] of Object.entries(hrListConfigs)) {
    assert.equal(config.key, key)
    assert.ok(config.columns.length > 0)
    assert.ok(config.statuses.includes(config.add.initialStatus), key + ' initial status is listed')
    for (const move of config.moves) {
      assert.ok(config.statuses.includes(move.to), key + ' move target ' + move.to + ' is listed')
      for (const from of move.from) assert.ok(config.statuses.includes(from), key + ' move source ' + from + ' is listed')
    }
    const fieldNames = new Set(config.add.fields.map((field) => field.name))
    for (const column of config.columns) assert.ok(fieldNames.has(column.key), key + ' column ' + column.key + ' has a form field')
    for (const field of config.add.fields) if (field.other) assert.ok(field.options.includes(field.other.value), key + ' ' + field.name + ' offers its Others value')
  }
})

test('section lookup only matches the three list pages', () => {
  assert.equal(hrListKeyForSection('onboarding'), 'onboarding')
  assert.equal(hrListKeyForSection('offboarding'), 'offboarding')
  assert.equal(hrListKeyForSection('recruitment'), 'recruitment')
  for (const section of ['constructor', 'toString', '__proto__', 'payroll-runs', '']) {
    assert.equal(hrListKeyForSection(section), undefined, section)
  }
  assert.equal(isHrListKey('constructor'), false)
})

test('Recruitment shows only the moves allowed for each stage', () => {
  const config = hrListConfigs.recruitment
  assert.deepEqual(contract.movesForStatus(config, 'Screening').map((move) => move.label), ['Move to interview', 'Reject'])
  assert.deepEqual(contract.movesForStatus(config, 'Interview').map((move) => move.label), ['Send offer', 'Reject'])
  assert.deepEqual(contract.movesForStatus(config, 'Offer').map((move) => move.label), ['Mark hired', 'Reject'])
  assert.deepEqual(contract.movesForStatus(config, 'Hired'), [])
  assert.deepEqual(contract.movesForStatus(config, 'Rejected'), [])
  assert.equal(contract.findHrListMove(config, 'Screening', 'Hired'), undefined)
  assert.equal(contract.findHrListMove(config, 'Hired', 'Rejected'), undefined)
})

test('the Recruitment Add form requires every field and checks email, department, source and date', () => {
  const config = hrListConfigs.recruitment
  const departments = [{ id: engineering, name: 'Engineering' }]
  const read = (values) => contract.readHrListFields(config, (name) => values[name], { departments, today })

  assert.deepEqual(read(candidate()), { fields: {
    candidate: 'Ana Reyes', personalEmail: 'ana.reyes@example.com', role: 'Developer', department: engineering, source: 'LinkedIn', applied: '2026-12-20',
  } })
  const empty = read({})
  assert.deepEqual(Object.keys(empty.errors).sort(), ['applied', 'candidate', 'department', 'personalEmail', 'role', 'source'])

  for (const email of ['ana', 'ana@', 'ana@example', 'a b@example.com', 'ana@example.com\nBcc: x@example.com']) {
    assert.match(read(candidate({ personalEmail: email })).errors.personalEmail, /valid email/, email)
  }
  assert.match(read(candidate({ department: archived })).errors.department, /active department/, 'inactive or unknown departments are rejected')
  assert.match(read(candidate({ source: 'Facebook' })).errors.source, /listed options/)
  assert.match(read(candidate({ applied: '2026-12-23' })).errors.applied, /future/)
  assert.match(read(candidate({ applied: '2026-02-30' })).errors.applied, /valid date/)
})

test('choosing Others requires the source text, which the table shows instead', () => {
  const config = hrListConfigs.recruitment
  const read = (values) => contract.readHrListFields(config, (name) => values[name], { departments: [{ id: engineering, name: 'Engineering' }], today })
  assert.equal(read(candidate({ source: 'Others' })).errors.sourceOther, 'Enter where the candidate came from.')
  const ok = read(candidate({ source: 'Others', sourceOther: '  Job fair ' }))
  assert.equal(ok.fields.sourceOther, 'Job fair')
  assert.equal(contract.displayHrListValue(config, 'source', ok.fields), 'Job fair')
  assert.equal(read(candidate({ source: 'Referral', sourceOther: 'ignored' })).fields.sourceOther, undefined, 'the text is only kept for Others')
})

test('departments show their current name, including inactive ones, and search matches what is shown', () => {
  const config = hrListConfigs.recruitment
  const names = new Map([[engineering, 'Engineering'], [archived, 'Old Team']])
  const fields = { candidate: 'Ana', role: 'Dev', department: archived, source: 'Others', sourceOther: 'Job fair', applied: '2026-12-20' }
  assert.equal(contract.displayHrListValue(config, 'department', fields, names), 'Old Team')
  assert.equal(contract.displayHrListValue(config, 'department', { department: 'gone' }, names), 'Unknown department')
  assert.equal(contract.displayHrListValue(config, 'applied', fields), 'Dec 20, 2026')
  const text = contract.hrListSearchText(config, row('Screening', fields), names)
  for (const needle of ['old team', 'job fair', 'dec 20']) assert.ok(text.includes(needle), needle)
})

test('saved rows are read defensively, including status dates', () => {
  assert.deepEqual(contract.toHrListItem({ id: 'a', status: 'Hired', created_at: '2026-12-22T00:00:00Z', fields: { candidate: 'Ana', n: 5 }, status_dates: { Hired: '2026-12-22T01:00:00Z', x: 1 } }),
    { id: 'a', status: 'Hired', createdAt: '2026-12-22T00:00:00Z', fields: { candidate: 'Ana' }, statusDates: { Hired: '2026-12-22T01:00:00Z' } })
  assert.deepEqual(contract.toHrListItem({ id: 'a', status: 'Screening', created_at: 'x' }).statusDates, {}, 'rows saved before J-54 have no dates')
  assert.equal(contract.toHrListItem({ id: 1 }), null)
  assert.equal(contract.toHrListItem(null), null)
})

test('adding a candidate checks departments on the server and saves at Screening', async () => {
  const db = fake()
  const result = await actions.addHrListEntry(org, 'recruitment', null, form(candidate({ status: 'Hired' })))
  assert.equal(result.success, true)
  assert.equal(db.calls[0][3], 'Screening', 'the starting status comes from the page settings')
  assert.equal(db.calls[0][4].department, engineering)
  assert.deepEqual(db.paths, ['/account/workspaces/' + org + '/hr/recruitment'])

  const inactive = fake({ departments: [] })
  const refused = await actions.addHrListEntry(org, 'recruitment', null, form(candidate()))
  assert.match(refused.errors.department, /active department/)
  assert.equal(inactive.calls.length, 0)

  fake({ departments: null })
  assert.match((await actions.addHrListEntry(org, 'recruitment', null, form(candidate()))).message, /Departments could not be loaded/)
})

test('adding is refused when a page turns Add off, or the input is invalid', async () => {
  let db = fake()
  const saved = hrListConfigs.onboarding.add.enabled
  hrListConfigs.onboarding.add.enabled = false
  try {
    const off = await actions.addHrListEntry(org, 'onboarding', null, form({ submissionId: submission, hire: 'Mia', role: 'Dev', start: '2026-12-01' }))
    assert.match(off.message, /turned off/)
  } finally {
    hrListConfigs.onboarding.add.enabled = saved
  }

  const invalid = await actions.addHrListEntry(org, 'recruitment', null, form(candidate({ candidate: '', personalEmail: 'nope' })))
  assert.equal(invalid.success, false)
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['candidate', 'personalEmail'])
  assert.equal(invalid.submissionId, submission, 'the same submission ID is reused on retry')

  for (const [orgId, key, values] of [['not-a-uuid', 'recruitment', {}], [org, 'payroll', {}], [org, 'recruitment', { submissionId: 'x' }]]) {
    assert.equal((await actions.addHrListEntry(orgId, key, null, form(values))).success, false)
  }
  assert.equal(db.calls.length, 0, 'nothing reached the database')

  db = fake({ add: { ok: false, reason: 'forbidden' } })
  assert.match((await actions.addHrListEntry(org, 'recruitment', null, form(candidate()))).message, /active HR role/)
  assert.equal(db.paths.length, 0)
})

test('status changes are checked against the page settings before reaching the database', async () => {
  let db = fake()
  assert.equal((await actions.moveHrListEntry(org, 'recruitment', item, 'Offer', 'Hired')).success, true)
  assert.deepEqual(db.calls, [['move', org, 'recruitment', item, 'Offer', 'Hired']])

  db = fake()
  for (const [from, to] of [['Screening', 'Hired'], ['Hired', 'Rejected'], ['Rejected', 'Screening'], ['Offer', 'Offer']]) {
    const refused = await actions.moveHrListEntry(org, 'recruitment', item, from, to)
    assert.match(refused.message, /not allowed/, from + ' -> ' + to)
  }
  assert.equal(db.calls.length, 0, 'disallowed moves never reach the database')
})

test('a stale status change refreshes the list and explains why', async () => {
  const db = fake({ move: { ok: false, reason: 'stale' } })
  const result = await actions.moveHrListEntry(org, 'offboarding', item, 'In progress', 'Cleared')
  assert.match(result.message, /changed by someone else/)
  assert.equal(db.paths.length, 1)
  fake({ move: { ok: false, reason: 'missing' } })
  assert.match((await actions.moveHrListEntry(org, 'offboarding', item, 'In progress', 'Cleared')).message, /no longer in this workspace/)
})

test('Recruitment summary stats and pipeline come from saved data', () => {
  const toManila = (timestamp) => new Date(Date.parse(timestamp) + 8 * 3600_000).toISOString().slice(0, 10)
  const items = [
    row('Screening', { applied: '2026-12-22' }),
    row('Screening', { applied: '2026-12-16' }),
    row('Interview', { applied: '2026-12-15' }),
    row('Interview', { applied: '2026-12-01' }),
    row('Offer', { applied: '2026-11-20' }),
    row('Hired', { applied: '2026-12-01' }, { Hired: '2026-12-11T02:00:00Z' }),
    row('Hired', { applied: '2026-12-10' }, { Hired: '2026-12-14T18:00:00Z' }),
    row('Hired', { applied: '2026-12-10' }),
    row('Rejected', { applied: '2026-12-21' }),
  ]
  const result = insights.recruitmentInsights(items, today, toManila)
  assert.equal(result.newThisWeek, 3, 'applied Dec 16-22 inclusive')
  assert.equal(result.active, 5, 'not hired or rejected')
  assert.equal(result.inInterview, 2)
  assert.equal(result.averageDaysToHire, 7.5, '10 days and 5 days (Dec 15 in Manila); rows without a hired date are skipped')
  assert.equal(result.hiredCount, 2)
  assert.deepEqual(result.pipeline, [
    { label: 'Screening', value: 2 }, { label: 'Interview', value: 2 }, { label: 'Offer', value: 1 }, { label: 'Hired', value: 3 }, { label: 'Rejected', value: 1 },
  ])
  assert.equal(insights.recruitmentInsights([], today, toManila).averageDaysToHire, null)
  assert.equal(insights.formatDays(null), 'No hires yet')
  assert.equal(insights.formatDays(1), '1 day')
  assert.equal(insights.formatDays(7.5), '7.5 days')
})

test('J-55: Onboarding has Add off, only Start and Complete, and Complete needs its own form', async () => {
  const config = hrListConfigs.onboarding
  assert.equal(config.add.enabled, false)
  assert.deepEqual(config.columns.map((column) => column.key), ['hire', 'role', 'department'])
  assert.deepEqual(contract.movesForStatus(config, 'Not started').map((move) => move.label), ['Start'])
  assert.deepEqual(contract.movesForStatus(config, 'In progress').map((move) => [move.label, move.opens]), [['Complete', 'complete-onboarding']])
  assert.deepEqual(contract.movesForStatus(config, 'Completed'), [])

  const db = fake()
  const refused = await actions.moveHrListEntry(org, 'onboarding', item, 'In progress', 'Completed')
  assert.equal(refused.success, false)
  assert.match(refused.message, /needs more details/)
  assert.equal(db.calls.length, 0, 'Complete never goes through the generic status change')
  assert.equal((await actions.moveHrListEntry(org, 'onboarding', item, 'Not started', 'In progress')).success, true)
})

test('J-55: marking a candidate Hired refreshes Onboarding, where the database adds them', async () => {
  const db = fake()
  const result = await actions.moveHrListEntry(org, 'recruitment', item, 'Offer', 'Hired')
  assert.match(result.message, /added to Onboarding/)
  assert.deepEqual(db.paths, ['/account/workspaces/' + org + '/hr/recruitment', '/account/workspaces/' + org + '/hr/onboarding'])
  const other = fake()
  await actions.moveHrListEntry(org, 'recruitment', item, 'Screening', 'Interview')
  assert.deepEqual(other.paths, ['/account/workspaces/' + org + '/hr/recruitment'])
})
