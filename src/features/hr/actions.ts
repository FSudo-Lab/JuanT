'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { policyUuid, validatePolicies, type PolicyState } from './lib/policy-contract'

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
    const { data, error } = await supabase.rpc('decide_employee_request', {
      p_organization_id: organizationId, p_request_id: requestId, p_decision: decision,
    })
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
