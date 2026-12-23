import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fileAccept,
  fileSignatureMatches,
  isAllowedContentType,
  readUploadFile,
  requestAttachmentMaxBytes,
  safeDownloadFileName,
  workspaceDocumentMaxBytes,
} from './file-types.ts'

const enc = text => new TextEncoder().encode(text)

function concatBytes(...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

const signatures = {
  pdf: enc('%PDF-1.7'),
  jpg: Uint8Array.of(0xff, 0xd8, 0xff, 0xe0),
  png: Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  webp: concatBytes(enc('RIFF'), Uint8Array.of(0x24, 0, 0, 0), enc('WEBP')),
  heic: concatBytes(Uint8Array.of(0, 0, 0, 0x18), enc('ftypheic'), Uint8Array.of(0, 0, 0, 0), enc('mif1')),
  heicCompatible: concatBytes(Uint8Array.of(0, 0, 0, 0x18), enc('ftypmif1'), Uint8Array.of(0, 0, 0, 0), enc('heic')),
  ole2: Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00),
  docx: concatBytes(Uint8Array.of(0x50, 0x4b, 0x03, 0x04), enc('[Content_Types].xml word/document.xml')),
  xlsx: concatBytes(Uint8Array.of(0x50, 0x4b, 0x03, 0x04), enc('[Content_Types].xml xl/workbook.xml')),
  plainZip: concatBytes(Uint8Array.of(0x50, 0x4b, 0x03, 0x04), enc('readme.txt')),
}

test('requestAttachment rule set preserves PDF, JPG, PNG up to 3 MB', () => {
  assert.equal(requestAttachmentMaxBytes, 3 * 1024 * 1024)
  assert.ok(isAllowedContentType('application/pdf', 'requestAttachment'))
  assert.ok(isAllowedContentType('image/jpeg', 'requestAttachment'))
  assert.ok(isAllowedContentType('image/png', 'requestAttachment'))
  assert.ok(!isAllowedContentType('image/webp', 'requestAttachment'))
  assert.ok(!isAllowedContentType('application/msword', 'requestAttachment'))

  const ok = readUploadFile(new File([signatures.pdf], 'receipt.pdf', { type: 'application/pdf' }), 'requestAttachment', 'receipt')
  assert.equal(ok.contentType, 'application/pdf')

  const oversize = readUploadFile(new File([new Uint8Array(requestAttachmentMaxBytes + 1)], 'big.png', { type: 'image/png' }), 'requestAttachment', 'receipt')
  assert.match(oversize.error, /3 MB/)

  const disallowed = readUploadFile(new File([signatures.webp], 'photo.webp', { type: 'image/webp' }), 'requestAttachment', 'receipt')
  assert.match(disallowed.error, /PDF, JPG, or PNG/)
})

test('workspaceDocument rule set accepts all 9 formats up to 10 MB', () => {
  assert.equal(workspaceDocumentMaxBytes, 10 * 1024 * 1024)
  const cases = [
    ['file.pdf', 'application/pdf', 'application/pdf'],
    ['file.png', 'image/png', 'image/png'],
    ['file.jpg', 'image/jpeg', 'image/jpeg'],
    ['file.jpeg', 'image/jpeg', 'image/jpeg'],
    ['file.webp', 'image/webp', 'image/webp'],
    ['file.heic', 'image/heic', 'image/heic'],
    ['file.heic', 'image/heif', 'image/heic'],
    ['file.doc', 'application/msword', 'application/msword'],
    ['file.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['file.xls', 'application/vnd.ms-excel', 'application/vnd.ms-excel'],
    ['file.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ]
  for (const [name, mime, expected] of cases) {
    const result = readUploadFile(new File(['data'], name, { type: mime }), 'workspaceDocument', '201 file')
    assert.equal(result.contentType, expected, `expected ${name} (${mime}) to be accepted`)
  }

  const atLimit = readUploadFile(new File([new Uint8Array(workspaceDocumentMaxBytes)], 'exact.pdf', { type: 'application/pdf' }), 'workspaceDocument', 'payslip')
  assert.equal(atLimit.contentType, 'application/pdf')

  const overLimit = readUploadFile(new File([new Uint8Array(workspaceDocumentMaxBytes + 1)], 'huge.pdf', { type: 'application/pdf' }), 'workspaceDocument', 'payslip')
  assert.match(overLimit.error, /10 MB/)

  const badType = readUploadFile(new File(['hello'], 'notes.txt', { type: 'text/plain' }), 'workspaceDocument', 'company document')
  assert.ok(badType.error)

  const accept = fileAccept('workspaceDocument')
  for (const ext of ['.pdf', '.png', '.jpg', '.webp', '.heic', '.doc', '.docx', '.xls', '.xlsx']) {
    assert.ok(accept.includes(ext), `accept string should include ${ext}`)
  }
})

test('fileSignatureMatches verifies real magic bytes and rejects spoofed content', () => {
  assert.ok(fileSignatureMatches('application/pdf', signatures.pdf))
  assert.ok(fileSignatureMatches('image/jpeg', signatures.jpg))
  assert.ok(fileSignatureMatches('image/png', signatures.png))
  assert.ok(fileSignatureMatches('image/webp', signatures.webp))
  assert.ok(fileSignatureMatches('image/heic', signatures.heic))
  assert.ok(fileSignatureMatches('image/heic', signatures.heicCompatible))
  assert.ok(fileSignatureMatches('application/msword', signatures.ole2))
  assert.ok(fileSignatureMatches('application/vnd.ms-excel', signatures.ole2))
  assert.ok(fileSignatureMatches('application/vnd.openxmlformats-officedocument.wordprocessingml.document', signatures.docx))
  assert.ok(fileSignatureMatches('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', signatures.xlsx))

  // Spoofed / mismatched signatures must fail
  assert.ok(!fileSignatureMatches('application/pdf', signatures.jpg))
  assert.ok(!fileSignatureMatches('image/webp', concatBytes(enc('RIFF'), Uint8Array.of(0, 0, 0, 0), enc('WAVE'))))
  assert.ok(!fileSignatureMatches('image/heic', concatBytes(Uint8Array.of(0, 0, 0, 0x18), enc('ftypisom'))))
  assert.ok(!fileSignatureMatches('application/vnd.openxmlformats-officedocument.wordprocessingml.document', signatures.plainZip))
  assert.ok(!fileSignatureMatches('application/vnd.openxmlformats-officedocument.wordprocessingml.document', signatures.xlsx))
  assert.ok(!fileSignatureMatches('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', signatures.docx))
})

test('safeDownloadFileName sanitizes characters and appends matching extension', () => {
  assert.equal(safeDownloadFileName('application/pdf', 'receipt'), 'receipt.pdf')
  assert.equal(safeDownloadFileName('application/pdf', '2026 Payslip.pdf'), '2026-Payslip.pdf')
  assert.equal(safeDownloadFileName('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '../evil"\r\nname'), 'evil-name.xlsx')
})
