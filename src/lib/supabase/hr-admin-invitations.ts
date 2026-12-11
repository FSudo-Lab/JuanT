import 'server-only'

import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { InvitationStatus } from '@/features/organization-onboarding/lib/registration'

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key?.startsWith('sb_secret_')) throw new Error('Supabase admin access is not configured.')

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export async function issueHrAdminInvitation(email: string, senderId: string) {
  const token = randomBytes(32).toString('base64url')
  const { data, error } = await createAdminClient().rpc('issue_hr_admin_invitation', {
    p_email: email,
    p_sender: senderId,
    p_token_hash: hashToken(token),
  })
  if (error || (data !== 'issued' && data !== 'account_exists')) {
    throw new Error('Could not issue HR invitation.')
  }
  return data === 'issued' ? token : null
}

export async function readHrAdminInvitation(token: string): Promise<InvitationStatus> {
  const { data, error } = await createAdminClient().rpc('read_hr_admin_invitation', {
    p_token_hash: hashToken(token),
  }).single()
  if (error || !data) return { status: 'unavailable' }

  const { status, email } = data as { status: unknown; email: unknown }
  if (status === 'ready' && typeof email === 'string') return { status, email }
  if (status === 'invalid' || status === 'expired' || status === 'used') return { status }
  return { status: 'unavailable' }
}

type RegistrationDetails = {
  name: string
  hotline: string
  address: string
  logoType: string
  logo: Buffer
  password: string
}

export async function provisionHrAdmin(token: string, email: string, details: RegistrationDetails) {
  const admin = createAdminClient()
  const userId = randomUUID()
  const digest = hashToken(token)
  const { error: stageError } = await admin.rpc('stage_hr_admin_registration', {
    p_user_id: userId,
    p_token_hash: digest,
    p_company_name: details.name,
    p_hotline: details.hotline,
    p_address: details.address,
    p_logo_type: details.logoType,
    p_logo_base64: details.logo.toString('base64'),
  })
  if (stageError) {
    console.error('J-24 could not stage the registration.', { code: stageError.code })
    return 'failed'
  }

  const { error } = await admin.auth.admin.createUser({
    id: userId,
    email,
    password: details.password,
    email_confirm: true,
    user_metadata: { juant_hr_onboarding: true },
  })

  // The provider can lose its response after committing. Check which submission redeemed the link.
  const { data: redemption, error: redemptionError } = await admin
    .from('hr_admin_invitations')
    .select('redeemed_by')
    .eq('token_hash', digest)
    .maybeSingle()
  if (redemptionError) {
    console.error('J-24 could not verify invitation redemption.', { code: redemptionError.code, authCode: error?.code })
    return 'failed'
  }
  if (redemption?.redeemed_by === userId) return 'created'

  // The trigger requires a staged record for onboarding accounts, including late Auth retries.
  await admin.from('hr_admin_registration_attempts').delete().eq('user_id', userId)
  if (error?.code === 'weak_password') return 'weak_password'
  if (error?.code === 'email_exists' || error?.code === 'user_already_exists') return 'account_exists'
  console.error('J-24 registration ended without redeeming the invitation.', { authCode: error?.code, authStatus: error?.status })
  return 'failed'
}
