import Link from 'next/link'
import { LegalLinks } from '@/features/legal/legal-links'
import { ArrowLeft } from 'lucide-react'
import { AccountSignIn } from '@/features/auth/components/account-sign-in'

export default async function SignInPage({ searchParams }: PageProps<'/signin'>) {
  const { passwordReset } = await searchParams
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f6f3] px-5 py-8 text-[#111111] sm:px-10 sm:py-10">
      <section className="mx-auto w-full max-w-lg rounded-2xl border border-[#111111]/10 bg-white p-6 shadow-sm sm:p-8">
        <header>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#3159ff]">JuanT workspace</p>
          <h1 className="mt-5 text-5xl font-semibold leading-[0.9] tracking-[-0.08em]">Welcome<br />back.</h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#111111]/70">Use your work email and password to sign in.</p>
        </header>
        {passwordReset === '1' && (
          <p className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-800" role="status">
            Your password was reset. Sign in with your new password.
          </p>
        )}
        <AccountSignIn />
        <Link href="/forgot-password" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#3159ff] hover:underline">
          Forgot password?
        </Link>
        <Link href="/" className="mx-auto mt-4 flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-[#3159ff] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to home
        </Link>
        <div className="mt-4 border-t border-[#111111]/10 pt-2"><LegalLinks /></div>
      </section>
    </main>
  )
}
