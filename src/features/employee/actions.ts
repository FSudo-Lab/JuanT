'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { nextWorkspaceDate } from '@/features/workspace/lib/workspace-calendar'
import { uploadReimbursementReceipt } from '@/lib/supabase/reimbursement-receipts'
import { readReceiptFile } from './lib/reimbursement-receipt'
import { formatReimbursementMinimum, isRequestType, reimbursementCurrencyCodes, uuidPattern, validateRequest, type ReimbursementCurrency, type RequestState } from './lib/request-contract'

const leaveAdvanceError = 'Choose tomorrow or a later start date (Philippine time).'

export async function submitRequest(organizationId: string, type: string, previous: RequestState, form: FormData): Promise<RequestState> {
  if (!uuidPattern.test(organizationId) || !isRequestType(type)) return { message: 'Invalid request.' }
  const { details, errors } = validateRequest(type, form)
  const receipt = type === 'reimbursement' ? readReceiptFile(form.get('receipt')) : null
  if (receipt && 'error' in receipt) errors.receipt = receipt.error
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
      const upload = await uploadReimbursementReceipt(organizationId, user.id, submissionId, receipt.file, receipt.contentType)
        .catch(() => ({ error: 'We could not upload the receipt. Please try again.' }))
      if ('error' in upload) return { message: 'Check the highlighted fields.', errors: { receipt: upload.error } }
      receiptHash = upload.hash
    }
    const { data, error } = receiptHash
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
      if (type === 'leave' && error.code === 'P0014') return { message: 'Company leave policies are unavailable. Ask HR to save the company calendar, then reload and try again.' }
      if (type === 'leave' && (error.code === 'P0013' || error.code === 'P0015')) return {
        message: 'Check the highlighted fields.', errors: { end_date: error.code === 'P0013'
          ? 'Choose a range containing at least one leave day under the current company policy.'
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
