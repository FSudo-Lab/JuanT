'use server'

import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { describeEmailFailure, isEmailConfigured, sendEmail } from '@/lib/email/send'
import { employeeInvitationEmail } from '@/lib/email/templates'
import { getClientIp, normalizeEmailKey } from '@/lib/security/client-ip'
import { enforcePublicFormRateLimit } from '@/lib/security/rate-limit'
import { verifyFormTurnstile } from '@/lib/security/turnstile'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { readCompleteOnboarding, type CompleteOnboardingErrors } from '@/features/hr/lists/onboarding-contract'

type Invitation =
  | { status: 'ready'; email: string; employee_name: string; company: string; existing_account: boolean }
  | { status: 'invalid' | 'expired' | 'used' | 'unavailable' }

type Message = { success: boolean; message: string }

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export async function issueEmployeeInvitation(
  organizationId: string, employeeId: string | null, _previous: Message | null, form: FormData,
): Promise<Message> {
  const appUrl = process.env.JUANT_APP_URL
  if (!isEmailConfigured() || !appUrl || !URL.canParse('/employee-signup', appUrl)) {
    return { success: false, message: 'Invitation email is unavailable. Ask your administrator to check the mail setup.' }
  }
  const link = new URL('/employee-signup', appUrl)
  if (link.protocol !== 'https:' && !(link.protocol === 'http:' && link.hostname === 'localhost')) {
    return { success: false, message: 'Invitation email requires a valid application URL.' }
  }
  try {
    createAdminClient()
  } catch {
    return { success: false, message: 'Employee activation is unavailable. Ask your administrator to check the Supabase setup.' }
  }

  const value = (name: string) => String(form.get(name) ?? '').trim()
  const token = randomBytes(32).toString('base64url')
  // J-55: an invitation can be sent to a personal email while the account uses the company email.
  let sendTo: string
  let loginEmail: string
  try {
    const client = await createClient()
    const resent = employeeId
      ? await client.rpc('resend_employee_invitation', { p_organization_id: organizationId, p_employee_id: employeeId, p_hash: hash(token) }).maybeSingle<{ send_to: string; login_email: string }>()
      : null
    if (resent && !resent.error && resent.data) {
      sendTo = resent.data.send_to
      loginEmail = resent.data.login_email
    } else {
      // New invitations from Employee Management, and resends before the J-55 setup is applied.
      if (resent?.error && resent.error.code !== 'PGRST202' && resent.error.code !== '42883') {
        return { success: false, message: 'The invitation could not be created. Check the employee details and your workspace access.' }
      }
      const { data, error } = await client.rpc('issue_employee_invitation', {
        p_org: organizationId,
        p_employee: employeeId,
        p_number: employeeId ? null : value('employeeNumber'),
        p_name: employeeId ? null : value('name'),
        p_email: employeeId ? null : value('email'),
        p_hash: hash(token),
      })
      if (error || typeof data !== 'string') {
        const message = error?.code === '23505'
          ? 'An employee with these details already exists. Use the roster to resend the pending invitation.'
          : 'The invitation could not be created. Check the employee details and your workspace access.'
        return { success: false, message }
      }
      sendTo = data
      loginEmail = data
    }
  } catch {
    return { success: false, message: 'The employee invitation service is unavailable.' }
  }

  revalidatePath('/account/workspaces/' + organizationId + '/hr/employee-management')
  link.hash = new URLSearchParams({ token }).toString()
  const delivery = await sendEmail({ to: sendTo, ...employeeInvitationEmail({ email: loginEmail, link: link.href }) })
  if (delivery.status === 'sent') return { success: true, message: 'Invitation sent to ' + sendTo + '.' }
  return {
    success: false,
    message: 'The invitation was saved, but the email was not sent. ' + describeEmailFailure(delivery.status) +
      ' Use Resend invitation in the roster to try again.',
  }
}

export async function checkEmployeeInvitation(token: string): Promise<Invitation> {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return { status: 'invalid' }
  try {
    const { data, error } = await createAdminClient().rpc('read_employee_invitation', { p_hash: hash(token) }).maybeSingle()
    if (error) return { status: 'unavailable' }
    return (data as Invitation | null) ?? { status: 'invalid' }
  } catch {
    return { status: 'unavailable' }
  }
}

