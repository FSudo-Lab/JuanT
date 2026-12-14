import Link from 'next/link'
import type { ReactNode } from 'react'

export function RecoveryPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f6f3] px-5 py-8 text-[#111111] sm:px-10 sm:py-10">
      <section className="w-full max-w-lg rounded-2xl border border-[#111111]/10 bg-white p-6 shadow-sm sm:p-8">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#3159ff]">JuanT workspace</p>
        <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-[-0.06em] sm:text-5xl">{title}</h1>
        {children}
        <Link href="/signin" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#3159ff] hover:underline">
          Back to sign in
        </Link>
      </section>
    </main>
  )
}
