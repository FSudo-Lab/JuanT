import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('./file-storage.ts', import.meta.url), 'utf8')
const fileTypesUrl = new URL('../files/file-types.ts', import.meta.url).href
const requestContractUrl = new URL('../../features/employee/lib/request-contract.ts', import.meta.url).href

const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
  .replace(/import 'server-only';/, '')
  .replace(/from '@\/lib\/files\/file-types';/, `from '${fileTypesUrl}';`)
  .replace(/from '@\/features\/employee\/lib\/request-contract';/, `from '${requestContractUrl}';`)
  .replace(/import \{ createAdminClient \} from '\.\/admin';/, 'const createAdminClient = () => globalThis.__j50StorageTest.admin;')
  .replace(/import \{ createClient \} from '\.\/server';/, 'const createClient = async () => globalThis.__j50StorageTest.server;')

const {
  buildWorkspaceStoragePath,
  deleteWorkspaceFile,
  downloadWorkspaceFile,
  isPathInWorkspace,
  listWorkspaceFiles,
  uploadRequestAttachment,
  uploadWorkspaceFile,
  workspaceFileKinds,
} = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))

const orgA = '10000000-0000-0000-0000-000000000001'
const orgB = '10000000-0000-0000-0000-000000000002'
const hrUser = '20000000-0000-0000-0000-000000000001'
const ownerUser = '20000000-0000-0000-0000-000000000002'
const otherUser = '20000000-0000-0000-0000-000000000003'
const requestKey = '30000000-0000-0000-0000-000000000001'

function setup({
  userId = ownerUser,
  roles = ['Employee'],
  membershipError = null,
  uploadError = null,
  existsResult = { data: false, error: null },
  listPages = [[]],
  downloadBlob = new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
  downloadError = null,
  removeError = null,
} = {}) {
  const state = { uploads: [], lists: [], downloads: [], removes: [] }
  let listIndex = 0
  const admin = {
    storage: {
      from(bucket) {
        return {
          async upload(path, bytes, options) {
            state.uploads.push({ bucket, path, size: bytes.byteLength, options })
            return { error: uploadError }
          },
          async exists(path) {
            state.existsChecked = { bucket, path }
            return existsResult
          },
          async list(prefix, options) {
            state.lists.push({ bucket, prefix, options })
            const page = listPages[listIndex++] ?? []
            return { data: page, error: null }
          },
          async download(path, _opts, fetchOpts) {
            state.downloads.push({ bucket, path, fetchOpts })
            return { data: downloadError ? null : downloadBlob, error: downloadError }
          },
          async remove(paths) {
            state.removes.push({ bucket, paths })
            return { error: removeError }
          },
        }
      },
    },
  }
  const server = {
    auth: {
      async getUser() {
        return { data: { user: userId ? { id: userId } : null }, error: null }
      },
    },
    from() {
      const chain = {
        select() { return chain },
        eq() { return chain },
        then(resolve) {
          return Promise.resolve({
            data: membershipError ? null : roles.map(workspace_role => ({ workspace_role })),
            error: membershipError,
          }).then(resolve)
        },
      }
      return chain
    },
  }
  globalThis.__j50StorageTest = { admin, server }
  return state
}

test('workspace path helpers enforce UUID scoping and block traversal', () => {
  assert.equal(buildWorkspaceStoragePath(orgA, [ownerUser, 'doc']), `${orgA}/${ownerUser}/doc`)
  assert.equal(buildWorkspaceStoragePath('not-a-uuid', ['doc']), null)
  assert.equal(buildWorkspaceStoragePath(orgA, ['..', 'escape']), null)
  assert.equal(buildWorkspaceStoragePath(orgA, ['a/b']), null)

  assert.ok(isPathInWorkspace(orgA, `${orgA}/${ownerUser}/abc`))
  assert.ok(isPathInWorkspace(orgA, `${orgA}/${ownerUser}/abc`, ownerUser))
  assert.ok(!isPathInWorkspace(orgA, `${orgB}/${ownerUser}/abc`))
  assert.ok(!isPathInWorkspace(orgA, `${orgA}/${otherUser}/abc`, ownerUser))
  assert.ok(!isPathInWorkspace(orgA, `${orgA}/../${orgB}/abc`))
})

test('uploadWorkspaceFile checks content signature, hashes content, and scopes to workspace', async () => {
  const state = setup()
  const pdf = new File(['%PDF-1.7'], 'contract.pdf', { type: 'application/pdf' })
  const uploaded = await uploadWorkspaceFile({
    bucket: workspaceFileKinds.employee_201.bucket,
    organizationId: orgA,
    pathSegments: [ownerUser],
    file: pdf,
    contentType: 'application/pdf',
    ruleSet: 'workspaceDocument',
    label: '201 file',
  })
  assert.equal(uploaded.contentType, 'application/pdf')
  assert.equal(uploaded.sizeBytes, 8)
  assert.match(uploaded.hash, /^[0-9a-f]{64}$/)
  assert.equal(uploaded.path, `${orgA}/${ownerUser}/${uploaded.hash}`)
  assert.equal(state.uploads[0].bucket, 'employee-201-files')

  const spoofed = new File(['not a pdf'], 'fake.pdf', { type: 'application/pdf' })
  const rejected = await uploadWorkspaceFile({
    bucket: workspaceFileKinds.employee_201.bucket,
    organizationId: orgA,
    pathSegments: [ownerUser],
    file: spoofed,
    contentType: 'application/pdf',
    ruleSet: 'workspaceDocument',
    label: '201 file',
  })
  assert.match(rejected.error, /does not match its type/)
  assert.equal(state.uploads.length, 1)
})

