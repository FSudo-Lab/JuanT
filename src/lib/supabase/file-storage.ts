import 'server-only'

import { createHash } from 'node:crypto'
import {
  fileRuleSets,
  fileSignatureMatches,
  isAllowedContentType,
  safeDownloadFileName,
  type AllowedFileContentType,
  type FileRuleSetName,
  type RequestAttachmentContentType,
  type RuleSetContentType,
} from '@/lib/files/file-types'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createAdminClient } from './admin'
import { createClient } from './server'

export const privateFileHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
} as const

export type WorkspaceFileAccess = 'hr_or_owner' | 'workspace_member' | 'request_attachment'

export const workspaceFileKinds = {
  reimbursement: {
    bucket: 'reimbursement-receipts',
    ruleSet: 'requestAttachment',
    access: 'request_attachment',
    label: 'receipt',
  },
  leave: {
    bucket: 'leave-supporting-documents',
    ruleSet: 'requestAttachment',
    access: 'request_attachment',
    label: 'document',
  },
  employee_201: {
    bucket: 'employee-201-files',
    ruleSet: 'workspaceDocument',
    access: 'hr_or_owner',
    label: '201 file',
  },
  company_document: {
    bucket: 'company-documents',
    ruleSet: 'workspaceDocument',
    access: 'workspace_member',
    label: 'company document',
  },
  payslip: {
    bucket: 'employee-payslips',
    ruleSet: 'workspaceDocument',
    access: 'hr_or_owner',
    label: 'payslip',
  },
} as const satisfies Record<string, {
  bucket: string
  ruleSet: FileRuleSetName
  access: WorkspaceFileAccess
  label: string
}>

export type WorkspaceFileKind = keyof typeof workspaceFileKinds
export type RequestAttachmentKind = 'reimbursement' | 'leave'

const requestAttachmentRpcs: Record<RequestAttachmentKind, string> = {
  reimbursement: 'list_reimbursement_receipts',
  leave: 'list_leave_documents',
}

type RequestAttachmentRecord = {
  request_id: string
  storage_path: string
  mime_type: string
  size_bytes: number
}

export type WorkspaceStorageFileEntry = {
  name: string
  path: string
  id: string | null
  createdAt: string | null
  updatedAt: string | null
  sizeBytes: number | null
  contentType: string | null
}

function isSafePathSegment(segment: string) {
  return (
    segment.length > 0 &&
    segment !== '.' &&
    segment !== '..' &&
    !segment.includes('/') &&
    !segment.includes('\\') &&
    !segment.includes('\0')
  )
}

export function buildWorkspaceStoragePath(organizationId: string, segments: readonly string[]) {
  if (!uuidPattern.test(organizationId)) return null
  if (!segments.every(isSafePathSegment)) return null
  return [organizationId, ...segments].map(part => part.toLowerCase()).join('/')
}

export function isPathInWorkspace(organizationId: string, storagePath: string, ownerUserId?: string) {
  if (!uuidPattern.test(organizationId)) return false
  if (ownerUserId !== undefined && !uuidPattern.test(ownerUserId)) return false
  const parts = storagePath.split('/')
  if (parts.length < 2 || !parts.every(isSafePathSegment)) return false
  if (parts[0].toLowerCase() !== organizationId.toLowerCase()) return false
  if (ownerUserId !== undefined) {
    if (parts.length < 3 || parts[1].toLowerCase() !== ownerUserId.toLowerCase()) return false
  }
  return true
}

export async function uploadWorkspaceFile<R extends FileRuleSetName>({
  bucket,
  organizationId,
  pathSegments,
  file,
  contentType,
  ruleSet,
  label = 'file',
}: {
  bucket: string
  organizationId: string
  pathSegments: readonly string[]
  file: File
  contentType: RuleSetContentType<R>
  ruleSet: R
  label?: string
}): Promise<{ path: string; hash: string; contentType: RuleSetContentType<R>; sizeBytes: number } | { error: string }> {
  const rules = fileRuleSets[ruleSet]
  if (!isAllowedContentType(contentType, ruleSet)) {
    return { error: `Choose a ${rules.allowedLabel} ${label}.` }
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!bytes.byteLength) {
    return { error: `The ${label} is empty. Choose another file.` }
  }
  if (bytes.byteLength > rules.maxBytes) {
    return { error: `Choose a ${label} that is ${rules.maxSizeLabel} or smaller.` }
  }
  if (!fileSignatureMatches(contentType, bytes)) {
    return { error: `The file content does not match its type. Choose a ${rules.allowedLabel} ${label}.` }
  }

  const hash = createHash('sha256').update(bytes).digest('hex')
  const path = buildWorkspaceStoragePath(organizationId, [...pathSegments, hash])
  if (!path) {
    return { error: `We could not upload the ${label}. Please try again.` }
  }

  const storage = createAdminClient().storage.from(bucket)
  const { error } = await storage.upload(path, bytes, { contentType, upsert: false })
  if (error) {
    // The same file may already exist after an earlier attempt. Its key includes the content hash.
    const existing = await storage.exists(path)
    if (!existing.data || existing.error) {
      return { error: `We could not upload the ${label}. Please try again.` }
    }
  }
  return { path, hash, contentType, sizeBytes: bytes.byteLength }
}

