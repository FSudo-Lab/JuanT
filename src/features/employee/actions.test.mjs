import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Compile the real action with only its external effects replaced. No Next
// server, employee credentials, or remote database is needed for these checks.
const source = readFileSync(new URL('./actions.ts', import.meta.url), 'utf8')
const contract = new URL('./lib/request-contract.ts', import.meta.url).href
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = path => globalThis.__j14ActionTest.paths.push(path);')
  .replace(/import \{ createClient \} from '@\/lib\/supabase\/server';/, 'const createClient = async () => globalThis.__j14ActionTest.client;')
  .replace(/from '\.\/lib\/request-contract';/, `from '${contract}';`)
const { submitRequest } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const org = '10000000-0000-0000-0000-000000000001'
const id = '30000000-0000-0000-0000-000000000001'
function setup({ auth = true, membership = true, membershipError = null, rpcError = null, networkError = false } = {}) {
  const context = { paths: [], calls: [] }
  const query = { select() { return this }, eq() { return this }, async maybeSingle() { return { data: membership ? { organization_id: org } : null, error: membershipError } } }
  context.client = {
    auth: { async getUser() { return { data: { user: auth ? { id: 'signed-in-user' } : null }, error: null } } },
    from() { return query },
    async rpc(name, args) { context.calls.push({ name, args }); if (networkError) throw Error('network'); return { data: rpcError ? null : id, error: rpcError } },
  }
  globalThis.__j14ActionTest = context
  return context
}
function form(values = {}) {
  const data = new FormData()
  for (const [key, value] of Object.entries({ submission_id: id, leave_type: 'Vacation', start_date: '2026-12-04', end_date: '2026-12-05', reason: 'Family', ...values })) data.set(key, value)
  return data
}
const invoke = data => submitRequest(org, 'leave', { message: '' }, data ?? form())
test('server action trust boundary and failure states', async t => {
  await t.test('success sends only the allowed contract and refreshes history', async () => {
    const context = setup()
    const result = await invoke(form({ requester_user_id: 'someone-else', status: 'Approved' }))
    assert.equal(result.id, id)
    assert.deepEqual(context.paths, [`/account/workspaces/${org}/employee/requests`, `/account/workspaces/${org}/employee/leave`])
    assert.deepEqual(context.calls[0], { name: 'submit_leave_request', args: { p_organization_id: org, p_submission_id: id, p_details: { leave_type: 'Vacation', start_date: '2026-12-04', end_date: '2026-12-05', reason: 'Family' } } })
  })
  await t.test('other request types retain the shared submission endpoint', async () => {
    const context = setup()
    const data = new FormData()
    for (const [key, value] of Object.entries({ submission_id: id, purpose: 'Housing', date_needed: '2026-12-10' })) data.set(key, value)
    await submitRequest(org, 'certificate_of_employment', { message: '' }, data)
    assert.equal(context.calls[0].name, 'submit_employee_request')
    assert.equal(context.calls[0].args.p_request_type, 'certificate_of_employment')
    assert.deepEqual(context.paths, [`/account/workspaces/${org}/employee/requests`])
  })
  await t.test('Other leave requires a specification and sends it with the leave details', async () => {
    const context = setup()
    for (const fields of [{ leave_type: 'Other' }, { leave_type: 'Other', leave_type_other: '   ' }]) {
      assert.ok((await invoke(form(fields))).errors.leave_type_other)
    }
    assert.equal(context.calls.length, 0)

    assert.equal((await invoke(form({ leave_type: 'Other', leave_type_other: '  Study leave  ' }))).id, id)
    assert.deepEqual(context.calls[0].args.p_details, {
      leave_type: 'Study leave', start_date: '2026-12-04', end_date: '2026-12-05', reason: 'Family',
    })

    await invoke(form({ leave_type_other: 'Study leave' }))
    assert.equal(context.calls[1].args.p_details.leave_type, 'Vacation')
    assert.equal(context.calls[1].args.p_details.leave_type_other, undefined)
  })
  for (const [label, options] of [['signed out', { auth: false }], ['wrong membership', { membership: false }], ['membership unavailable', { membershipError: { code: 'XX000' } }]]) {
    await t.test(label, async () => {
      const context = setup(options)
      assert.equal((await invoke()).id, undefined)
      assert.equal(context.calls.length, 0)
      assert.equal(context.paths.length, 0)
    })
  }
  for (const [label, options] of [['database denied', { rpcError: { code: '42501' } }], ['database invalid details', { rpcError: { code: '22023' } }], ['missing SQL', { rpcError: { code: 'PGRST202' } }], ['network unavailable', { networkError: true }]]) {
    await t.test(label, async () => {
      const context = setup(options)
      assert.equal((await invoke()).id, undefined)
      assert.equal(context.paths.length, 0)
    })
  }
  await t.test('policy errors explain unavailable calendars and invalid leave ranges', async () => {
    setup({ rpcError: { code: 'P0014' } })
    assert.match((await invoke()).message, /Company leave policies are unavailable/)
    for (const code of ['P0013', 'P0015']) {
      const context = setup({ rpcError: { code } })
      assert.ok((await invoke()).errors.end_date)
      assert.equal(context.paths.length, 0)
    }
  })
  await t.test('invalid fields and submission keys never reach RPC', async () => {
    const context = setup()
    assert.ok((await invoke(form({ reason: '' }))).errors.reason)
    assert.equal((await invoke(form({ submission_id: 'invalid' }))).id, undefined)
    assert.equal(context.calls.length, 0)
  })
  await t.test('a stale reimbursement minimum is returned for the submitted currency', async () => {
    const context = setup({ rpcError: { code: 'P0034', details: '15.00' } })
    const result = await submitRequest(org, 'reimbursement', { message: '', reimbursementMinimums: { PHP: 500 } },
      form({ expense_date: '2026-12-04', category: 'Meals', description: 'Lunch', amount: '10', currency: 'USD' }))
    assert.equal(context.calls[0].args.p_details.currency, 'USD')
    assert.deepEqual(result.reimbursementMinimums, { PHP: 500, USD: 15 })
    assert.equal(result.amountErrorCurrency, 'USD')
    assert.match(result.errors.amount, /USD\s+15\.00/)
    assert.equal(context.paths.length, 0)
  })
})
