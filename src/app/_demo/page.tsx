'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { SignInForm } from '@/features/auth/components/sign-in-form'

type Role = 'employee' | 'hr' | 'system-admin'

const demoAccounts = {
  employee: { email: 'employee@juant.demo', password: 'employee123' },
  hr: { email: 'hr@juant.demo', password: 'hr123456' },
  'system-admin': { email: 'admin@juant.demo', password: 'admin12345' },
}

export default function DemoPage() {
  const router = useRouter()
  const [role, setRole] = useState<Role>('employee')
  const [error, setError] = useState('')

  function chooseRole(nextRole: Role) {
    setRole(nextRole)
    setError('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const account = demoAccounts[role]
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email')).trim().toLowerCase()
    if (email === account.email && fields.get('password') === account.password) {
      setError('')
      router.push(`/demo/dashboard/${role}`)
    } else {
      setError(`Use the ${role} demo credentials shown below.`)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f6f3] px-5 py-8 text-[#111111] sm:px-10 sm:py-10">
      <section className="mx-auto w-full max-w-lg">
        <div className="mt-5">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#3159ff]">JuanT demo</p>
          <Link href="/" className="group mt-5 block w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3159ff] focus-visible:ring-offset-4 focus-visible:ring-offset-[#f6f6f3]">
            <h1 className="text-5xl font-semibold leading-[0.9] tracking-[-0.08em] transition-colors group-hover:text-[#3159ff]">Explore the demo.</h1>
          </Link>
        </div>
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#111111]/60">Choose a demo role to explore the JuanT experience.</p>

        <div className="mt-8 grid grid-cols-2 overflow-hidden rounded-xl border border-[#111111]/20 sm:grid-cols-3" role="tablist" aria-label="Demo account type">
          {(['employee', 'hr', 'system-admin'] as Role[]).map((option) => (
            <button key={option} type="button" role="tab" aria-selected={role === option} onClick={() => chooseRole(option)} className={`border-r border-[#111111]/20 px-4 py-3 text-left text-sm font-semibold capitalize last:border-r-0 ${role === option ? 'bg-[#3159ff] text-white' : 'text-[#111111]/60 hover:bg-surface-hover'}`}>
              {option === 'hr' ? 'HR manager' : option === 'system-admin' ? 'System admin' : 'Employee'}
            </button>
          ))}
        </div>

        <SignInForm key={role} defaults={demoAccounts[role]} label="Enter demo" onSubmit={handleSubmit} />

        {error && <p className="mt-5 rounded-lg border border-red-600/30 bg-red-600/5 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        <p className="mt-8 border-t border-[#111111]/10 pt-5 text-xs leading-relaxed text-[#111111]/50">Demo credentials are prefilled. Employee: employee@juant.demo / employee123. HR: hr@juant.demo / hr123456. System admin: admin@juant.demo / admin12345.</p>
      </section>
    </main>
  )
}
