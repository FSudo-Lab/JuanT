export const receiptMaxBytes = 3 * 1024 * 1024

const receiptFormats = {
  'application/pdf': { extensions: ['pdf'], signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  'image/jpeg': { extensions: ['jpg', 'jpeg'], signature: [0xff, 0xd8, 0xff] },
  'image/png': { extensions: ['png'], signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
} satisfies Record<string, { extensions: string[]; signature: number[] }>

export type ReceiptContentType = keyof typeof receiptFormats

const formats = Object.entries(receiptFormats) as [ReceiptContentType, typeof receiptFormats[ReceiptContentType]][]
export const receiptAccept = formats.flatMap(([type, { extensions }]) => [type, ...extensions.map(extension => '.' + extension)]).join(',')

export function readReceiptFile(value: FormDataEntryValue | null, label = 'receipt'):
  { file: File; contentType: ReceiptContentType } | { error: string } {
  if (!(value instanceof File) || !value.name) return { error: `Attach a supporting ${label}.` }
  if (!value.size) return { error: `The ${label} is empty. Choose another file.` }
  if (value.size > receiptMaxBytes) return { error: `Choose a ${label} that is 3 MB or smaller.` }

  const dot = value.name.lastIndexOf('.')
  const extension = dot > 0 ? value.name.slice(dot + 1).toLowerCase() : ''
  const format = formats.find(([, { extensions }]) => extensions.includes(extension))
  if (!format || (value.type && value.type !== 'application/octet-stream' && value.type !== format[0])) {
    return { error: `Choose a PDF, JPG, or PNG ${label}.` }
  }
  return { file: value, contentType: format[0] }
}

export function receiptSignatureMatches(contentType: ReceiptContentType, bytes: Uint8Array) {
  return receiptFormats[contentType].signature.every((byte, index) => bytes[index] === byte)
}

export function isReceiptContentType(value: string): value is ReceiptContentType {
  return Object.hasOwn(receiptFormats, value)
}

export function receiptFileName(contentType: ReceiptContentType, label = 'receipt') {
  return label + '.' + receiptFormats[contentType].extensions[0]
}

export function reimbursementReceiptHref(organizationId: string, requestId: string) {
  return '/api/workspaces/' + organizationId + '/reimbursement-receipts/' + requestId
}

export function leaveDocumentHref(organizationId: string, requestId: string) {
  return '/api/workspaces/' + organizationId + '/leave-documents/' + requestId
}
