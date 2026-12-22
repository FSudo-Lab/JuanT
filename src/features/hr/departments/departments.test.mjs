import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Compile the real contract and server actions into a temporary folder. The database helper,
// cache revalidation and uuid pattern are replaced with test doubles.
const dir = mkdtempSync(join(tmpdir(), 'juant-departments-'))
const compile = (name) => ts.transpileModule(readFileSync(new URL('./' + name, import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
writeFileSync(join(dir, 'contract.mjs'), compile('contract.ts'))
writeFileSync(join(dir, 'actions.mjs'), compile('actions.ts')
  .replace(/^'use server';/, '')
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = (path) => globalThis.__dept.paths.push(path);')
  .replace(/import \{ uuidPattern \} from '@\/features\/employee\/lib\/request-contract';/,
    'const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;')
  .replace(/import \{ saveDepartment, setDepartmentState \} from '@\/lib\/supabase\/departments';/,
    'const saveDepartment = (...a) => globalThis.__dept.save(...a); const setDepartmentState = (...a) => globalThis.__dept.state(...a);')
  .replace("from './contract'", "from './contract.mjs'"))

const contract = await import(pathToFileURL(join(dir, 'contract.mjs')).href)
const actions = await import(pathToFileURL(join(dir, 'actions.mjs')).href)

const org = '11111111-1111-4111-8111-111111111111'
const dept = '22222222-2222-4222-8222-222222222222'

function fake({ save = { ok: true }, state = { ok: true } } = {}) {
  globalThis.__dept = {
    paths: [], calls: [],
    save: async (...args) => { globalThis.__dept.calls.push(['save', ...args]); return save },
    state: async (...args) => { globalThis.__dept.calls.push(['state', ...args]); return state },
  }
  return globalThis.__dept
}
const form = (values) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

test('the department form requires a name and accepts an optional head and headcount', () => {
  const read = (values) => contract.readDepartmentInput((name) => values[name])
  assert.deepEqual(read({ name: '  Engineering ', headName: ' Ana Cruz ', headcount: '12' }),
    { input: { name: 'Engineering', headName: 'Ana Cruz', headcount: 12 } })
  assert.deepEqual(read({ name: 'People', headName: '', headcount: '' }), { input: { name: 'People', headName: null, headcount: null } })
  assert.deepEqual(read({ name: 'Ops', headcount: '0' }), { input: { name: 'Ops', headName: null, headcount: 0 } })

  assert.ok(read({ name: '   ' }).errors.name)
  assert.ok(read({ name: 'x'.repeat(101) }).errors.name)
  assert.ok(read({ name: 'A', headName: 'x'.repeat(151) }).errors.headName)
  for (const headcount of ['-1', '1.5', 'ten', '1e3', '1000001']) {
    assert.ok(read({ name: 'A', headcount }).errors.headcount, headcount)
  }
})

test('names are compared ignoring letter case and outer spaces', () => {
  assert.equal(contract.departmentNameKey('  Human Resources '), contract.departmentNameKey('human resources'))
  assert.notEqual(contract.departmentNameKey('HR'), contract.departmentNameKey('H R'))
})

test('saved rows are read defensively', () => {
  assert.deepEqual(contract.toDepartment({ id: 'a', name: 'Sales', head_name: 'Leo', headcount: 4, state: 'Active', row_version: '3' }),
    { id: 'a', name: 'Sales', headName: 'Leo', headcount: 4, state: 'Active', version: 3 })
  assert.deepEqual(contract.toDepartment({ id: 'a', name: 'Sales', head_name: ' ', headcount: null, state: 'Inactive', row_version: 1 }),
    { id: 'a', name: 'Sales', headName: null, headcount: null, state: 'Inactive', version: 1 })
  assert.equal(contract.toDepartment({ id: 'a', name: 'Sales', state: 'Archived', row_version: 1 }).state, 'Inactive',
    'the foundation table stores deactivated departments as Archived')
  assert.equal(contract.toDepartment({ id: 'a', name: 'Sales', state: 'Deleted', row_version: 1 }), null)
  assert.equal(contract.toDepartment({ id: 'a', name: 'Sales', state: 'Active' }), null)
  assert.equal(contract.toDepartment(null), null)
})

test('dropdown options list only active departments, sorted by name', () => {
  const departments = [
    { id: '1', name: 'sales', state: 'Active' }, { id: '2', name: 'Archive', state: 'Inactive' },
    { id: '3', name: 'Engineering', state: 'Active' }, { id: '4', name: 'Finance', state: 'Active' },
  ]
  assert.deepEqual(contract.departmentOptions(departments), [
    { id: '3', name: 'Engineering' }, { id: '4', name: 'Finance' }, { id: '1', name: 'sales' },
  ])
})

test('adding a department sends the cleaned values and refreshes the page', async () => {
  const db = fake()
  const result = await actions.saveDepartmentEntry(org, null, null, form({ name: ' Engineering ', headName: 'Ana', headcount: '8' }))
  assert.equal(result.success, true)
  assert.deepEqual(db.calls, [['save', org, null, { name: 'Engineering', headName: 'Ana', headcount: 8 }]])
  assert.deepEqual(db.paths, ['/account/workspaces/' + org + '/hr/organization-structure'])
})

test('editing passes the version the page showed', async () => {
  const db = fake()
  await actions.saveDepartmentEntry(org, dept, 4, form({ name: 'People', headName: '', headcount: '' }))
  assert.deepEqual(db.calls, [['save', org, { id: dept, version: 4 }, { name: 'People', headName: null, headcount: null }]])
})

test('invalid input and bad identifiers never reach the database', async () => {
  const db = fake()
  const invalid = await actions.saveDepartmentEntry(org, null, null, form({ name: '', headcount: '-2' }))
  assert.equal(invalid.success, false)
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['headcount', 'name'])
  for (const [orgId, id, version] of [['bad', null, null], [org, 'bad', 1], [org, dept, null], [org, dept, 1.5]]) {
    assert.equal((await actions.saveDepartmentEntry(orgId, id, version, form({ name: 'A' }))).success, false)
  }
  for (const state of ['Archived', 'active', '']) {
    assert.equal((await actions.setDepartmentStateEntry(org, dept, state, 1)).success, false)
  }
  assert.equal(db.calls.length, 0)
})

test('a duplicate name is reported on the name field', async () => {
  fake({ save: { ok: false, reason: 'duplicate' } })
  const result = await actions.saveDepartmentEntry(org, null, null, form({ name: 'engineering' }))
  assert.equal(result.success, false)
  assert.match(result.message, /already exists/)
  assert.match(result.errors.name, /already used/)
})

test('server failures map to clear messages, and stale changes refresh the page', async () => {
  let db = fake({ save: { ok: false, reason: 'forbidden' } })
  assert.match((await actions.saveDepartmentEntry(org, null, null, form({ name: 'A' }))).message, /active HR role/)
  assert.equal(db.paths.length, 0)

  db = fake({ save: { ok: false, reason: 'stale' } })
  assert.match((await actions.saveDepartmentEntry(org, dept, 2, form({ name: 'A' }))).message, /changed by someone else/)
  assert.equal(db.paths.length, 1)

  db = fake({ state: { ok: false, reason: 'stale' } })
  assert.match((await actions.setDepartmentStateEntry(org, dept, 'Inactive', 2)).message, /changed by someone else/)
  assert.equal(db.paths.length, 1)
})

test('deactivate and reactivate call the database with the expected version', async () => {
  const db = fake()
  assert.match((await actions.setDepartmentStateEntry(org, dept, 'Inactive', 3)).message, /deactivated/)
  assert.match((await actions.setDepartmentStateEntry(org, dept, 'Active', 4)).message, /reactivated/)
  assert.deepEqual(db.calls, [['state', org, dept, 'Inactive', 3], ['state', org, dept, 'Active', 4]])
})
