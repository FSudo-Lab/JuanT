import type { Metadata } from 'next'
import { PageIntro } from '@/components/dashboard/primitives'
import { DemoEmployeeSchedule } from '@/features/employee/components/demo-employee-schedule'
import { requireEmployee } from '@/lib/config/roles'

export const metadata: Metadata = { title: 'Schedule' }

export default async function SchedulePage({ params }: { params: Promise<{ role: string }> }) {
  await requireEmployee(params)

  return (
    <>
      <PageIntro eyebrow="Workspace / My Schedule" title="My schedule" description="Your assigned shifts, work arrangement, and upcoming holidays." />
      <DemoEmployeeSchedule />
    </>
  )
}
