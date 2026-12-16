import Link from 'next/link'
import { PageIntro, Panel, StatusBadge } from '@/components/dashboard/primitives'
import { getAttendance } from '@/lib/supabase/attendance'
import { formatWorkspaceTimestamp, workspaceDate } from '../lib/workspace-calendar'
import { AttendanceClock } from './time-in-button'

export async function AttendancePage({ organizationId, userId, role }: {
  organizationId: string; userId: string; role: 'employee' | 'hr'
}) {
  const now = new Date()
  const today = workspaceDate(now)
  const attendance = await getAttendance(organizationId, userId)
  const requestHref = '/account/workspaces/' + organizationId + '/employee/requests'

  return (
    <>
      <PageIntro eyebrow="Workspace / Attendance" title="Time In" description="Record Time In and Time Out and review daily attendance." />
      <Panel title="Time clock">
        {attendance.status === 'ready' ? (
          <AttendanceClock organizationId={organizationId} initialTime={now.toISOString()} open={attendance.open} />
        ) : (
          <p role="status" className="p-4 text-sm @lg:p-6">{attendance.status === 'not-configured'
            ? 'Attendance setup is missing for this workspace.'
            : 'Time records could not be loaded. Reload the page to try again.'}</p>
        )}
      </Panel>
      {attendance.status === 'ready' && (
        <Panel title="Daily time records" description="Latest 10 entries · Philippine time">
          {attendance.records.length === 0 ? <p className="p-4 text-sm @lg:p-6">No time records yet.</p> : (
            <ul aria-label="Daily time records" className="divide-y divide-[#111111]/15">
              {attendance.records.map((record) => (
                <li key={record.id} className="grid min-w-0 gap-3 p-4 @lg:grid-cols-[minmax(0,1fr)_auto] @lg:p-6">
                  <dl className="grid min-w-0 gap-3 text-sm @sm:grid-cols-2">
                    <div>
                      <dt className="font-semibold">Time In</dt>
                      <dd><time dateTime={record.clock_in_at} className="tabular-nums">{formatWorkspaceTimestamp(record.clock_in_at)}</time></dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Time Out</dt>
                      <dd>{record.clock_out_at
                        ? <time dateTime={record.clock_out_at} className="tabular-nums">{formatWorkspaceTimestamp(record.clock_out_at)}</time>
                        : 'Open'}</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap items-start gap-2">
                    <StatusBadge tone={record.clock_out_at ? 'neutral' : 'blue'}>{record.clock_out_at ? 'Complete' : 'Open shift'}</StatusBadge>
                    <StatusBadge>{workspaceDate(new Date(record.clock_in_at)) === today ? 'Today' : 'Past entry'}</StatusBadge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      <Panel title="Manual requests">
        {role === 'employee'
          ? <Link href={requestHref} className="m-4 inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline">Request an attendance correction</Link>
          : <p className="p-4 text-sm @lg:p-6">Contact your company administrator to request an attendance correction.</p>}
      </Panel>
    </>
  )
}
