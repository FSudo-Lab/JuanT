import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('./actions.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = path => globalThis.__j43ActionTest.paths.push(path);')
  .replace(/import \{ createClient \} from '@\/lib\/supabase\/server';/, 'const createClient = async () => globalThis.__j43ActionTest.client;')
  .replace(/import \{ sendNotification \} from '@\/lib\/supabase\/notifications';/, 'const sendNotification = async input => { globalThis.__j43ActionTest.notifications.push(input); return { saved: true, notificationId: "n1", emailStatus: "sent" }; };')
  .replace(/import \{ policyUuid, validatePolicies \} from '\.\/lib\/policy-contract';/, 'const policyUuid = /^[0-9a-f-]{36}$/; const validatePolicies = () => ({});')
  .replace(/import \{ reimbursementCurrencyCodes \} from '\@\/features\/employee\/lib\/request-contract';/, 'const reimbursementCurrencyCodes = [];')
  .replace(/import \{ buildLeaveDocumentRequestNotification, buildRequestDecisionNotification \} from '\.\/lib\/request-notification';/, 'const buildRequestDecisionNotification = ({ organizationId, requestType, decision, declineReason }) => ({ title: `${requestType} ${decision}`, message: declineReason || decision, link: `/account/workspaces/${organizationId}/employee/${requestType === "leave" ? "leave" : "requests"}`, category: decision === "Approved" ? "request_approved" : "request_declined" }); const buildLeaveDocumentRequestNotification = ({ organizationId }) => ({ title: "Supporting document requested", message: "Upload document", link: `/account/workspaces/${organizationId}/employee/leave`, category: "document_requested" });')

const { decideEmployeeRequest, requestLeaveSupportingDocument } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const organizationId = '10000000-0000-0000-0000-000000000001'
const requestId = '20000000-0000-0000-0000-000000000002'
const requesterUserId = '30000000-0000-0000-0000-000000000003'

function setup({ user = true, result = 'requested', error = null, networkError = false, requestRow = null } = {}) {
  const context = { calls: [], paths: [], notifications: [] }
  context.client = {
    auth: { async getUser() { return { data: { user: user ? { id: 'hr-user' } : null }, error: null } } },
    async rpc(name, args) {
      context.calls.push({ name, args })
      if (networkError) throw Error('network')
      if (name === 'read_employee_request_for_notification') {
        return { data: requestRow ? [requestRow] : [], error: null }
      }
      return { data: result, error }
    },
  }
  globalThis.__j43ActionTest = context
  return context
}

test('HR requests a missing leave document and notifies the employee', async () => {
  const context = setup({
    requestRow: { requester_user_id: requesterUserId, request_type: 'leave', details: { leave_type: 'Sick' }, decline_reason: null },
  })
  const message = await requestLeaveSupportingDocument(organizationId, requestId, '')
  assert.match(message, /employee has been notified/)
  assert.equal(context.calls[0].name, 'request_leave_supporting_document')
  assert.equal(context.notifications.length, 1)
  assert.equal(context.notifications[0].userId, requesterUserId)
  assert.equal(context.notifications[0].category, 'document_requested')
  assert.ok(context.paths.some(path => path.endsWith('/hr/approval-center')))
  assert.ok(context.paths.some(path => path.endsWith('/employee/requests')))
  assert.ok(context.paths.some(path => path.endsWith('/employee/leave')))
  assert.ok(context.paths.some(path => path.endsWith('/employee/notifications')))
})

test('HR request decisions notify the employee on saved decisions for all request types', async () => {
  const approvedContext = setup({
    result: 'saved',
    requestRow: { requester_user_id: requesterUserId, request_type: 'overtime', details: { starts_at: '2026-12-23T18:00' }, decline_reason: null },
  })
  const approveForm = new FormData()
  approveForm.set('decision', 'Approved')
  const approvedMessage = await decideEmployeeRequest(organizationId, requestId, '', approveForm)
  assert.equal(approvedMessage, 'Decision saved.')
  assert.equal(approvedContext.notifications.length, 1)
  assert.equal(approvedContext.notifications[0].userId, requesterUserId)
  assert.equal(approvedContext.notifications[0].category, 'request_approved')
  assert.ok(approvedContext.paths.some(path => path.endsWith('/employee/notifications')))

  const declinedContext = setup({
    result: 'saved',
    requestRow: { requester_user_id: requesterUserId, request_type: 'reimbursement', details: { description: 'Taxi' }, decline_reason: 'Missing receipt' },
  })
  const declineForm = new FormData()
  declineForm.set('decision', 'Declined')
  declineForm.set('decline_reason', 'Missing receipt')
  const declinedMessage = await decideEmployeeRequest(organizationId, requestId, '', declineForm)
  assert.equal(declinedMessage, 'Decision saved.')
  assert.equal(declinedContext.notifications.length, 1)
  assert.equal(declinedContext.notifications[0].category, 'request_declined')
  assert.equal(declinedContext.notifications[0].message, 'Missing receipt')

  const alreadyDecidedContext = setup({
    result: 'already_decided',
    requestRow: { requester_user_id: requesterUserId, request_type: 'leave', details: {}, decline_reason: null },
  })
  const repeatForm = new FormData()
  repeatForm.set('decision', 'Approved')
  await decideEmployeeRequest(organizationId, requestId, '', repeatForm)
  assert.equal(alreadyDecidedContext.notifications.length, 0)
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
