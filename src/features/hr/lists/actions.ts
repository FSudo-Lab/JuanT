'use server'

import { revalidatePath } from 'next/cache'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { addHrListItem, setHrListItemStatus } from '@/lib/supabase/hr-lists'
import { hrListConfigs, isHrListKey, type HrListKey } from './config'
import { listActiveDepartments } from '@/lib/supabase/departments'
import { workspaceDate } from '@/features/workspace/lib/workspace-calendar'
import { findHrListMove, readHrListFields, type FieldErrors, type HrListDepartment } from './contract'

export type HrListAddResult = { success: boolean; message: string; errors?: FieldErrors; submissionId?: string }
export type HrListMoveResult = { success: boolean; message: string }

const messages = {
  forbidden: 'An active HR role in this workspace is required.',
  stale: 'This record was changed by someone else. The list has been refreshed; try again.',
  missing: 'This record is no longer in this workspace. Refresh the page.',
  failed: 'The change could not be saved. Check your connection and try again.',
}

function listPath(organizationId: string, listKey: HrListKey) {
  return '/account/workspaces/' + organizationId + '/hr/' + listKey
}

export async function addHrListEntry(
  organizationId: string, listKey: string, _previous: HrListAddResult | null, form: FormData,
): Promise<HrListAddResult> {
  if (!uuidPattern.test(organizationId) || !isHrListKey(listKey)) return { success: false, message: 'This list is not available.' }
  const config = hrListConfigs[listKey]
  if (!config.add.enabled) return { success: false, message: 'Adding records is turned off for this page.' }

  const submissionId = String(form.get('submissionId') ?? '')
  if (!uuidPattern.test(submissionId)) return { success: false, message: 'Reload the page and try again.' }
  // Department fields must name one of the workspace's active departments, checked on the server.
  let departments: HrListDepartment[] | undefined
  if (config.add.fields.some((field) => field.type === 'department')) {
    const active = await listActiveDepartments(organizationId)
    if (!active) return { success: false, message: 'Departments could not be loaded. Try again.', submissionId }
    departments = active
  }
  const input = readHrListFields(config, (name) => form.get(name), { departments, today: workspaceDate() })
  if ('errors' in input) return { success: false, message: 'Check the highlighted fields.', errors: input.errors, submissionId }

  // The starting status always comes from the page settings, never from the form.
  const result = await addHrListItem(organizationId, listKey, config.add.initialStatus, input.fields, submissionId)
  if (!result.ok) return { success: false, message: messages[result.reason], submissionId }
  revalidatePath(listPath(organizationId, listKey))
  return { success: true, message: 'Saved as ' + config.add.initialStatus + '.' }
}

export async function moveHrListEntry(
  organizationId: string, listKey: string, itemId: string, from: string, to: string,
): Promise<HrListMoveResult> {
  if (!uuidPattern.test(organizationId) || !uuidPattern.test(itemId) || !isHrListKey(listKey)) {
    return { success: false, message: 'This record is not available.' }
  }
  const move = typeof from === 'string' && typeof to === 'string' ? findHrListMove(hrListConfigs[listKey], from, to) : undefined
  if (!move) return { success: false, message: 'This status change is not allowed.' }
  if (move.opens) return { success: false, message: move.label + ' needs more details. Use the ' + move.label + ' form.' }

  const result = await setHrListItemStatus(organizationId, listKey, itemId, from, to)
  if (!result.ok && result.reason !== 'stale') return { success: false, message: messages[result.reason] }
  revalidatePath(listPath(organizationId, listKey))
  // J-55: the database moves a hired candidate to Onboarding in the same step.
  const handOff = result.ok && listKey === 'recruitment' && to === 'Hired'
  if (handOff) revalidatePath(listPath(organizationId, 'onboarding'))
  if (!result.ok) return { success: false, message: messages.stale }
  return { success: true, message: move.label + ': status is now ' + to + '.' + (handOff ? ' They were added to Onboarding.' : '') }
}
