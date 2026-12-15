import Link from 'next/link'
import { DashboardHeading } from '@/components/dashboard/dashboard-heading'
import { Panel, StatusBadge } from '@/components/dashboard/primitives'
import { formatDemoRequestDate, formatDemoSchedule } from '../lib/demo-request-review'
import { demoRequestsPageSize, getUnreadDemoNotifications, readDemoRequests } from '@/lib/supabase/demo-booking'
import { DemoNotificationReadButton, DemoRequestDecision, DemoResultEmailStatus } from './demo-request-controls'

const queueHref = '/account/system-admin/demo-requests'
const statusLabels = { pending: 'Pending review', approved: 'Approved', declined: 'Rejected' }
const linkClass = 'inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]'

export async function DemoRequestNotice() {
  const unread = await getUnreadDemoNotifications()
  if (unread === null) return null

  return (
    <Panel title="Demo requests">
      <div className="px-4 py-3 @md:px-6">
        <p>{unread} unread demo {unread === 1 ? 'notification' : 'notifications'}</p>
        <Link href={queueHref} className={linkClass}>Review demo requests</Link>
      </div>
    </Panel>
  )
}

export async function DemoRequests({ page }: { page: number }) {
  const [result, unread] = await Promise.all([readDemoRequests(page), getUnreadDemoNotifications()])
  const lastPage = result ? Math.max(1, Math.ceil(result.total / demoRequestsPageSize)) : 1

  return (
    <>
      <DashboardHeading eyebrow="System / Demo requests" title="Demo requests"
        description="Review submitted demo requests and send clients a decision. Schedules use Philippine time (UTC+8)." />
      {unread === null ? (
        <p role="status">Demo notifications are temporarily unavailable.</p>
      ) : (
        <Panel title="Notifications" action={unread > 0 ? <DemoNotificationReadButton /> : undefined}>
          <p className="p-4 @md:px-6">{unread} unread demo {unread === 1 ? 'notification' : 'notifications'}</p>
        </Panel>
      )}

      {!result ? (
        <p role="status">Demo requests could not be loaded. <Link href={queueHref} className={linkClass}>Return to the queue</Link></p>
      ) : !result.total ? (
        <p role="status">No demo requests yet.</p>
      ) : (
        <>
          <ul className="grid min-w-0 gap-4" aria-label="Demo booking requests">
            {result.requests.map((request) => (
              <li key={request.id} className="min-w-0">
                <Panel title={request.company_name} action={
                  <div className="flex flex-wrap gap-2">
                    {request.demo_booking_notifications.some(({ read_at }) => read_at === null) && <StatusBadge tone="blue">New notification</StatusBadge>}
                    <StatusBadge tone={request.status === 'approved' ? 'blue' : request.status === 'declined' ? 'amber' : 'neutral'}>{statusLabels[request.status]}</StatusBadge>
                  </div>
                }>
                  <div className="min-w-0 space-y-4 p-4 text-sm [overflow-wrap:anywhere] @md:p-6">
                    <dl className="grid min-w-0 gap-3 @md:grid-cols-2">
                      <div><dt className="font-semibold">Full name</dt><dd>{request.full_name}</dd></div>
                      <div><dt className="font-semibold">Position</dt><dd>{request.position}</dd></div>
                      <div><dt className="font-semibold">Email address</dt><dd>{request.email}</dd></div>
                      <div><dt className="font-semibold">Contact number</dt><dd>{request.contact_number}</dd></div>
                      <div><dt className="font-semibold">Company address</dt><dd>{request.company_address}</dd></div>
                      <div><dt className="font-semibold">Number of employees</dt><dd className="tabular-nums">{request.employee_count}</dd></div>
                      <div><dt className="font-semibold">Preferred schedule</dt><dd><time className="tabular-nums" dateTime={request.starts_at}>{formatDemoSchedule(request.starts_at, request.ends_at)}</time></dd></div>
                      <div><dt className="font-semibold">Received</dt><dd><time className="tabular-nums" dateTime={request.created_at}>{formatDemoRequestDate(request.created_at)}</time></dd></div>
                      {request.reviewed_at && <div><dt className="font-semibold">Reviewed</dt><dd><time className="tabular-nums" dateTime={request.reviewed_at}>{formatDemoRequestDate(request.reviewed_at)}</time></dd></div>}
                      {request.meeting_link && (
                        <div>
                          <dt className="font-semibold">Meeting link</dt>
                          <dd><a className={linkClass} href={request.meeting_link} target="_blank" rel="noreferrer">{request.meeting_link}</a></dd>
                        </div>
                      )}
                      {request.rejection_reason && (
                        <div className="@md:col-span-2">
                          <dt className="font-semibold">Rejection reason</dt>
                          <dd className="whitespace-pre-wrap">{request.rejection_reason}</dd>
                        </div>
                      )}
                    </dl>
                    {request.status === 'pending' && <DemoRequestDecision requestId={request.id} canApprove={new Date(request.starts_at).valueOf() > Date.now()} />}
                    {request.result_email_state && <DemoResultEmailStatus requestId={request.id} state={request.result_email_state} />}
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
          {page > lastPage ? (
            <Link href={queueHref} className={linkClass}>Return to the first page of requests</Link>
          ) : lastPage > 1 && (
            <nav aria-label="Demo request pages" className="flex flex-wrap items-center gap-4">
              {page > 1 && <Link href={queueHref + '?page=' + (page - 1)} className={linkClass}>Previous</Link>}
              <p>Page {page} of {lastPage}</p>
              {page < lastPage && <Link href={queueHref + '?page=' + (page + 1)} className={linkClass}>Next</Link>}
            </nav>
          )}
        </>
      )}
    </>
  )
}
