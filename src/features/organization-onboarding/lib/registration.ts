export const maxLogoBytes = 512 * 1024
export const registrationPath = '/new-org'
export const logoTypes = ['image/png', 'image/jpeg'] as const

export const invitationErrors = {
  invalid: 'This invitation link is missing or invalid. Open the link in your invitation email.',
  expired: 'This invitation has expired. Ask your System Admin for a new link.',
  used: 'This invitation has already been used. Sign in to access your workspace.',
  unavailable: 'Registration is temporarily unavailable. Try opening this link again.',
} as const

export type InvitationError = keyof typeof invitationErrors

export type InvitationStatus =
  | { status: 'ready'; email: string }
  | { status: InvitationError }

export type RegistrationResult = { success: true } | { success: false; message: string }
