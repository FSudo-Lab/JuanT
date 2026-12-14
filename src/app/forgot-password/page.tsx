import type { Metadata } from 'next'
import { RecoveryForm } from '@/features/auth/components/recovery-form'
import { RecoveryPage } from '@/features/auth/components/recovery-page'

export const metadata: Metadata = { title: 'Forgot password' }

export default async function ForgotPasswordPage({ searchParams }: PageProps<'/forgot-password'>) {
  const { requested } = await searchParams

  return (
    <RecoveryPage title="Forgot password?">
      {requested === '1' ? (
        <p className="mt-5 text-sm text-[#111111]/70" role="status">
          If an account exists for that email address, you’ll receive a password reset link.
        </p>
      ) : (
        <>
          <p className="mt-5 text-sm text-[#111111]/70">Enter your work email to request a password reset link.</p>
          <RecoveryForm />
        </>
      )}
    </RecoveryPage>
  )
}
