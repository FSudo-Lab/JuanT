import { PageIntro } from '@/components/dashboard/primitives'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Attendance' }
import { AttendanceRecords } from '@/features/employee/components/attendance-records'
import { TimeClock } from '@/features/employee/components/time-clock'
import { attendanceMonths, manualRequests } from '@/lib/demo/attendance-records'
import { requireAnyRole } from '@/lib/config/roles'

export default async function TimeInPage({ params }: { params: Promise<{ role: string }> }) {
  await requireAnyRole(params)

  return (
    <>
      <PageIntro
        eyebrow="Workspace / Time In"
        title="Time in"
        description="Clock in and out with your location, then review your daily time records month by month."
      />
      <TimeClock />
      <AttendanceRecords months={attendanceMonths} manual={manualRequests} />
    </>
  )
}
