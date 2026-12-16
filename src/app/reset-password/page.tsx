import type { Metadata } from 'next'
import { RecoveryForm } from '@/features/auth/components/recovery-form'
import { RecoveryPage } from '@/features/auth/components/recovery-page'

export const metadata: Metadata = { title: 'Reset password', referrer: 'no-referrer' }

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { code } = await searchParams
  return (
    <RecoveryPage title="Reset password">
      <RecoveryForm reset code={typeof code === 'string' ? code : undefined} />
    </RecoveryPage>
  )
}
