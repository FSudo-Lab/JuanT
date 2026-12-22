import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Compile the real config, contract and server actions into a temporary folder. The database
// helper, cache revalidation and the uuid pattern import are replaced with test doubles, so no
// Next.js server or Supabase project is needed.
const dir = mkdtempSync(join(tmpdir(), 'juant-hr-lists-'))
const compile = (name) => ts.transpileModule(readFileSync(new URL('./' + name, import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
writeFileSync(join(dir, 'config.mjs'), compile('config.ts'))
writeFileSync(join(dir, 'contract.mjs'), compile('contract.ts'))
writeFileSync(join(dir, 'actions.mjs'), compile('actions.ts')
  .replace(/^'use server';/, '')
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = (path) => globalThis.__hrList.paths.push(path);')
  .replace(/import \{ uuidPattern \} from '@\/features\/employee\/lib\/request-contract';/,
    'const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;')
  .replace(/import \{ addHrListItem, setHrListItemStatus \} from '@\/lib\/supabase\/hr-lists';/,
    'const addHrListItem = (...args) => globalThis.__hrList.add(...args); const setHrListItemStatus = (...args) => globalThis.__hrList.move(...args);')
  .replace("from './config'", "from './config.mjs'")
  .replace("from './contract'", "from './contract.mjs'"))

const { hrListConfigs, hrListKeyForSection, isHrListKey } = await import(pathToFileURL(join(dir, 'config.mjs')).href)
const contract = await import(pathToFileURL(join(dir, 'contract.mjs')).href)
const actions = await import(pathToFileURL(join(dir, 'actions.mjs')).href)

const org = '11111111-1111-4111-8111-111111111111'
const item = '22222222-2222-4222-8222-222222222222'
const submission = '33333333-3333-4333-8333-333333333333'

function fake({ add = { ok: true, id: item }, move = { ok: true } } = {}) {
  globalThis.__hrList = {
    paths: [], calls: [],
    add: async (...args) => { globalThis.__hrList.calls.push(['add', ...args]); return add },
    move: async (...args) => { globalThis.__hrList.calls.push(['move', ...args]); return move },
  }
  return globalThis.__hrList
}

const form = (values) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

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

test('status buttons only show for the statuses they are allowed from', () => {
  const config = hrListConfigs.recruitment
  assert.deepEqual(contract.movesForStatus(config, 'Screening').map((move) => move.to), ['Interview', 'Rejected'])
  assert.deepEqual(contract.movesForStatus(config, 'Offer').map((move) => move.to), ['Hired', 'Rejected'])
  assert.deepEqual(contract.movesForStatus(config, 'Hired'), [])
  assert.deepEqual(contract.movesForStatus(config, 'Unknown status'), [])
  assert.ok(contract.findHrListMove(config, 'Interview', 'Offer'))
  assert.equal(contract.findHrListMove(config, 'Screening', 'Hired'), undefined)
  assert.equal(contract.findHrListMove(config, 'Hired', 'Rejected'), undefined)
})

test('the Add form keeps only declared fields and validates them', () => {
  const config = hrListConfigs.offboarding
  const ok = contract.readHrListFields(config, (name) => ({ employee: '  Ana Reyes ', lastDay: '2026-12-31', reason: 'Resignation', extra: 'x' })[name])
  assert.deepEqual(ok, { fields: { employee: 'Ana Reyes', lastDay: '2026-12-31', reason: 'Resignation' } })

  const bad = contract.readHrListFields(config, (name) => ({ employee: ' ', lastDay: '2026-02-30', reason: 'Fired for fun' })[name])
  assert.deepEqual(Object.keys(bad.errors).sort(), ['employee', 'lastDay', 'reason'])

  const long = contract.readHrListFields(hrListConfigs.onboarding, (name) => ({ hire: 'x'.repeat(151), role: 'Dev', start: '2026-12-01' })[name])
  assert.match(long.errors.hire, /150 characters/)

  const optional = contract.readHrListFields(hrListConfigs.onboarding, (name) => ({ hire: 'Mia', role: 'Dev', start: '2026-12-01' })[name])
  assert.deepEqual(optional, { fields: { hire: 'Mia', role: 'Dev', start: '2026-12-01' } })
})

test('saved rows are read defensively and dates display in a readable format', () => {
  assert.deepEqual(contract.toHrListItem({ id: 'a', status: 'Cleared', created_at: '2026-12-22T00:00:00Z', fields: { employee: 'Ana', n: 5 } }),
    { id: 'a', status: 'Cleared', createdAt: '2026-12-22T00:00:00Z', fields: { employee: 'Ana' } })
  assert.equal(contract.toHrListItem({ id: 1 }), null)
  assert.equal(contract.toHrListItem(null), null)
  assert.equal(contract.displayHrListValue(hrListConfigs.offboarding, 'lastDay', '2026-12-31'), 'Dec 31, 2026')
  assert.equal(contract.displayHrListValue(hrListConfigs.offboarding, 'employee', ''), '—')
})

test('adding saves with the page starting status, never one sent by the client', async () => {
  const db = fake()
  const result = await actions.addHrListEntry(org, 'onboarding', null,
    form({ submissionId: submission, hire: 'Mia', role: 'Developer', start: '2026-12-01', status: 'Completed' }))
  assert.equal(result.success, true)
  assert.deepEqual(db.calls, [['add', org, 'onboarding', 'Not started', { hire: 'Mia', role: 'Developer', start: '2026-12-01' }, submission]])
  assert.deepEqual(db.paths, ['/account/workspaces/' + org + '/hr/onboarding'])
})

test('adding is refused when the page turns Add off, or the input is invalid', async () => {
  let db = fake()
  const off = await actions.addHrListEntry(org, 'recruitment', null, form({ submissionId: submission, candidate: 'A', role: 'B' }))
  assert.equal(off.success, false)
  assert.match(off.message, /turned off/)

  const invalid = await actions.addHrListEntry(org, 'onboarding', null, form({ submissionId: submission, hire: '', role: 'Dev', start: 'soon' }))
  assert.equal(invalid.success, false)
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['hire', 'start'])
  assert.equal(invalid.submissionId, submission, 'the same submission ID is reused on retry')

  for (const [orgId, key, values] of [['not-a-uuid', 'onboarding', {}], [org, 'payroll', {}], [org, 'onboarding', { submissionId: 'x' }]]) {
    const refused = await actions.addHrListEntry(orgId, key, null, form(values))
    assert.equal(refused.success, false)
  }
  assert.equal(db.calls.length, 0, 'nothing reached the database')

  db = fake({ add: { ok: false, reason: 'forbidden' } })
  const forbidden = await actions.addHrListEntry(org, 'onboarding', null, form({ submissionId: submission, hire: 'Mia', role: 'Dev', start: '2026-12-01' }))
  assert.match(forbidden.message, /active HR role/)
  assert.equal(db.paths.length, 0)
})

test('status changes are checked against the page settings before reaching the database', async () => {
  let db = fake()
  const ok = await actions.moveHrListEntry(org, 'onboarding', item, 'Not started', 'In progress')
  assert.equal(ok.success, true)
  assert.deepEqual(db.calls, [['move', org, 'onboarding', item, 'Not started', 'In progress']])

  db = fake()
  for (const [from, to] of [['Not started', 'Completed'], ['Completed', 'In progress'], ['In progress', 'In progress'], ['Anything', 'Hired']]) {
    const refused = await actions.moveHrListEntry(org, 'onboarding', item, from, to)
    assert.equal(refused.success, false, from + ' -> ' + to)
    assert.match(refused.message, /not allowed/)
  }
  assert.equal((await actions.moveHrListEntry(org, 'onboarding', 'bad-id', 'Not started', 'In progress')).success, false)
  assert.equal(db.calls.length, 0, 'disallowed moves never reach the database')
})

test('a stale status change refreshes the list and explains why', async () => {
  const db = fake({ move: { ok: false, reason: 'stale' } })
  const result = await actions.moveHrListEntry(org, 'offboarding', item, 'In progress', 'Cleared')
  assert.equal(result.success, false)
  assert.match(result.message, /changed by someone else/)
  assert.equal(db.paths.length, 1, 'the page is refreshed so the newest status shows')

  const other = fake({ move: { ok: false, reason: 'missing' } })
  assert.match((await actions.moveHrListEntry(org, 'offboarding', item, 'In progress', 'Cleared')).message, /no longer in this workspace/)
  assert.equal(other.paths.length, 0)
})
