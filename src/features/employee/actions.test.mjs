import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import Busboy from 'next/dist/compiled/busboy/index.js'

// Compile the real action with only its external effects replaced. No Next
// server, employee credentials, or remote database is needed for these checks.
const source = readFileSync(new URL('./actions.ts', import.meta.url), 'utf8')
const contract = new URL('./lib/request-contract.ts', import.meta.url).href
const receiptContract = new URL('./lib/reimbursement-receipt.ts', import.meta.url).href
const workspaceCalendar = new URL('../workspace/lib/workspace-calendar.ts', import.meta.url).href
const { nextWorkspaceDate } = await import(workspaceCalendar)
const leaveStart = nextWorkspaceDate(new Date(Date.now() + 24 * 60 * 60_000))
const leaveEnd = nextWorkspaceDate(new Date(Date.now() + 48 * 60 * 60_000))
const { receiptMaxBytes, receiptSignatureMatches } = await import(receiptContract)
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace(/import \{ revalidatePath \} from 'next\/cache';/, 'const revalidatePath = path => globalThis.__j14ActionTest.paths.push(path);')
  .replace(/import \{ createClient \} from '@\/lib\/supabase\/server';/, 'const createClient = async () => globalThis.__j14ActionTest.client;')
  .replace(/from '\.\/lib\/request-contract';/, `from '${contract}';`)
  .replace(/from '@\/features\/workspace\/lib\/workspace-calendar';/, `from '${workspaceCalendar}';`)
  .replace(/from '\.\/lib\/reimbursement-receipt';/, `from '${receiptContract}';`)
  .replace(/import \{ uploadRequestAttachment \} from '@\/lib\/supabase\/request-attachments';/, 'const uploadRequestAttachment = (...args) => globalThis.__j14ActionTest.upload(...args);')
const { submitRequest, updateLeaveDocument } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const org = '10000000-0000-0000-0000-000000000001'
const id = '30000000-0000-0000-0000-000000000001'
function setup({ auth = true, membership = true, membershipError = null, rpcError = null, networkError = false, uploadError = '' } = {}) {
  const context = { paths: [], calls: [], uploads: [] }
  context.upload = async (...args) => {
    context.uploads.push(args)
    return uploadError ? { error: uploadError } : { hash: 'a'.repeat(64) }
  }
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
  for (const [key, value] of Object.entries({ submission_id: id, leave_type: 'Vacation', start_date: leaveStart, end_date: leaveEnd, reason: 'Family', ...values })) data.set(key, value)
  return data
}
function reimbursement(receipt = new File(['%PDF-1.4'], 'receipt.pdf', { type: 'application/pdf' })) {
  const data = form({ expense_date: '2026-12-04', category: 'Meals', description: 'Lunch', amount: '10', currency: 'USD' })
  if (receipt) data.set('receipt', receipt)
  return data
}
const invoke = data => submitRequest(org, 'leave', { message: '' }, data ?? form())
const submitReimbursement = receipt => submitRequest(org, 'reimbursement', { message: '' }, reimbursement(receipt))

test('leave supporting documents are optional and use the matching upload and save flow', async () => {
  const emptyFile = new File([], '')
  const withoutDocument = setup()
  assert.equal((await invoke(form({ supporting_document: emptyFile }))).id, id)
  assert.equal(withoutDocument.uploads.length, 0)

  const file = new File(['%PDF-1.4'], 'certificate.pdf', { type: 'application/pdf' })
  const initial = setup()
  assert.equal((await invoke(form({ supporting_document: file }))).id, id)
  assert.equal(initial.uploads[0][5], 'submission')
  assert.equal(initial.calls[0].name, 'submit_leave_with_document')
  assert.equal(initial.calls[0].args.p_document_hash, 'a'.repeat(64))

  const update = setup()
  assert.equal((await updateLeaveDocument(org, id, { message: '' }, form({ supporting_document: file }))).id, id)
  assert.equal(update.uploads[0][5], 'update')
  assert.equal(update.calls[0].name, 'update_leave_document')
  assert.equal(update.calls[0].args.p_request_id, id)
})

test('Next multipart empty file placeholder allows optional leave submission', async () => {
  // Reproduce the multipart decoder used by Next server actions with a browser's empty file part.
  const placeholder = await new Promise((resolve, reject) => {
    const parser = Busboy({ headers: { 'content-type': 'multipart/form-data; boundary=empty-file' } })
    parser.on('error', reject)
    parser.on('file', (name, stream, info) => {
      const chunks = []
      stream.on('data', chunk => chunks.push(chunk))
      stream.on('error', reject)
      stream.on('end', () => {
        const decoded = new FormData()
        decoded.append(name, new Blob(chunks, { type: info.mimeType }), info.filename)
        resolve(decoded.get(name))
      })
    })
    parser.end(Buffer.from('--empty-file\r\nContent-Disposition: form-data; name="supporting_document"; filename=""\r\nContent-Type: application/octet-stream\r\n\r\n\r\n--empty-file--\r\n'))
  })
  assert.equal(placeholder.size, 0)
  assert.equal(placeholder.name, 'blob')
  const optional = setup()
  assert.equal((await invoke(form({ supporting_document: placeholder }))).id, id)
  assert.equal(optional.uploads.length, 0)
  assert.equal(optional.calls[0].name, 'submit_leave_request')

  const nextUndefinedPlaceholder = new File([], 'undefined', { type: 'application/octet-stream' })
  const optionalUndefined = setup()
  assert.equal((await invoke(form({ supporting_document: nextUndefinedPlaceholder }))).id, id)
  assert.equal(optionalUndefined.uploads.length, 0)
  assert.equal(optionalUndefined.calls[0].name, 'submit_leave_request')

  const required = setup({ rpcError: { code: 'P0043' } })
  assert.ok((await invoke(form({ supporting_document: placeholder }))).errors.supporting_document)
  assert.equal(required.calls[0].name, 'submit_leave_request')

  const invalid = setup()
  assert.ok((await invoke(form({ supporting_document: new File([], 'certificate.pdf', { type: 'application/pdf' }) }))).errors.supporting_document)
  assert.equal(invalid.calls.length, 0)

  const requiredUpload = setup()
  assert.ok((await submitReimbursement(placeholder)).errors.receipt)
  assert.match((await updateLeaveDocument(org, id, { message: '' }, form({ supporting_document: placeholder }))).message, /empty/)
  assert.equal(requiredUpload.uploads.length, 0)
  assert.equal(requiredUpload.calls.length, 0)
})

