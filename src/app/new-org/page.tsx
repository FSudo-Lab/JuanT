import type { Metadata } from 'next'
import { NewOrganization } from '@/features/organization-onboarding/components/new-organization'

export const metadata: Metadata = {
  title: 'New account',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function NewOrganizationPage() {
  return <NewOrganization />
}
