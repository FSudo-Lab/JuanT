export const legalTitles = {
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
} as const

export type LegalType = keyof typeof legalTitles

export type LegalDocument = {
  document_type: LegalType
  content: string
  updated_at: string
}

export function formatLegalDate(date: string) {
  return new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Manila',
  }).format(new Date(date))
}
