import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('./actions.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = path => globalThis.__j43ActionTest.paths.push(path);')
  .replace(/import \{ createClient \} from '@\/lib\/supabase\/server';/, 'const createClient = async () => globalThis.__j43ActionTest.client;')
  .replace(/import \{ policyUuid, validatePolicies \} from '\.\/lib\/policy-contract';/, 'const policyUuid = /^[0-9a-f-]{36}$/; const validatePolicies = () => ({});')
  .replace(/import \{ reimbursementCurrencyCodes \} from '\@\/features\/employee\/lib\/request-contract';/, 'const reimbursementCurrencyCodes = [];')

const { requestLeaveSupportingDocument } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const organizationId = '10000000-0000-0000-0000-000000000001'
const requestId = '20000000-0000-0000-0000-000000000002'

function setup({ user = true, result = 'requested', error = null, networkError = false } = {}) {
  const context = { calls: [], paths: [] }
  context.client = {
    auth: { async getUser() { return { data: { user: user ? { id: 'hr-user' } : null }, error: null } } },
    async rpc(name, args) {
      context.calls.push({ name, args })
      if (networkError) throw Error('network')
      return { data: result, error }
    },
  }
  globalThis.__j43ActionTest = context
  return context
}

test('HR requests a missing leave document and refreshes both employee and HR views', async () => {
  const context = setup()
  const message = await requestLeaveSupportingDocument(organizationId, requestId, '')
  assert.match(message, /employee has been notified/)
  assert.deepEqual(context.calls, [{ name: 'request_leave_supporting_document', args: { p_organization_id: organizationId, p_request_id: requestId } }])
  assert.ok(context.paths.some(path => path.endsWith('/hr/approval-center')))
  assert.ok(context.paths.some(path => path.endsWith('/employee/requests')))
  assert.ok(context.paths.some(path => path.endsWith('/employee/leave')))
})

test('document requests require a signed-in HR and report database or network failures', async () => {
  setup({ user: false })
  assert.match(await requestLeaveSupportingDocument(organizationId, requestId, ''), /Sign in again/)
  setup({ error: { code: '42501' } })
  assert.match(await requestLeaveSupportingDocument(organizationId, requestId, ''), /Only active HR/)
  setup({ result: 'not_pending' })
  assert.match(await requestLeaveSupportingDocument(organizationId, requestId, ''), /Only pending leave/)
  setup({ networkError: true })
  assert.match(await requestLeaveSupportingDocument(organizationId, requestId, ''), /Could not confirm/)
})
