import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'juant-req-notif-'))
const compile = (url) => ts.transpileModule(readFileSync(url, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText

writeFileSync(join(dir, 'request-contract.mjs'), compile(new URL('../../employee/lib/request-contract.ts', import.meta.url)))
writeFileSync(
  join(dir, 'request-notification.mjs'),
  compile(new URL('./request-notification.ts', import.meta.url))
    .replace("from '@/features/employee/lib/request-contract'", "from './request-contract.mjs'"),
)

const {
  buildRequestDecisionNotification,
  buildLeaveDocumentRequestNotification,
} = await import(pathToFileURL(join(dir, 'request-notification.mjs')).href)

const orgId = '10000000-0000-0000-0000-000000000001'

test('builds leave decision notifications linking to Leave Management', () => {
  const approved = buildRequestDecisionNotification({
    organizationId: orgId,
    requestType: 'leave',
    details: { leave_type: 'Vacation', start_date: '2026-12-24', end_date: '2026-12-26' },
    decision: 'Approved',
  })
  assert.equal(approved.title, 'Leave request approved')
  assert.equal(approved.category, 'request_approved')
  assert.equal(approved.link, `/account/workspaces/${orgId}/employee/leave`)
  assert.match(approved.message, /Vacation leave request/)
})

test('builds reimbursement decline notification with reason and links to My Requests', () => {
  const declined = buildRequestDecisionNotification({
    organizationId: orgId,
    requestType: 'reimbursement',
    details: { description: 'Client taxi', currency: 'PHP', amount: 450 },
    decision: 'Declined',
    declineReason: 'Receipt image is unreadable.',
  })
  assert.equal(declined.title, 'Reimbursement request declined')
  assert.equal(declined.category, 'request_declined')
  assert.equal(declined.link, `/account/workspaces/${orgId}/employee/requests`)
  assert.match(declined.message, /Client taxi/)
  assert.match(declined.message, /PHP 450\.00/)
  assert.match(declined.message, /Reason: Receipt image is unreadable\./)
})

test('builds notifications for all remaining request types and document requests', () => {
  for (const requestType of ['overtime', 'attendance_correction', 'schedule_change', 'certificate_of_employment']) {
    const result = buildRequestDecisionNotification({
      organizationId: orgId,
      requestType,
      details: {},
      decision: 'Approved',
    })
    assert.equal(result.category, 'request_approved')
    assert.equal(result.link, `/account/workspaces/${orgId}/employee/requests`)
    assert.match(result.title, /request approved$/)
  }

  const docReq = buildLeaveDocumentRequestNotification({
    organizationId: orgId,
    details: { leave_type: 'Sick', start_date: '2026-12-24', end_date: '2026-12-24' },
  })
  assert.equal(docReq.title, 'Supporting document requested')
  assert.equal(docReq.category, 'document_requested')
  assert.equal(docReq.link, `/account/workspaces/${orgId}/employee/leave`)
})
