import type { Metadata } from 'next'
import { EmployeeSignup } from '@/features/employee-onboarding/signup'

export const metadata: Metadata = {
  title: 'Employee account activation',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function EmployeeSignupPage() {
  return <EmployeeSignup />
}
