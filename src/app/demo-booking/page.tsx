import type { Metadata } from 'next'
import { LegalLinks } from '@/features/legal/legal-links'
import { connection } from 'next/server'
import { DemoBookingForm } from '@/features/demo-booking/components/demo-booking-form'
import { bookingDateBounds } from '@/features/demo-booking/lib/booking'
import { LandingNav } from '@/features/marketing/components/landing-nav'

export const metadata: Metadata = {
  title: 'Book a demo',
  description: 'Request a guided JuanT demo and choose a preferred time for your team.',
}

export default async function DemoBookingPage() {
  await connection()
  const { min, max } = bookingDateBounds()

  return (
    <main className="min-h-dvh bg-[#f6f6f3] text-[#111111]">
      <LandingNav onBookingPage />
      <section className="mx-auto grid min-w-0 max-w-[1320px] items-start gap-6 border-x border-t border-[#111111]/10 px-4 py-8 sm:gap-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)] lg:gap-10 lg:px-10 lg:py-16">
        <div className="min-w-0 space-y-4 lg:space-y-5">
          <h1 className="max-w-lg text-balance text-4xl font-semibold leading-[0.97] tracking-[-0.07em] sm:text-6xl xl:text-7xl">Book a JuanT demo</h1>
          <p className="max-w-sm text-base leading-relaxed text-[#111111]/70">
            Tell us about your team and choose a preferred 90-minute slot. JuanT reviews each request before confirming the schedule by email.
          </p>
          <p className="max-w-sm text-sm leading-relaxed">Demo slots are offered Monday to Friday in Philippine time (UTC+8).</p>
        </div>
        <DemoBookingForm minDate={min} maxDate={max} />
      </section>
      <footer className="mx-auto max-w-[1320px] border-t border-[#111111]/10 px-5 py-4 sm:px-8 lg:px-10"><LegalLinks /></footer>
    </main>
  )
}
