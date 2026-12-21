import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('./employee-requests.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import \{ createClient \} from '\.\/server';/, 'const createClient = async () => globalThis.__leaveHistoryTest.client;')
  .replace(/import \{ readRequestAttachments \} from '\.\/request-attachments';/, 'const readRequestAttachments = async () => [];')
const { getEmployeeRequests } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))

function setup(fail = false, requests = []) {
  const calls = []
  globalThis.__leaveHistoryTest = { client: {
    from(table) {
      const call = { table, filters: [], orders: [] }
      calls.push(call)
      return {
        select(columns, options) { Object.assign(call, { columns, options }); return this },
        eq(...args) { call.filters.push(args); return this },
        gte(...args) { call.filters.push(args); return this },
        order(...args) { call.orders.push(args); return this },
        range(...args) { call.range = args; return this },
        then(resolve) { return Promise.resolve({ error: fail ? { code: 'XX000' } : null, count: 7, data: call.options?.head ? null : requests }).then(resolve) },
      }
    },
    async rpc(name, args) {
      return { data: name === 'list_leave_document_requests' ? requests.filter(row => row.leave_document_requested_at).map(row => ({ request_id: row.id, requested_at: row.leave_document_requested_at })) : null, error: null }
    },
  } }
  return calls
}

test('leave history scopes counts and rows to the employee, company and leave type', async () => {
  const calls = setup()
  const result = await getEmployeeRequests('company', 'employee', 'all', 2, true)
  assert.equal(result.error, false)
  assert.equal(result.counts[0], 7)
  assert.equal(calls.length, 5)
  for (const call of calls) {
    assert.equal(call.table, 'employee_requests')
    for (const filter of [['organization_id', 'company'], ['requester_user_id', 'employee'], ['request_type', 'leave']]) assert.ok(call.filters.some(actual => JSON.stringify(actual) === JSON.stringify(filter)))
    assert.ok(!call.filters.some(([name]) => name === 'filed_at'))
  }
  assert.match(calls[4].columns, /leave_days,leave_policy_revision/)
  assert.deepEqual(calls[4].range, [5, 9])
  assert.deepEqual(calls[4].orders, [['filed_at', { ascending: false }], ['id', { ascending: false }]])
})

test('general request history retains all request types and reporting-period filters', async () => {
  const calls = setup()
  await getEmployeeRequests('company', 'employee', '30', 1)
  for (const call of calls) {
    assert.ok(!call.filters.some(([name]) => name === 'request_type'))
    assert.ok(call.filters.some(([name]) => name === 'filed_at'))
  }
  assert.ok(!calls[4].columns.includes('leave_days'))
})

test('failed history queries return an error instead of an empty success', async () => {
  setup(true)
  assert.deepEqual(await getEmployeeRequests('company', 'employee', 'all', 1, true), { error: true })
})

test('employee leave history includes the saved manual document request state', async () => {
  const request = { id: 'leave-request', request_type: 'leave', details: {}, filed_at: '2026-12-01', status: 'Pending', approver_user_id: null, leave_document_requested_at: '2026-12-21T08:00:00Z' }
  setup(false, [request])
  const result = await getEmployeeRequests('company', 'employee', 'all', 1, true)
  assert.equal(result.error, false)
  assert.equal(result.rows[0].leave_document_requested_at, request.leave_document_requested_at)
})
