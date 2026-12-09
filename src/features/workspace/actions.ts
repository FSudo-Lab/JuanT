'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export type ClockInState = { message: string; success?: boolean }

export async function clockIn(organizationId: string, _previous: ClockInState): Promise<ClockInState> {
  let alreadyClockedIn: boolean

  try {
    const supabase = await createClient(true)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { message: 'Sign in again to time in.' }

    // The RPC binds the record to auth.uid() and validates the workspace membership.
    const { data, error } = await supabase.rpc('qa_clock_in', {
      p_organization_id: organizationId,
    }).single<{ attendance_id: string; already_clocked_in: boolean }>()

    if (error?.code === 'PGRST202' || error?.code === '42883' || error?.code === '42P01') {
      return { message: 'Time In setup is missing for this workspace.' }
    }
    if (error?.code === '42501') return { message: 'An active Employee or HR membership is required to time in.' }
    if (error || !data?.attendance_id || typeof data.already_clocked_in !== 'boolean') {
      return { message: 'Could not confirm Time In. Please try again.' }
    }

    alreadyClockedIn = data.already_clocked_in
  } catch {
    return { message: 'Time In is unavailable. Please try again.' }
  }

  revalidatePath(`/account/workspaces/${organizationId}/employee/attendance`)
  revalidatePath(`/account/workspaces/${organizationId}/hr/attendance`)
  return { success: true, message: alreadyClockedIn ? 'You are already timed in.' : 'Time In recorded.' }
}
