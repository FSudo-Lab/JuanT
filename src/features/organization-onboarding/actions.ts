'use server'

import { getClientIp, normalizeEmailKey } from '@/lib/security/client-ip'
import { enforcePublicFormRateLimit } from '@/lib/security/rate-limit'
import { verifyFormTurnstile } from '@/lib/security/turnstile'
import { provisionHrAdmin, readHrAdminInvitation } from '@/lib/supabase/hr-admin-invitations'
import {
  invitationErrors, logoTypes, maxLogoBytes, type InvitationStatus, type RegistrationResult,
} from './lib/registration'

function validToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)
}

export async function checkHrAdminInvitation(token: string): Promise<InvitationStatus> {
  if (!validToken(token)) return { status: 'invalid' }
  try {
    return await readHrAdminInvitation(token)
  } catch {
    return { status: 'unavailable' }
  }
}

function textField(form: FormData, key: string) {
  const value = form.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export async function registerHrAdmin(_previous: RegistrationResult | null, form: FormData): Promise<RegistrationResult> {
  const ip = await getClientIp()
  const verification = await verifyFormTurnstile(form, ip)
  if (!verification.ok) return { success: false, message: verification.message }

  const token = form.get('token')
  if (!validToken(token)) {
    const ipLimit = await enforcePublicFormRateLimit('new_org_signup', { ip })
    if (!ipLimit.allowed) return { success: false, message: ipLimit.message }
    return { success: false, message: invitationErrors.invalid }
  }

  const invitation = await checkHrAdminInvitation(token)
  const email = invitation.status === 'ready' ? normalizeEmailKey(invitation.email) : null
  const rateLimit = await enforcePublicFormRateLimit('new_org_signup', { ip, email })
  if (!rateLimit.allowed) return { success: false, message: rateLimit.message }
  if (invitation.status !== 'ready') return { success: false, message: invitationErrors[invitation.status] }

  const name = textField(form, 'companyName')
  const address = textField(form, 'address')
  const hotline = textField(form, 'hotline')
  const password = form.get('password')
  const logo = form.get('logo')

  if (!name || name.length > 150) return { success: false, message: 'Enter a company name up to 150 characters.' }
  if (!address || address.length > 300) return { success: false, message: 'Enter a company address up to 300 characters.' }
  if (!/^\+?[0-9(). -]{7,30}$/.test(hotline) || !/^\d{7,15}$/.test(hotline.replace(/\D/g, ''))) {
    return { success: false, message: 'Enter an HR hotline number with 7 to 15 digits.' }
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 || !password.trim()) {
    return { success: false, message: 'Use at least 8 characters and no more than 72 bytes for your password.' }
  }
  if (password !== form.get('confirmPassword')) return { success: false, message: 'The passwords do not match.' }
  if (!(logo instanceof File) || !logo.size || logo.size > maxLogoBytes || !logoTypes.some((type) => type === logo.type)) {
    return { success: false, message: 'Upload a PNG or JPEG logo up to 512 KB.' }
  }
  const bytes = Buffer.from(await logo.arrayBuffer())
  const isPng = logo.type === 'image/png' && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    && bytes.subarray(12, 16).toString('ascii') === 'IHDR'
    && bytes.subarray(-8).toString('hex') === '49454e44ae426082'
  const isJpeg = logo.type === 'image/jpeg' && bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
    && bytes.subarray(-2).toString('hex') === 'ffd9'
  if (!isPng && !isJpeg) return { success: false, message: 'Upload a valid PNG or JPEG image.' }

  try {
    const result = await provisionHrAdmin(token, invitation.email, { name, hotline, address, logoType: logo.type, logo: bytes, password })
    if (result === 'created') return { success: true }
    if (result === 'weak_password') return { success: false, message: 'Choose a stronger password and try again.' }
    const current = await checkHrAdminInvitation(token)
    if (current.status !== 'ready') return { success: false, message: invitationErrors[current.status] }
    if (result === 'account_exists') return { success: false, message: 'An account already exists for this email. Contact your System Admin.' }
  } catch {
    return { success: false, message: invitationErrors.unavailable }
  }

  return { success: false, message: 'Your account could not be created. Try again.' }
}
