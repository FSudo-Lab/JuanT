'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { nextWorkspaceDate } from '@/features/workspace/lib/workspace-calendar'
import { uploadRequestAttachment } from '@/lib/supabase/file-storage'
import { readUploadFile } from '@/lib/files/file-types'
import { formatReimbursementMinimum, isRequestType, reimbursementCurrencyCodes, uuidPattern, validateRequest, type ReimbursementCurrency, type RequestState } from './lib/request-contract'

const leaveAdvanceError = 'Choose tomorrow or a later start date (Philippine time).'

export async function submitRequest(organizationId: string, type: string, previous: RequestState, form: FormData): Promise<RequestState> {
  if (!uuidPattern.test(organizationId) || !isRequestType(type)) return { message: 'Invalid request.' }
  const { details, errors } = validateRequest(type, form)
  const receipt = type === 'reimbursement' ? readUploadFile(form.get('receipt'), 'requestAttachment', 'receipt') : null
  if (receipt && 'error' in receipt) errors.receipt = receipt.error
  const documentValue = type === 'leave' ? form.get('supporting_document') : null
  // Next's multipart parser represents an unselected file input as a zero-byte placeholder
  // (name "", "blob", or "undefined", with empty or application/octet-stream MIME type).
  const noDocument = documentValue === null || (
    documentValue instanceof File &&
    documentValue.size === 0 &&
    (!documentValue.name || documentValue.name === 'blob' || documentValue.name === 'undefined') &&
    (!documentValue.type || documentValue.type === 'application/octet-stream')
  )
  const document = noDocument ? null : readUploadFile(documentValue, 'requestAttachment', 'document')
  if (document && 'error' in document) errors.supporting_document = document.error
  if (type === 'leave' && typeof details.start_date === 'string' && !errors.start_date && details.start_date < nextWorkspaceDate()) {
    errors.start_date = leaveAdvanceError
  }
  if (Object.keys(errors).length) return { message: 'Check the highlighted fields.', errors, reimbursementMinimums: previous.reimbursementMinimums }
  const submissionId = String(form.get('submission_id') ?? '')
  if (!uuidPattern.test(submissionId)) return { message: 'Close and reopen the form, then try again.' }
  let id: string
  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Your session has expired. Sign in again before submitting.' }
    const { data: membership, error: membershipError } = await supabase.from('organization_memberships')
      .select('organization_id').eq('organization_id', organizationId).eq('user_id', user.id)
      .eq('workspace_role', 'Employee').eq('state', 'Active').maybeSingle()
    if (membershipError) return { message: 'We could not verify your access. Please try again.' }
    if (!membership) return { message: 'An active Employee membership is required.' }
    const parameters = { p_organization_id: organizationId, p_details: details, p_submission_id: submissionId }
    let receiptHash: string | undefined
    if (receipt && 'file' in receipt) {
      const upload = await uploadRequestAttachment(organizationId, user.id, submissionId, receipt.file, receipt.contentType)
        .catch(() => ({ error: 'We could not upload the receipt. Please try again.' }))
      if ('error' in upload) return { message: 'Check the highlighted fields.', errors: { receipt: upload.error } }
      receiptHash = upload.hash
    }
    let documentHash: string | undefined
    if (document && 'file' in document) {
      const upload = await uploadRequestAttachment(organizationId, user.id, submissionId, document.file, document.contentType, 'submission')
      if ('error' in upload) return { message: 'Check the highlighted fields.', errors: { supporting_document: upload.error } }
      documentHash = upload.hash
    }
    const { data, error } = documentHash
      ? await supabase.rpc('submit_leave_with_document', { ...parameters, p_document_hash: documentHash })
      : receiptHash
      ? await supabase.rpc('submit_reimbursement_with_receipt', { ...parameters, p_receipt_hash: receiptHash })
      : type === 'leave'
        ? await supabase.rpc('submit_leave_request', parameters)
        : await supabase.rpc('submit_employee_request', { ...parameters, p_request_type: type })
    if (error) {
      if (type === 'reimbursement' && error.code === 'P0036') return {
        message: 'Check the highlighted fields.',
        errors: { receipt: 'We could not verify the receipt upload. Please try again.' },
      }
      if (type === 'reimbursement' && error.code === 'P0037') return {
        message: 'This submission already has a different receipt. Check your request history.',
      }
      if (type === 'reimbursement' && error.code === 'P0034') {
        const minimum = Number(error.details)
        const currency = details.currency as ReimbursementCurrency
        if (Number.isFinite(minimum) && minimum > 0 && reimbursementCurrencyCodes.includes(currency)) return {
          message: 'Check the highlighted fields.',
          reimbursementMinimums: { ...previous.reimbursementMinimums, [currency]: minimum },
          amountErrorCurrency: currency,
          errors: { amount: `Enter at least ${formatReimbursementMinimum(minimum, currency)}.` },
        }
      }
      if (type === 'schedule_change' && (error.code === 'P0032' || error.code === 'P0033')) return {
        message: 'Check the highlighted fields.',
        errors: { [error.code === 'P0032' ? 'starts_at' : 'ends_at']: 'Choose tomorrow or a later date (Philippine time).' },
      }
      if (type === 'schedule_change' && error.code === 'P0031') return {
        message: 'Check the highlighted fields.',
        errors: { current_schedule: 'This shift is no longer available. Reload and select a current schedule.' },
      }
      if (type === 'leave' && error.code === 'P0038') return {
        message: 'Check the highlighted fields.', errors: { start_date: leaveAdvanceError },
      }
      if (type === 'leave' && error.code === 'P0043') return {
        message: 'Check the highlighted fields.', errors: { supporting_document: 'A supporting document is required under the current company leave policy.' },
      }
      if (type === 'leave' && error.code === 'P0041') return {
        message: 'Check the highlighted fields.', errors: { supporting_document: 'We could not verify the document upload. Please try again.' },
      }
      if (type === 'leave' && error.code === 'P0042') return {
        message: 'This request was already filed. Check your leave history to view or update the document.',
      }
      if (type === 'leave' && error.code === 'P0014') return { message: 'Company leave policies are unavailable. Ask HR to save the company calendar, then reload and try again.' }
      if (type === 'leave' && (error.code === 'P0013' || error.code === 'P0015')) return {
        message: 'Check the highlighted fields.', errors: { end_date: error.code === 'P0013'
          ? 'Choose a range containing at least one eligible leave day under your current schedule and company policy.'
          : 'Choose a valid date range of at most ten years.' },
      }

      if (error.code === '42501') return { message: 'We could not authorize this request. Refresh the page and check that you are in your Employee workspace.' }
      if (error.code === '22023' || error.code?.startsWith('22')) return { message: 'The request details could not be accepted. Check the dates, times and amount.' }
      return { message: 'We could not confirm submission. Retry this form to safely check or complete the same request.' }
    }
    if (typeof data !== 'string' || !uuidPattern.test(data)) return { message: 'We could not confirm submission. Please retry this form.' }
    id = data
  } catch {
    return { message: 'The request service is unavailable. Retry this form to safely check or complete the same request.' }
  }
  revalidatePath(`/account/workspaces/${organizationId}/employee/requests`)
  if (type === 'reimbursement') revalidatePath(`/account/workspaces/${organizationId}/hr/approval-center`)
  if (type === 'leave') revalidatePath(`/account/workspaces/${organizationId}/employee/leave`)
  return { message: 'Request submitted. Status: Pending. HR — awaiting assignment.', id }
}