test('uploadRequestAttachment preserves receipt and leave bucket paths', async () => {
  const state = setup()
  const pdf = new File(['%PDF-1.7'], 'receipt.pdf', { type: 'application/pdf' })
  const receipt = await uploadRequestAttachment(orgA, ownerUser, requestKey, pdf, 'application/pdf')
  assert.match(receipt.hash, /^[0-9a-f]{64}$/)
  assert.equal(state.uploads[0].bucket, 'reimbursement-receipts')
  assert.equal(state.uploads[0].path, `${orgA}/${ownerUser}/${requestKey}/${receipt.hash}`)

  const leave = await uploadRequestAttachment(orgA, ownerUser, requestKey, pdf, 'application/pdf', 'submission')
  assert.equal(state.uploads[1].bucket, 'leave-supporting-documents')
  assert.equal(state.uploads[1].path, `${orgA}/${ownerUser}/submission/${requestKey}/${leave.hash}`)
})

test('listWorkspaceFiles scopes listing to the workspace folder', async () => {
  const state = setup({
    listPages: [[
      { id: '1', name: 'handbook.pdf', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', metadata: { size: 1234, mimetype: 'application/pdf' } },
      { id: null, name: 'subfolder' },
    ]],
  })
  const listed = await listWorkspaceFiles({
    bucket: workspaceFileKinds.company_document.bucket,
    organizationId: orgA,
    folderSegments: ['policies'],
  })
  assert.equal(state.lists[0].bucket, 'company-documents')
  assert.equal(state.lists[0].prefix, `${orgA}/policies`)
  assert.equal(listed.files.length, 1)
  assert.equal(listed.files[0].path, `${orgA}/policies/handbook.pdf`)
  assert.equal(listed.files[0].sizeBytes, 1234)
})

test('downloadWorkspaceFile enforces HR-or-owner for 201 files and payslips', async () => {
  const storagePath = `${orgA}/${ownerUser}/file-hash`

  for (const kind of ['employee_201', 'payslip']) {
    // Signed out -> 401
    setup({ userId: null })
    const signedOut = await downloadWorkspaceFile({ kind, organizationId: orgA, storagePath, contentType: 'application/pdf', ownerUserId: ownerUser })
    assert.equal(signedOut.status, 401)

    // Owner -> 200
    const ownerState = setup({ userId: ownerUser, roles: ['Employee'] })
    const ownerRes = await downloadWorkspaceFile({ kind, organizationId: orgA, storagePath, contentType: 'application/pdf', ownerUserId: ownerUser })
    assert.equal(ownerRes.status, 200)
    assert.equal(ownerRes.headers.get('Cache-Control'), 'private, no-store')
    assert.equal(ownerRes.headers.get('X-Content-Type-Options'), 'nosniff')
    assert.equal(ownerState.downloads[0].bucket, workspaceFileKinds[kind].bucket)

    // HR in same workspace -> 200
    setup({ userId: hrUser, roles: ['HR'] })
    const hrRes = await downloadWorkspaceFile({ kind, organizationId: orgA, storagePath, contentType: 'application/pdf', ownerUserId: ownerUser })
    assert.equal(hrRes.status, 200)

    // Different employee in same workspace -> 403
    const otherState = setup({ userId: otherUser, roles: ['Employee'] })
    const otherRes = await downloadWorkspaceFile({ kind, organizationId: orgA, storagePath, contentType: 'application/pdf', ownerUserId: ownerUser })
    assert.equal(otherRes.status, 403)
    assert.equal(otherState.downloads.length, 0)

    // User outside workspace -> 403
    setup({ userId: hrUser, roles: [] })
    const outsideRes = await downloadWorkspaceFile({ kind, organizationId: orgA, storagePath, contentType: 'application/pdf', ownerUserId: ownerUser })
    assert.equal(outsideRes.status, 403)

    // Cross-workspace path -> 404 before Storage
    const crossState = setup({ userId: hrUser, roles: ['HR'] })
    const crossRes = await downloadWorkspaceFile({ kind, organizationId: orgA, storagePath: `${orgB}/${ownerUser}/file-hash`, contentType: 'application/pdf', ownerUserId: ownerUser })
    assert.equal(crossRes.status, 404)
    assert.equal(crossState.downloads.length, 0)
  }
})

test('downloadWorkspaceFile allows any active workspace member for company documents', async () => {
  const storagePath = `${orgA}/handbook-hash`

  setup({ userId: otherUser, roles: ['Employee'] })
  const employeeRes = await downloadWorkspaceFile({ kind: 'company_document', organizationId: orgA, storagePath, contentType: 'application/pdf' })
  assert.equal(employeeRes.status, 200)

  setup({ userId: hrUser, roles: ['HR'] })
  const hrRes = await downloadWorkspaceFile({ kind: 'company_document', organizationId: orgA, storagePath, contentType: 'application/pdf' })
  assert.equal(hrRes.status, 200)

  setup({ userId: otherUser, roles: [] })
  const nonMemberRes = await downloadWorkspaceFile({ kind: 'company_document', organizationId: orgA, storagePath, contentType: 'application/pdf' })
  assert.equal(nonMemberRes.status, 403)
})

test('deleteWorkspaceFile rejects paths outside the workspace', async () => {
  const state = setup()
  const bad = await deleteWorkspaceFile({ bucket: 'company-documents', organizationId: orgA, storagePath: `${orgB}/file` })
  assert.ok('error' in bad)
  assert.equal(state.removes.length, 0)

  const ok = await deleteWorkspaceFile({ bucket: 'company-documents', organizationId: orgA, storagePath: `${orgA}/file` })
  assert.deepEqual(ok, { ok: true })
  assert.deepEqual(state.removes[0], { bucket: 'company-documents', paths: [`${orgA}/file`] })
})
