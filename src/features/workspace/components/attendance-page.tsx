import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { getAttendance } from '@/lib/supabase/attendance'
import { TimeInButton } from './time-in-button'

const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
})

export async function AttendancePage({ organizationId, userId }: { organizationId: string; userId: string }) {
  const attendance = await getAttendance(organizationId, userId)

  return (
    <>
      <PageIntro eyebrow="Workspace / Time In" title="Time In" description="Record the start of your work." />
      {attendance.status === 'ready' ? (
        <>
          <Panel title="Time clock">
            <div className="flex flex-wrap items-start justify-between gap-4 p-4 @3xl:p-6">
              <p className="text-sm text-[#111111]/70">
                {attendance.openClockIn ? (
                  <>Timed in at <time dateTime={attendance.openClockIn}>{dateTime.format(new Date(attendance.openClockIn))}</time></>
                ) : 'Record your current time in this workspace.'}
              </p>
              <TimeInButton organizationId={organizationId} timedIn={attendance.openClockIn !== null} />
            </div>
          </Panel>

          <Panel title="Daily time records" description="Latest 10 entries · Philippine time">
            {attendance.records.length === 0 ? (
              <p className="p-4 text-sm text-[#111111]/60 @3xl:p-6">No time records yet.</p>
            ) : (
              <ul aria-label="Daily time records" className="divide-y divide-[#111111]/15">
                {attendance.records.map(record => (
                  <li key={record.id} className="px-4 py-3 @3xl:px-6">
                    <dl className="grid min-w-0 gap-2 text-sm @sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold">Time in</dt>
                        <dd><time dateTime={record.clock_in_at}>{dateTime.format(new Date(record.clock_in_at))}</time></dd>
                      </div>
                      <div>
                        <dt className="font-semibold">Time out</dt>
                        <dd>
                          {record.clock_out_at ? (
                            <time dateTime={record.clock_out_at}>{dateTime.format(new Date(record.clock_out_at))}</time>
                          ) : 'Open'}
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      ) : (
        <Panel title="Time clock">
          <p role="status" className="p-4 text-sm @3xl:p-6">
            {attendance.status === 'not-configured'
              ? 'Time In setup is missing for this workspace.'
              : 'Time records could not be loaded. Reload this page to try again.'}
          </p>
        </Panel>
      )}
      <Panel title="Manual requests">
        <p className="p-5 text-sm text-[#111111]/60">Live data is not available yet.</p>
      </Panel>
    </>
  )
}
