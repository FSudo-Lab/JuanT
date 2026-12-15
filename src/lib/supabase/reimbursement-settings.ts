import { createClient } from './server'
import type { ReimbursementMinimums } from '@/features/employee/lib/request-contract'

export async function getReimbursementMinimums(organizationId: string): Promise<{ error: boolean; minimums: ReimbursementMinimums }> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('reimbursement_settings')
      .select('currency,minimum_amount').eq('organization_id', organizationId)
    return { error: Boolean(error), minimums: Object.fromEntries((data ?? []).map(row => [row.currency, row.minimum_amount])) }
  } catch {
    return { error: true, minimums: {} }
  }
}