export async function updateLeaveDocument(organizationId: string, requestId: string, _previous: RequestState, form: FormData): Promise<RequestState> {
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(requestId)) return { message: 'Invalid request.' }
  const document = readUploadFile(form.get('supporting_document'), 'requestAttachment', 'document')
  if ('error' in document) return { message: document.error }

  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Sign in again before updating your document.' }
    const { data: membership, error: membershipError } = await supabase.from('organization_memberships')
      .select('organization_id').eq('organization_id', organizationId).eq('user_id', user.id)
      .eq('workspace_role', 'Employee').eq('state', 'Active').maybeSingle()
    if (membershipError) return { message: 'We could not verify your access. Please try again.' }
    if (!membership) return { message: 'An active Employee membership is required.' }
    const { data: request, error: requestError } = await supabase.from('employee_requests')
      .select('id').eq('organization_id', organizationId).eq('requester_user_id', user.id)
      .eq('id', requestId).eq('request_type', 'leave').eq('status', 'Pending').maybeSingle()
    if (requestError) return { message: 'We could not check this leave request. Please try again.' }
    if (!request) return { message: 'You can only update documents on your own pending leave requests.' }

    const upload = await uploadRequestAttachment(organizationId, user.id, requestId, document.file, document.contentType, 'update')
    if ('error' in upload) return { message: upload.error }
    const { error } = await supabase.rpc('update_leave_document', {
      p_organization_id: organizationId, p_request_id: requestId, p_document_hash: upload.hash,
    })
    if (error?.code === '42501') return { message: 'This leave request is no longer available for editing.' }
    if (error) return { message: 'We could not save the document. Please try again.' }
  } catch {
    return { message: 'The document service is unavailable. Please try again.' }
  }
  revalidatePath(`/account/workspaces/${organizationId}/employee/requests`)
  revalidatePath(`/account/workspaces/${organizationId}/employee/leave`)
  revalidatePath(`/account/workspaces/${organizationId}/hr/approval-center`)
  return { message: 'Supporting document saved.', id: requestId }
}