export async function listWorkspaceFiles({
  bucket,
  organizationId,
  folderSegments = [],
  limit = 100,
}: {
  bucket: string
  organizationId: string
  folderSegments?: readonly string[]
  limit?: number
}): Promise<{ files: WorkspaceStorageFileEntry[] } | { error: string }> {
  const prefix = buildWorkspaceStoragePath(organizationId, folderSegments)
  if (!prefix) return { error: 'Invalid workspace folder.' }

  try {
    const storage = createAdminClient().storage.from(bucket)
    const files: WorkspaceStorageFileEntry[] = []
    const pageSize = Math.max(1, Math.min(limit, 1000))

    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await storage.list(prefix, {
        limit: pageSize,
        offset,
        sortBy: { column: 'name', order: 'desc' },
      })
      if (error || !Array.isArray(data)) {
        return { error: 'We could not list files right now. Please try again.' }
      }
      for (const entry of data) {
        if (!entry.id) continue
        const metadata = (entry.metadata ?? {}) as Record<string, unknown>
        const rawSize = Number(metadata.size)
        files.push({
          name: entry.name,
          path: `${prefix}/${entry.name}`,
          id: entry.id,
          createdAt: entry.created_at ?? null,
          updatedAt: entry.updated_at ?? null,
          sizeBytes: Number.isFinite(rawSize) ? rawSize : null,
          contentType: typeof metadata.mimetype === 'string' ? metadata.mimetype : null,
        })
      }
      if (data.length < pageSize) return { files }
    }
  } catch {
    return { error: 'We could not list files right now. Please try again.' }
  }
}

export async function canAccessWorkspaceFile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  {
    organizationId,
    userId,
    access,
    ownerUserId,
  }: {
    organizationId: string
    userId: string
    access: Exclude<WorkspaceFileAccess, 'request_attachment'>
    ownerUserId?: string
  },
): Promise<{ allowed: true } | { allowed: false; reason: 'denied' | 'unavailable' }> {
  if (!uuidPattern.test(organizationId)) return { allowed: false, reason: 'denied' }
  if (access === 'hr_or_owner' && ownerUserId !== undefined && !uuidPattern.test(ownerUserId)) {
    return { allowed: false, reason: 'denied' }
  }

  try {
    const { data, error } = await supabase
      .from('organization_memberships')
      .select('workspace_role')
      .eq('organization_id', organizationId)
      .eq('user_id', userId)
      .eq('state', 'Active')

    if (error) {
      return { allowed: false, reason: error.code === '42501' ? 'denied' : 'unavailable' }
    }
    const roles = (data ?? []).map(row => row.workspace_role)
    if (!roles.length) return { allowed: false, reason: 'denied' }

    if (access === 'workspace_member') return { allowed: true }
    if (roles.includes('HR')) return { allowed: true }
    if (ownerUserId && userId.toLowerCase() === ownerUserId.toLowerCase()) return { allowed: true }
    return { allowed: false, reason: 'denied' }
  } catch {
    return { allowed: false, reason: 'unavailable' }
  }
}

async function streamPrivateBucketFile({
  bucket,
  storagePath,
  contentType,
  expectedSizeBytes,
  downloadName,
  unavailable,
  retry,
}: {
  bucket: string
  storagePath: string
  contentType: AllowedFileContentType
  expectedSizeBytes?: number
  downloadName: string
  unavailable: () => Response
  retry: () => Response
}) {
  const { data: file, error: storageError } = await createAdminClient().storage
    .from(bucket)
    .download(storagePath, {}, { cache: 'no-store' })

  if (storageError) {
    const status = storageError.statusCode ?? storageError.status
    return Number(status) === 404 ? unavailable() : retry()
  }
  if (!file || (expectedSizeBytes !== undefined && file.size !== expectedSizeBytes)) {
    return unavailable()
  }
  return new Response(file, {
    headers: {
      ...privateFileHeaders,
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${safeDownloadFileName(contentType, downloadName)}"`,
    },
  })
}