test('invalid leave attachments and unavailable pending requests never reach Storage', async () => {
  const invalid = setup()
  const invalidFile = new File(['text'], 'note.txt', { type: 'text/plain' })
  assert.ok((await invoke(form({ supporting_document: invalidFile }))).errors.supporting_document)
  assert.equal(invalid.uploads.length, 0)
  assert.equal(invalid.calls.length, 0)

  const closed = setup()
  const from = closed.client.from
  closed.client.from = table => table === 'employee_requests' ? {
    select() { return this },
    eq() { return this },
    async maybeSingle() { return { data: null, error: null } },
  } : from(table)
  const file = new File(['%PDF-1.4'], 'certificate.pdf', { type: 'application/pdf' })
  const result = await updateLeaveDocument(org, id, { message: '' }, form({ supporting_document: file }))
  assert.match(result.message, /pending leave requests/)
  assert.equal(closed.uploads.length, 0)
  assert.equal(closed.calls.length, 0)
})

test('server action trust boundary and failure states', async t => {
  await t.test('success sends only the allowed contract and refreshes history', async () => {
    const context = setup()
    const result = await invoke(form({ requester_user_id: 'someone-else', status: 'Approved' }))
    assert.equal(result.id, id)
    assert.deepEqual(context.paths, [`/account/workspaces/${org}/employee/requests`, `/account/workspaces/${org}/employee/leave`])
    assert.deepEqual(context.calls[0], { name: 'submit_leave_request', args: { p_organization_id: org, p_submission_id: id, p_details: { leave_type: 'Vacation', start_date: leaveStart, end_date: leaveEnd, reason: 'Family' } } })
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
      leave_type: 'Study leave', start_date: leaveStart, end_date: leaveEnd, reason: 'Family',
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
  await t.test('a reimbursement sends a receipt and only the permitted details', async () => {
    const context = setup()
    const result = await submitReimbursement()
    assert.equal(result.id, id)
    assert.equal(context.uploads.length, 1)
    assert.equal(context.uploads[0][3].name, 'receipt.pdf')
    assert.equal(context.uploads[0][4], 'application/pdf')
    assert.deepEqual(context.calls[0], {
      name: 'submit_reimbursement_with_receipt',
      args: {
        p_organization_id: org, p_submission_id: id, p_receipt_hash: 'a'.repeat(64),
        p_details: { expense_date: '2026-12-04', category: 'Meals', description: 'Lunch', currency: 'USD', amount: 10 },
      },
    })
  })
  await t.test('missing, empty, oversize, and unsupported receipts stop submission', async () => {
    const context = setup()
    for (const file of [
      null,
      new File([], 'empty.pdf', { type: 'application/pdf' }),
      new File([new Uint8Array(receiptMaxBytes + 1)], 'large.png', { type: 'image/png' }),
      new File(['text'], 'wrong.txt', { type: 'text/plain' }),
      new File(['text'], 'wrong.pdf', { type: 'text/plain' }),
    ]) assert.ok((await submitReimbursement(file)).errors.receipt)
    assert.equal(context.uploads.length, 0)
    assert.equal(context.calls.length, 0)
  })
  await t.test('unauthorized sessions and upload failures cannot submit a reimbursement', async () => {
    const denied = setup({ membership: false })
    assert.equal((await submitReimbursement()).id, undefined)
    assert.equal(denied.uploads.length, 0)
    const unavailable = setup({ uploadError: 'Storage unavailable.' })
    assert.equal((await submitReimbursement()).errors.receipt, 'Storage unavailable.')
    assert.equal(unavailable.calls.length, 0)
  })
  await t.test('receipt signatures must match the selected type', () => {
    assert(receiptSignatureMatches('application/pdf', new TextEncoder().encode('%PDF-1.4')))
    assert(receiptSignatureMatches('image/png', Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)))
    assert(receiptSignatureMatches('image/jpeg', Uint8Array.of(0xff, 0xd8, 0xff)))
    assert(!receiptSignatureMatches('application/pdf', Uint8Array.of(0xff, 0xd8, 0xff)))
  })
  await t.test('a stale reimbursement minimum is returned for the submitted currency', async () => {
    const context = setup({ rpcError: { code: 'P0034', details: '15.00' } })
    const result = await submitRequest(org, 'reimbursement', { message: '', reimbursementMinimums: { PHP: 500 } },
      reimbursement())
    assert.equal(context.calls[0].args.p_details.currency, 'USD')
    assert.deepEqual(result.reimbursementMinimums, { PHP: 500, USD: 15 })
    assert.equal(result.amountErrorCurrency, 'USD')
    assert.match(result.errors.amount, /USD\s+15\.00/)
    assert.equal(context.paths.length, 0)
  })
})

test('leave submission surfaces the authoritative supporting document requirement', async () => {
  setup({ rpcError: { code: 'P0043' } })
  const result = await invoke(form())
  assert.ok(result.errors.supporting_document)
  assert.equal(result.id, undefined)
})
