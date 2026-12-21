'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { reimbursementCurrencyCodes, type ReimbursementCurrency } from '@/features/employee/lib/request-contract'
import { policyUuid, validatePolicies, type PolicyState } from './lib/policy-contract'

export async function saveReimbursementMinimums(organizationId: string, form: FormData) {
  if (!policyUuid.test(organizationId)) return { message: 'Invalid company.' }
  const changes: Partial<Record<ReimbursementCurrency, number | null>> = {}
  for (const currency of reimbursementCurrencyCodes) {
    const value = form.get(currency)
    if (value === null) continue
    if (typeof value !== 'string' || (value !== '' && (!/^\d{1,10}(\.\d{1,2})?$/.test(value) || Number(value) <= 0))) {
      return { message: `Enter a positive ${currency} amount with at most two decimal places.` }
    }
    changes[currency] = value === '' ? null : Number(value)
  }
  if (!Object.keys(changes).length) return { message: 'There are no changes to save.' }
  try {
    const supabase = await createClient(true)
    const { error } = await supabase.rpc('save_reimbursement_minimums', {
      p_organization_id: organizationId, p_changes: changes,
    })
    if (error?.code === '42501') return { message: 'Only active HR members of this company can change its minimums.' }
    if (error) return { message: 'Could not save the reimbursement minimums. Try again.' }
    revalidatePath(`/account/workspaces/${organizationId}/hr/loans-reimbursements`)
    revalidatePath(`/account/workspaces/${organizationId}/employee/requests`)
    return { message: 'Reimbursement minimums saved.', saved: true }
  } catch {
    return { message: 'Could not save the reimbursement minimums. Try again.' }
  }
}

export async function saveCompanyPolicies(organizationId: string, _previous: PolicyState, form: FormData): Promise<PolicyState> {
  if (!policyUuid.test(organizationId)) return { message: 'Invalid company.' }
  const revisionText = String(form.get('revision') ?? '')
  if (!/^\d{1,9}$/.test(revisionText)) return { message: 'Reload settings before saving.' }
  let input: unknown
  const payload = form.get('settings')
  if (typeof payload !== 'string' || payload.length > 350000) return { message: 'The settings could not be accepted.' }
  try { input = JSON.parse(payload) } catch { return { message: 'The settings could not be accepted.' } }
  const { settings, errors } = validatePolicies(input)
  if (!settings) return { message: 'Check the highlighted fields.', errors }
  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Sign in again before saving policies.' }
    const { data: membership, error: membershipError } = await supabase.from('organization_memberships')
      .select('organization_id').eq('organization_id', organizationId).eq('user_id', user.id)
      .eq('workspace_role', 'HR').eq('state', 'Active').maybeSingle()
    if (membershipError) return { message: 'We could not verify your access. Please retry.' }
    if (!membership) return { message: 'Only active HR members of this company can change its policies.' }
    const { data, error } = await supabase.rpc('save_company_policy_settings', {
      p_organization_id: organizationId, p_expected_revision: Number(revisionText), p_settings: settings,
    })
    if (error) {
      if (error.code === '40001') return { message: 'Policies changed in another session. Reload the latest settings before editing again. Your unsaved values are still shown.', conflict: true }
      if (error.code === '42501') return { message: 'You no longer have permission to change these policies.' }
      if (error.code?.startsWith('22')) return { message: 'The settings could not be accepted. Check the fields and retry.' }
      return { message: 'We could not confirm the save. Your values are retained; retry to safely check or complete it.' }
    }
    const validated = validatePolicies(data?.settings)
    if (!validated.settings || !Number.isSafeInteger(data?.revision) || data.revision < 1) return { message: 'We could not confirm the save. Please retry.' }
    revalidatePath(`/account/workspaces/${organizationId}/hr/hr-settings`)
    revalidatePath(`/account/workspaces/${organizationId}/employee/requests`)
    revalidatePath(`/account/workspaces/${organizationId}/employee/leave`)
    return { message: 'Company policies saved.', snapshot: { revision: data.revision, settings: validated.settings, updated_at: data.updated_at } }
  } catch { return { message: 'The policy service is unavailable. Your values are retained; please retry.' } }
}

export async function decideEmployeeRequest(organizationId: string, requestId: string, _previous: string, form: FormData) {
  const decision = form.get('decision')
  if (!policyUuid.test(organizationId) || !policyUuid.test(requestId) || (decision !== 'Approved' && decision !== 'Declined')) {
    return 'Choose Approve or Decline for a valid request.'
  }
  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return 'Sign in again before reviewing requests.'
    const rawReason = form.get('decline_reason')
    const reason = typeof rawReason === 'string' ? rawReason.trim() : ''
    if (decision === 'Declined' && rawReason !== null && (!reason || reason.length > 2000)) {
      return 'Enter a decline reason of up to 2,000 characters.'
    }
    const { data, error } = decision === 'Declined' && reason
      ? await supabase.rpc('decline_reimbursement_request', {
        p_organization_id: organizationId, p_request_id: requestId, p_reason: reason,
      })
      : await supabase.rpc('decide_employee_request', {
      p_organization_id: organizationId, p_request_id: requestId, p_decision: decision,
    })
    if (error?.code === 'P0035') return 'Enter a decline reason of up to 2,000 characters.'
    if (error?.code === 'P0044') return 'Supporting documents are still missing.'
    if (error?.code === '42501') return 'Only active HR members of this company can decide requests.'
    if (error || !['saved', 'already_decided', 'missing'].includes(data)) return 'Could not confirm the decision. Try again.'
    if (data === 'missing') return 'This request is no longer available.'
    for (const section of ['hr/approval-center', 'employee/requests', 'employee/leave']) {
      revalidatePath(`/account/workspaces/${organizationId}/${section}`)
    }
    return data === 'saved' ? 'Decision saved.' : 'This request has already been decided. The saved decision is shown in the queue.'
  } catch {
    return 'Could not confirm the decision. Try again.'
  }
}

export async function requestLeaveSupportingDocument(organizationId: string, requestId: string, _previous: string) {
  if (!policyUuid.test(organizationId) || !policyUuid.test(requestId)) return 'Invalid request.'
  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return 'Sign in again before requesting a document.'
    const { data, error } = await supabase.rpc('request_leave_supporting_document', {
      p_organization_id: organizationId, p_request_id: requestId,
    })
    if (error?.code === '42501') return 'Only active HR members of this company can request documents.'
    if (error) return 'Could not confirm the document request. Try again.'
    if (data === 'missing') return 'This request is no longer available.'
    if (data === 'not_pending') return 'Only pending leave requests can receive a document request.'
    if (data === 'document_attached') return 'This leave request already has a supporting document.'
    if (!['requested', 'already_requested'].includes(data)) return 'Could not confirm the document request. Try again.'
    revalidatePath(`/account/workspaces/${organizationId}/hr/approval-center`)
    revalidatePath(`/account/workspaces/${organizationId}/employee/requests`)
    revalidatePath(`/account/workspaces/${organizationId}/employee/leave`)
    return data === 'requested'
      ? 'The employee has been notified. Approval is blocked until a document is provided.'
      : 'The employee was already notified. Approval remains blocked until a document is provided.'
  } catch {
    return 'Could not confirm the document request. Try again.'
  }
}