export async function downloadWorkspaceFile({
  kind,
  bucket,
  organizationId,
  storagePath,
  contentType,
  sizeBytes,
  ownerUserId,
  fileName,
}: {
  kind: Exclude<WorkspaceFileKind, RequestAttachmentKind>
  bucket?: string
  organizationId: string
  storagePath: string
  contentType: string
  sizeBytes?: number
  ownerUserId?: string
  fileName?: string
}) {
  const config = workspaceFileKinds[kind]
  const targetBucket = bucket ?? config.bucket
  const label = config.label
  const unavailable = () => new Response(`${label[0].toUpperCase()}${label.slice(1)} unavailable.`, { status: 404, headers: privateFileHeaders })
  const denied = () => new Response(`You do not have access to this ${label}.`, { status: 403, headers: privateFileHeaders })
  const retry = () => new Response(`The ${label} could not be loaded. Try again.`, { status: 503, headers: privateFileHeaders })

  if (!isAllowedContentType(contentType, config.ruleSet)) return unavailable()
  if (!isPathInWorkspace(organizationId, storagePath, config.access === 'hr_or_owner' ? ownerUserId : undefined)) {
    return unavailable()
  }

  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) {
      return new Response(`Sign in to download this ${label}.`, { status: 401, headers: privateFileHeaders })
    }

    const access = await canAccessWorkspaceFile(supabase, {
      organizationId,
      userId: user.id,
      access: config.access,
      ownerUserId,
    })
    if (!access.allowed) return access.reason === 'denied' ? denied() : retry()

    return await streamPrivateBucketFile({
      bucket: targetBucket,
      storagePath,
      contentType,
      expectedSizeBytes: sizeBytes,
      downloadName: fileName ?? label,
      unavailable,
      retry,
    })
  } catch {
    return retry()
  }
}

export async function deleteWorkspaceFile({
  bucket,
  organizationId,
  storagePath,
}: {
  bucket: string
  organizationId: string
  storagePath: string
}): Promise<{ ok: true } | { error: string }> {
  if (!isPathInWorkspace(organizationId, storagePath)) {
    return { error: 'Invalid workspace file path.' }
  }
  try {
    const { error } = await createAdminClient().storage.from(bucket).remove([storagePath])
    if (error) return { error: 'We could not delete the file. Please try again.' }
    return { ok: true }
  } catch {
    return { error: 'We could not delete the file. Please try again.' }
  }
}

export async function uploadRequestAttachment(
  organizationId: string,
  userId: string,
  requestKey: string,
  file: File,
  contentType: RequestAttachmentContentType,
  leaveStage?: 'submission' | 'update',
): Promise<{ hash: string } | { error: string }> {
  const kind: RequestAttachmentKind = leaveStage ? 'leave' : 'reimbursement'
  const { bucket, label, ruleSet } = workspaceFileKinds[kind]
  const result = await uploadWorkspaceFile({
    bucket,
    organizationId,
    pathSegments: [userId, ...(leaveStage ? [leaveStage] : []), requestKey],
    file,
    contentType,
    ruleSet,
    label,
  })
  return 'error' in result ? result : { hash: result.hash }
}

export async function readRequestAttachments(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  requestIds: string[],
  kind: RequestAttachmentKind,
): Promise<RequestAttachmentRecord[] | null> {
  if (!requestIds.length) return []
  try {
    const { data, error } = await supabase.rpc(requestAttachmentRpcs[kind], {
      p_organization_id: organizationId,
      p_request_ids: requestIds,
    })
    return !error && Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

export async function downloadRequestAttachment(
  organizationId: string,
  requestId: string,
  kind: RequestAttachmentKind,
) {
  const { label, bucket, ruleSet } = workspaceFileKinds[kind]
  const unavailable = () =>
    new Response(kind === 'leave' ? 'Document unavailable.' : 'Receipt unavailable.', {
      status: 404,
      headers: privateFileHeaders,
    })
  const retry = () =>
    new Response(`The ${label} could not be loaded. Try again.`, {
      status: 503,
      headers: privateFileHeaders,
    })
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(requestId)) return unavailable()

  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) {
      return new Response(`Sign in to download this ${label}.`, {
        status: 401,
        headers: privateFileHeaders,
      })
    }
    const files = await readRequestAttachments(supabase, organizationId, [requestId], kind)
    if (!files) return retry()
    const attachment = files[0]
    if (!attachment || !isAllowedContentType(attachment.mime_type, ruleSet)) return unavailable()
    if (!isPathInWorkspace(organizationId, attachment.storage_path)) return unavailable()

    return await streamPrivateBucketFile({
      bucket,
      storagePath: attachment.storage_path,
      contentType: attachment.mime_type,
      expectedSizeBytes: attachment.size_bytes,
      downloadName: label,
      unavailable,
      retry,
    })
  } catch {
    return retry()
  }
}