export async function activateEmployee(_previous: Message | null, form: FormData): Promise<Message> {
  const ip = await getClientIp()
  const verification = await verifyFormTurnstile(form, ip)
  if (!verification.ok) return { success: false, message: verification.message }

  const token = String(form.get('token') ?? '')
  const invitation = await checkEmployeeInvitation(token)
  const email = invitation.status === 'ready' ? normalizeEmailKey(invitation.email) : null
  const rateLimit = await enforcePublicFormRateLimit('employee_signup', { ip, email })
  if (!rateLimit.allowed) return { success: false, message: rateLimit.message }
  if (invitation.status !== 'ready') {
    return { success: false, message: 'This invitation can no longer be redeemed. Contact HR for help.' }
  }

  const password = form.get('password')
  if (typeof password !== 'string' || !password.trim()) {
    return { success: false, message: 'Enter your password.' }
  }

  const digest = hash(token)
  try {
    const admin = createAdminClient()
    if (invitation.existing_account) {
      const client = await createClient(true)
      const { data, error } = await client.auth.signInWithPassword({ email: invitation.email, password })
      if (error || !data.user || !data.session) return { success: false, message: 'Sign-in failed. Check your password.' }
      const result = await admin.rpc('redeem_employee_invitation', { p_hash: digest, p_user: data.user.id })
      const { data: redeemed } = await admin.from('employee_invitations').select('redeemed_by').eq('token_hash', digest).maybeSingle()
      if (!result.error || redeemed?.redeemed_by === data.user.id) {
        return { success: true, message: 'Your employee access is active.' }
      }
      return { success: false, message: 'This employee record could not be linked to your account. Contact HR for help.' }
    }

    if (password.length < 8 || Buffer.byteLength(password) > 72 || password !== form.get('confirmPassword')) {
      return { success: false, message: 'Enter matching passwords of at least 8 characters and no more than 72 bytes.' }
    }

    const userId = randomUUID()
    const { error: stageError } = await admin.rpc('stage_employee_registration', { p_hash: digest, p_user: userId })
    if (!stageError) {
      const { error } = await admin.auth.admin.createUser({
        id: userId, email: invitation.email, password, email_confirm: true,
        user_metadata: { juant_employee_onboarding: true },
      })
      const { data, error: checkError } = await admin.from('employee_invitations').select('redeemed_by').eq('token_hash', digest).maybeSingle()
      if (data?.redeemed_by === userId) return { success: true, message: 'Your employee account is active.' }
      if (!checkError) await admin.from('employee_registration_attempts').delete().eq('user_id', userId)
      if (error?.code === 'weak_password') return { success: false, message: 'Choose a stronger password and try again.' }
    }
    const current = await checkEmployeeInvitation(token)
    if (current.status === 'ready' && current.existing_account) {
      return { success: false, message: 'An account already exists. Reopen your invitation to sign in and link it.' }
    }
  } catch {
    return { success: false, message: 'Account activation is temporarily unavailable. Try again.' }
  }
  return { success: false, message: 'Account activation could not be completed. Reopen the link or contact HR.' }
}

export type CompleteOnboardingResult = { success: boolean; message: string; errors?: CompleteOnboardingErrors; completed?: boolean }

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * J-55: complete onboarding for an In progress new hire. Creates the employee record (role as position,
 * department, schedule, company and personal email) and the J-23 invitation in one database step, then
 * emails the invitation to the personal email. The account it creates uses the company email.
 */
export async function completeOnboardingHire(organizationId: string, itemId: string, form: FormData): Promise<CompleteOnboardingResult> {
  if (!uuid.test(organizationId) || !uuid.test(itemId)) return { success: false, message: 'This new hire is not available.' }
  const parsed = readCompleteOnboarding((name) => form.get(name), (name) => form.getAll(name))
  if ('errors' in parsed) return { success: false, message: 'Check the highlighted fields.', errors: parsed.errors }

  const appUrl = process.env.JUANT_APP_URL
  if (!isEmailConfigured() || !appUrl || !URL.canParse('/employee-signup', appUrl)) {
    return { success: false, message: 'Invitation email is unavailable. Ask your administrator to check the mail setup before completing onboarding.' }
  }
  const link = new URL('/employee-signup', appUrl)
  if (link.protocol !== 'https:' && !(link.protocol === 'http:' && link.hostname === 'localhost')) {
    return { success: false, message: 'Invitation email requires a valid application URL.' }
  }

  const token = randomBytes(32).toString('base64url')
  let sendTo: string
  let loginEmail: string
  try {
    const client = await createClient(true)
    const { data, error } = await client.rpc('complete_onboarding_hire', {
      p_organization_id: organizationId,
      p_item_id: itemId,
      p_employee_number: parsed.input.employeeNumber,
      p_company_email: parsed.input.companyEmail,
      p_weekdays: parsed.input.weekdays,
      p_start: parsed.input.start,
      p_end: parsed.input.end,
      p_hash: hash(token),
    }).maybeSingle<{ employee_id: string; send_to: string; login_email: string }>()
    if (error || !data) {
      const field = error?.hint === 'employee_number' ? 'employeeNumber' : error?.hint === 'company_email' ? 'companyEmail' : error?.hint === 'schedule' ? 'schedule' : null
      if (error?.code === '23505' || (error?.code === '22023' && field)) {
        return { success: false, message: error.message, errors: field ? { [field]: error.message } : undefined }
      }
      if (error?.code === '42501') return { success: false, message: 'An active HR role in this workspace is required.' }
      if (error?.code === '40001' || error?.code === 'P0002') {
        revalidatePath('/account/workspaces/' + organizationId + '/hr/onboarding')
        return { success: false, message: 'This new hire was changed by someone else. The list has been refreshed.' }
      }
      if (error?.code === '22023') return { success: false, message: error.message }
      return { success: false, message: 'Onboarding could not be completed. Check your connection and try again.' }
    }
    sendTo = data.send_to
    loginEmail = data.login_email
  } catch {
    return { success: false, message: 'Onboarding could not be completed. Check your connection and try again.' }
  }

  const root = '/account/workspaces/' + organizationId
  revalidatePath(root + '/hr/onboarding')
  revalidatePath(root + '/hr/employee-management')
  link.hash = new URLSearchParams({ token }).toString()
  const delivery = await sendEmail({ to: sendTo, ...employeeInvitationEmail({ email: loginEmail, link: link.href }) })
  if (delivery.status === 'sent') {
    return { success: true, completed: true, message: 'Onboarding completed. The account invitation was sent to ' + sendTo + '; they will sign in with ' + loginEmail + '.' }
  }
  return {
    success: false,
    completed: true,
    message: 'Onboarding completed and the employee record was created, but the invitation email was not sent. ' +
      describeEmailFailure(delivery.status) + ' Use Resend invitation in Employee Management to try again.',
  }
}
