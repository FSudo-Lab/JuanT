import 'server-only'

import { createClient } from './server'
import { toHrListItem, type HrListItem } from '@/features/hr/lists/contract'
import type { HrListKey } from '@/features/hr/lists/config'

// The one shared helper for the HR list pages: list, add and change status. Reads go through RLS
// (active HR of the workspace only); writes go through the J-52 database functions, which check
// active HR membership again.

export const hrListLimit = 500

export async function listHrListItems(organizationId: string, listKey: HrListKey) {
  try {
    const supabase = await createClient()
    const read = (columns: string) => supabase
      .from('hr_list_items')
      .select(columns)
      .eq('organization_id', organizationId)
      .eq('list_key', listKey)
      .order('created_at', { ascending: false })
      .limit(hrListLimit + 1)
    let { data, error } = await read('id, status, fields, created_at, status_dates')
    // Before docs/j-54-hr-list-status-dates.sql is applied the column does not exist yet; keep the
    // lists working without status dates instead of failing the whole page.
    if (error?.code === '42703') ({ data, error } = await read('id, status, fields, created_at'))
    if (error || !Array.isArray(data)) return null
    const items = data.map(toHrListItem).filter((item): item is HrListItem => item !== null)
    return { items: items.slice(0, hrListLimit), truncated: items.length > hrListLimit }
  } catch {
    return null
  }
}

type WriteResult = { ok: true; id?: string } | { ok: false; reason: 'forbidden' | 'stale' | 'missing' | 'failed' }

function failure(code: string | undefined): WriteResult {
  if (code === '42501') return { ok: false, reason: 'forbidden' }
  if (code === '40001') return { ok: false, reason: 'stale' }
  if (code === 'P0002') return { ok: false, reason: 'missing' }
  return { ok: false, reason: 'failed' }
}

export async function addHrListItem(
  organizationId: string, listKey: HrListKey, status: string, fields: Record<string, string>, submissionId: string,
): Promise<WriteResult> {
  try {
    const supabase = await createClient(true)
    const { data, error } = await supabase.rpc('add_hr_list_item', {
      p_organization_id: organizationId, p_list_key: listKey, p_status: status, p_fields: fields, p_submission_id: submissionId,
    })
    if (error) return failure(error.code)
    return { ok: true, id: typeof data === 'string' ? data : undefined }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

export async function setHrListItemStatus(
  organizationId: string, listKey: HrListKey, itemId: string, from: string, to: string,
): Promise<WriteResult> {
  try {
    const supabase = await createClient(true)
    const { error } = await supabase.rpc('set_hr_list_item_status', {
      p_organization_id: organizationId, p_list_key: listKey, p_item_id: itemId, p_from: from, p_to: to,
    })
    return error ? failure(error.code) : { ok: true }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
