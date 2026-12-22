import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('./notifications.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import 'server-only';/, '')
  .replace(/import \{ sendEmail \} from '@\/lib\/email\/send';/, 'const sendEmail = message => globalThis.__j51NotifTest.sendEmail(message);')
  .replace(/import \{ notificationEmail \} from '@\/lib\/email\/templates';/, 'const notificationEmail = payload => ({ subject: payload.title, text: payload.message + (payload.link ? " " + payload.link : ""), html: "<p>" + payload.message + "</p>" });')
  .replace(/import \{ createClient \} from '\.\/server';/, 'const createClient = async () => globalThis.__j51NotifTest.client;')

const {
  sanitizeInternalLink,
  buildNotificationEmailLink,
  sendNotification,
} = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))

const orgId = '10000000-0000-0000-0000-000000000001'
const userId = '20000000-0000-0000-0000-000000000002'
const notifId = '30000000-0000-0000-0000-000000000003'

function setup({
  rpcData = [{ notification_id: notifId, recipient_email: 'worker@company.ph' }],
  rpcError = null,
  emailResult = { status: 'sent', id: 'msg_123' },
  emailThrows = false,
} = {}) {
  const state = { rpcCalls: [], emailCalls: [] }
  state.client = {
    async rpc(name, args) {
      state.rpcCalls.push({ name, args })
      return { data: rpcData, error: rpcError }
    },
  }
  state.sendEmail = async (message) => {
    state.emailCalls.push(message)
    if (emailThrows) throw new Error('provider down')
    return emailResult
  }
  globalThis.__j51NotifTest = state
  return state
}

test('sanitizeInternalLink only allows safe internal paths', () => {
  assert.equal(sanitizeInternalLink('/account/workspaces/123/employee/leave'), '/account/workspaces/123/employee/leave')
  assert.equal(sanitizeInternalLink('  /account/workspaces/123/employee/requests  '), '/account/workspaces/123/employee/requests')
  assert.equal(sanitizeInternalLink('//evil.example/phish'), null)
  assert.equal(sanitizeInternalLink('https://evil.example/phish'), null)
  assert.equal(sanitizeInternalLink('javascript:alert(1)'), null)
  assert.equal(sanitizeInternalLink(''), null)
  assert.equal(sanitizeInternalLink(null), null)
})

test('buildNotificationEmailLink resolves internal paths against JUANT_APP_URL safely', () => {
  assert.equal(
    buildNotificationEmailLink('/account/workspaces/1/employee/leave', 'https://app.juant.ph'),
    'https://app.juant.ph/account/workspaces/1/employee/leave',
  )
  assert.equal(
    buildNotificationEmailLink('/account/workspaces/1/employee/leave', 'http://localhost:3000'),
    'http://localhost:3000/account/workspaces/1/employee/leave',
  )
  assert.equal(buildNotificationEmailLink('/account/workspaces/1/employee/leave', 'http://insecure.example.com'), null)
  assert.equal(buildNotificationEmailLink('//evil.example', 'https://app.juant.ph'), null)
  assert.equal(buildNotificationEmailLink('/account/workspaces/1/employee/leave', ''), null)
})

test('sendNotification saves in-app notification and sends matching email', async () => {
  const previousUrl = process.env.JUANT_APP_URL
  process.env.JUANT_APP_URL = 'https://app.juant.ph'
  try {
    const state = setup()
    const result = await sendNotification({
      organizationId: orgId,
      userId,
      title: 'Leave request approved',
      message: 'HR approved your Vacation leave request.',
      link: `/account/workspaces/${orgId}/employee/leave`,
      category: 'request_approved',
    })

    assert.deepEqual(result, { saved: true, notificationId: notifId, emailStatus: 'sent' })
    assert.equal(state.rpcCalls.length, 1)
    assert.equal(state.rpcCalls[0].name, 'create_notification')
    assert.equal(state.rpcCalls[0].args.p_organization_id, orgId)
    assert.equal(state.rpcCalls[0].args.p_user_id, userId)
    assert.equal(state.emailCalls.length, 1)
    assert.equal(state.emailCalls[0].to, 'worker@company.ph')
    assert.equal(state.emailCalls[0].subject, 'Leave request approved')
    assert.equal(state.emailCalls[0].idempotencyKey, notifId)
    assert.match(state.emailCalls[0].text, /https:\/\/app\.juant\.ph\/account\/workspaces\//)
  } finally {
    if (previousUrl === undefined) delete process.env.JUANT_APP_URL
    else process.env.JUANT_APP_URL = previousUrl
  }
})

test('sendNotification keeps in-app notification saved when email fails or throws', async () => {
  const state1 = setup({ emailResult: { status: 'failed' } })
  const res1 = await sendNotification({
    organizationId: orgId,
    userId,
    title: 'Reimbursement request declined',
    message: 'HR declined your reimbursement request.',
    link: `/account/workspaces/${orgId}/employee/requests`,
    category: 'request_declined',
  })
  assert.deepEqual(res1, { saved: true, notificationId: notifId, emailStatus: 'failed' })
  assert.equal(state1.rpcCalls.length, 1)
  assert.equal(state1.emailCalls.length, 1)

  const state2 = setup({ emailThrows: true })
  const res2 = await sendNotification({
    organizationId: orgId,
    userId,
    title: 'Reimbursement request approved',
    message: 'HR approved your reimbursement request.',
    link: `/account/workspaces/${orgId}/employee/requests`,
    category: 'request_approved',
  })
  assert.deepEqual(res2, { saved: true, notificationId: notifId, emailStatus: 'failed' })
  assert.equal(state2.rpcCalls.length, 1)
})

test('sendNotification skips email when database save fails or recipient has no email', async () => {
  const failedDb = setup({ rpcData: null, rpcError: { code: '42501' } })
  const resFailed = await sendNotification({
    organizationId: orgId,
    userId,
    title: 'Update',
    message: 'Details',
  })
  assert.deepEqual(resFailed, { saved: false, emailStatus: null })
  assert.equal(failedDb.emailCalls.length, 0)

  const noEmail = setup({ rpcData: [{ notification_id: notifId, recipient_email: null }] })
  const resNoEmail = await sendNotification({
    organizationId: orgId,
    userId,
    title: 'Update',
    message: 'Details',
  })
  assert.deepEqual(resNoEmail, { saved: true, notificationId: notifId, emailStatus: 'no_recipient' })
  assert.equal(noEmail.emailCalls.length, 0)
})
