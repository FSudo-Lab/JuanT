import 'server-only'

import { createHash } from 'node:crypto'
import { isReceiptContentType, receiptFileName, receiptSignatureMatches, type ReceiptContentType } from '@/features/employee/lib/reimbursement-receipt'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createAdminClient } from './admin'
import { createClient } from './server'

const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

const attachments = {
  reimbursement: { label: 'receipt', bucket: 'reimbursement-receipts', listRpc: 'list_reimbursement_receipts' },
  leave: { label: 'document', bucket: 'leave-supporting-documents', listRpc: 'list_leave_documents' },
} as const

type AttachmentKind = keyof typeof attachments

type Attachment = {
  request_id: string
  storage_path: string
  mime_type: string
  size_bytes: number
}

export async function uploadRequestAttachment(organizationId: string, userId: string, requestKey: string, file: File, contentType: ReceiptContentType, leaveStage?: 'submission' | 'update'): Promise<{ hash: string } | { error: string }> {
  const { label, bucket: bucketName } = attachments[leaveStage ? 'leave' : 'reimbursement']
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!receiptSignatureMatches(contentType, bytes)) {
    return { error: `The file content does not match its type. Choose a PDF, JPG, or PNG ${label}.` }
  }
  const hash = createHash('sha256').update(bytes).digest('hex')
  const path = [organizationId, userId, ...(leaveStage ? [leaveStage] : []), requestKey, hash].map(part => part.toLowerCase()).join('/')
  const bucket = createAdminClient().storage.from(bucketName)
  const { error } = await bucket.upload(path, bytes, { contentType, upsert: false })
  if (error) {
    // The same file may already exist after an earlier attempt. Its key includes the content hash.
    const existing = await bucket.exists(path)
    if (!existing.data || existing.error) return { error: `We could not upload the ${label}. Please try again.` }
  }
  return { hash }
}

export async function readRequestAttachments(
  supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, requestIds: string[], kind: AttachmentKind,
): Promise<Attachment[] | null> {
  if (!requestIds.length) return []
  try {
    const { data, error } = await supabase.rpc(attachments[kind].listRpc, {
      p_organization_id: organizationId, p_request_ids: requestIds,
    })
    return !error && Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

export async function downloadRequestAttachment(organizationId: string, requestId: string, kind: AttachmentKind) {
  const { label, bucket } = attachments[kind]
  const unavailable = () => new Response(kind === 'leave' ? 'Document unavailable.' : 'Receipt unavailable.', { status: 404, headers: privateHeaders })
  const retry = () => new Response(`The ${label} could not be loaded. Try again.`, { status: 503, headers: privateHeaders })
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(requestId)) return unavailable()

  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) {
      return new Response(`Sign in to download this ${label}.`, { status: 401, headers: privateHeaders })
    }
    const files = await readRequestAttachments(supabase, organizationId, [requestId], kind)
    if (!files) return retry()
    const attachment = files[0]
    if (!attachment || !isReceiptContentType(attachment.mime_type)) return unavailable()

    const { data: file, error: storageError } = await createAdminClient().storage.from(bucket)
      .download(attachment.storage_path, {}, { cache: 'no-store' })
    if (storageError) {
      const status = storageError.statusCode ?? storageError.status
      return Number(status) === 404 ? unavailable() : retry()
    }
    if (!file || file.size !== attachment.size_bytes) return unavailable()
    return new Response(file, {
      headers: {
        ...privateHeaders,
        'Content-Type': attachment.mime_type,
        'Content-Disposition': 'attachment; filename="' + receiptFileName(attachment.mime_type, label) + '"',
      },
    })
  } catch {
    return retry()
  }
}
