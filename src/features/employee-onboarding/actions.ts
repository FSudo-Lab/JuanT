'use server'

import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { createTransport } from 'nodemailer'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

type Invitation =
  | { status: 'ready'; email: string; employee_name: string; company: string; existing_account: boolean }
  | { status: 'invalid' | 'expired' | 'used' | 'unavailable' }

type Message = { success: boolean; message: string }

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export async function issueEmployeeInvitation(
  organizationId: string, employeeId: string | null, _previous: Message | null, form: FormData,
): Promise<Message> {
  const appUrl = process.env.JUANT_APP_URL
  const sender = process.env.GMAIL_SMTP_USER?.trim()
  const password = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s/g, '')
  if (!sender || password?.length !== 16 || !appUrl || !URL.canParse('/employee-signup', appUrl)) {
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
  let email: string
  try {
    const client = await createClient()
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
    email = data
  } catch {
    return { success: false, message: 'The employee invitation service is unavailable.' }
  }

  revalidatePath('/account/workspaces/' + organizationId + '/hr/employee-management')
  link.hash = new URLSearchParams({ token }).toString()
  try {
    await createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: sender, pass: password },
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
    }).sendMail({
      from: { name: 'JuanT', address: sender },
      to: email,
      subject: 'Activate your JuanT employee account',
      text: 'Open this link to activate your JuanT employee account:\n\n' + link.href +
        '\n\nThis invitation expires in 48 hours. Contact HR if you need another invitation.',
    })
    return { success: true, message: 'Invitation sent to ' + email + '.' }
  } catch {
    return { success: false, message: 'The invitation was saved, but email delivery could not be confirmed. Use Resend invitation in the roster.' }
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
  const token = String(form.get('token') ?? '')
  const invitation = await checkEmployeeInvitation(token)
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
