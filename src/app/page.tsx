import Image from 'next/image'
import { LegalLinks } from '@/features/legal/legal-links'
import { ArrowUpRight, Check, ShieldCheck, Sparkles } from 'lucide-react'
import { LandingNav } from '@/features/marketing/components/landing-nav'
import { LandingPlatform, LandingWalkthrough } from '@/features/marketing/components/landing-product-overview'

const proofPoints = ['Built for Philippine teams', 'Role-based workspaces', 'Employee record workflows']

export default function Page() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f6f6f3] text-[#111111]">
      <LandingNav />

      <section id="top" className="mx-auto grid max-w-[1320px] overflow-hidden rounded-2xl border-x border-[#111111]/10 lg:grid-cols-[1.04fr_.96fr]">
        <div className="flex min-h-[580px] flex-col justify-between border-b border-[#111111]/10 px-5 pb-10 pt-20 sm:px-8 lg:border-b-0 lg:border-r lg:px-10 lg:pb-14 lg:pt-28">
          <div>
            <div className="mb-8 inline-flex items-center gap-2 border border-[#3159ff]/30 bg-[#3159ff]/5 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#3159ff]"><span className="size-1.5 rounded-full bg-[#3159ff]" /> The human operating system</div>
            <h1 className="max-w-[720px] text-[clamp(3.8rem,8vw,7.8rem)] font-semibold leading-[0.88] tracking-[-0.09em]">People work<br /><span className="text-[#3159ff]">better</span> here.</h1>
            <p className="mt-9 max-w-[500px] text-lg leading-relaxed text-[#111111]/65 sm:text-xl">JuanT is an HR workspace for Philippine teams. Preview how employee records, everyday work, and payslip records can fit in one place.</p>
          </div>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#111111]/50">
            {proofPoints.map((point) => <span key={point} className="flex items-center gap-2"><Check className="text-[#3159ff]" aria-hidden="true" /> {point}</span>)}
          </div>
        </div>
        <div className="relative min-h-[520px] overflow-hidden bg-[#dce5ff] lg:min-h-0">
          <Image src="/juant-team-hero.png" alt="A diverse team collaborating in a bright office" fill priority className="object-cover" sizes="(max-width: 1024px) 100vw, 50vw" />
          <div className="absolute bottom-5 left-5 max-w-[250px] rounded-xl bg-[#f6f6f3] p-4 sm:bottom-8 sm:left-8"><p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#3159ff]">Designed for momentum</p><p className="mt-2 text-sm font-medium leading-snug">The less time you spend managing work, the more time your people have to do it.</p></div>
        </div>
      </section>

      <LandingPlatform />

      <section id="why-juant" tabIndex={-1} className="mx-auto grid max-w-[1320px] overflow-hidden rounded-2xl border-x border-t border-[#111111]/10 bg-[#111111] text-[#f6f6f3] lg:grid-cols-[.9fr_1.1fr]">
        <div className="border-b border-[#f6f6f3]/20 px-5 py-20 sm:px-8 lg:border-b-0 lg:border-r lg:px-10 lg:py-24"><p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#d8f06a]">02 / Why JuanT</p><h2 className="mt-20 max-w-lg text-5xl font-semibold leading-[0.92] tracking-[-0.08em] sm:text-7xl">Make work feel <span className="text-[#d8f06a]">lighter.</span></h2></div>
        <div className="grid sm:grid-cols-2"><div className="border-b border-[#f6f6f3]/20 p-8 sm:border-r lg:p-10"><ShieldCheck className="mb-20 text-[#d8f06a]" aria-hidden="true" /><h3 className="text-xl font-semibold tracking-[-0.04em]">Trust, by design.</h3><p className="mt-3 text-sm leading-relaxed text-[#f6f6f3]/60">JuanT gives Employee and HR users separate workspaces based on their assigned role.</p></div><div className="border-b border-[#f6f6f3]/20 p-8 lg:p-10"><Sparkles className="mb-20 text-[#ffb497]" aria-hidden="true" /><h3 className="text-xl font-semibold tracking-[-0.04em]">Clarity at every step.</h3><p className="mt-3 text-sm leading-relaxed text-[#f6f6f3]/60">Less chasing. Fewer spreadsheets. One beautifully organized place for the work behind your people.</p></div><div className="col-span-full flex flex-wrap items-center justify-between gap-6 p-8 lg:p-10"><p className="max-w-md text-lg leading-snug text-[#f6f6f3]/70">A modern HR foundation for ambitious Philippine teams.</p><a href="#walkthrough" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#f6f6f3] px-5 py-3 text-sm font-semibold text-[#111111] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d8f06a]">Read the product walkthrough <ArrowUpRight aria-hidden="true" /></a></div></div>
      </section>

      <LandingWalkthrough />

      <section id="contact" tabIndex={-1} className="mx-auto max-w-[1320px] border-x border-t border-[#111111]/10 px-5 py-20 sm:px-8 lg:px-10 lg:py-28"><div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end"><div><p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#3159ff]">03 / Start here</p><h2 className="mt-7 max-w-3xl text-5xl font-semibold leading-[0.92] tracking-[-0.08em] sm:text-7xl">Your people are<br /><span className="text-[#3159ff]">worth the upgrade.</span></h2></div><a href="mailto:hello@juant.ph" className="inline-flex w-fit items-center gap-3 border-b-2 border-[#111111] pb-2 text-sm font-semibold">hello@juant.ph <ArrowUpRight aria-hidden="true" /></a></div></section>
      <footer className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 border-x border-t border-[#111111]/10 px-5 py-6 font-mono text-[10px] font-bold uppercase tracking-[0.13em] text-[#111111]/50 sm:px-8 lg:px-10"><span>© 2026 JuanT / FSudoLab</span><LegalLinks /><span>People first. Always.</span></footer>
    </main>
  )
}
