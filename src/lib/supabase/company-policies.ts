import { createClient } from './server'
import { validatePolicies, type PolicySnapshot } from '@/features/hr/lib/policy-contract'

export async function getCompanyPolicies(organizationId: string): Promise<{ error: boolean; snapshot: PolicySnapshot | null }> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('company_policy_settings')
      .select('revision,settings,updated_at').eq('organization_id', organizationId).maybeSingle()
    if (error) return { error: true, snapshot: null }
    if (!data) return { error: false, snapshot: null }
    const result = validatePolicies(data.settings)
    if (!result.settings || !Number.isSafeInteger(data.revision) || data.revision < 1) return { error: true, snapshot: null }
    return { error: false, snapshot: { ...data, settings: result.settings } }
  } catch { return { error: true, snapshot: null } }
}
