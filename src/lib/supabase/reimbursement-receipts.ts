import 'server-only'

import { createHash } from 'node:crypto'
import { isReceiptContentType, receiptFileName, receiptSignatureMatches, type ReceiptContentType } from '@/features/employee/lib/reimbursement-receipt'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createAdminClient } from './admin'
import { createClient } from './server'

const bucketName = 'reimbursement-receipts'
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

type Receipt = {
  request_id: string
  storage_path: string
  mime_type: string
  size_bytes: number
}

export async function uploadReimbursementReceipt(organizationId: string, userId: string, submissionId: string, file: File, contentType: ReceiptContentType): Promise<{ hash: string } | { error: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!receiptSignatureMatches(contentType, bytes)) {
    return { error: 'The file content does not match its type. Choose a PDF, JPG, or PNG receipt.' }
  }
  const hash = createHash('sha256').update(bytes).digest('hex')
  const path = [organizationId, userId, submissionId, hash].map(part => part.toLowerCase()).join('/')
  const bucket = createAdminClient().storage.from(bucketName)
  const { error } = await bucket.upload(path, bytes, { contentType, upsert: false })
  if (error) {
    // The same file may already exist after an earlier attempt. Its key includes the content hash.
    const existing = await bucket.exists(path)
    if (!existing.data || existing.error) return { error: 'We could not upload the receipt. Please try again.' }
  }
  return { hash }
}

export async function readReimbursementReceipts(
  supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, requestIds: string[],
): Promise<Receipt[] | null> {
  if (!requestIds.length) return []
  try {
    const { data, error } = await supabase.rpc('list_reimbursement_receipts', {
      p_organization_id: organizationId, p_request_ids: requestIds,
    })
    return !error && Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

export async function downloadReimbursementReceipt(organizationId: string, requestId: string) {
  const unavailable = () => new Response('Receipt unavailable.', { status: 404, headers: privateHeaders })
  const retry = () => new Response('The receipt could not be loaded. Try again.', { status: 503, headers: privateHeaders })
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(requestId)) return unavailable()

  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) {
      return new Response('Sign in to download this receipt.', { status: 401, headers: privateHeaders })
    }
    const receipts = await readReimbursementReceipts(supabase, organizationId, [requestId])
    if (!receipts) return retry()
    const receipt = receipts[0]
    if (!receipt || !isReceiptContentType(receipt.mime_type)) return unavailable()

    const { data: file, error: storageError } = await createAdminClient().storage.from(bucketName)
      .download(receipt.storage_path, {}, { cache: 'no-store' })
    if (storageError) {
      const status = storageError.statusCode ?? storageError.status
      return Number(status) === 404 ? unavailable() : retry()
    }
    if (!file || file.size !== receipt.size_bytes) return unavailable()
    return new Response(file, {
      headers: {
        ...privateHeaders,
        'Content-Type': receipt.mime_type,
        'Content-Disposition': 'attachment; filename="' + receiptFileName(receipt.mime_type) + '"',
      },
    })
  } catch {
    return retry()
  }
}
