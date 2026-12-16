import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { PageIntro, Panel, StatGrid, StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { getEmployeeRequests, type EmployeeRequest } from '@/lib/supabase/employee-requests'
import { requestForms } from '../lib/request-contract'
import { reimbursementReceiptHref } from '../lib/reimbursement-receipt'
import { LeaveDocument } from './leave-document'
import { getCompanyPolicies } from '@/lib/supabase/company-policies'
import { NewRequest } from './new-request'
import { getWorkspaceEmployee } from '@/lib/supabase/workspace-staff'
import { getReimbursementMinimums } from '@/lib/supabase/reimbursement-settings'

function requestSummary(request: EmployeeRequest) {
  const { details, request_type: type } = request
  const date = (value: string | number) => new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }).format(new Date(String(value)))
  if (type === 'leave') return `${details.leave_type} leave · ${date(details.start_date)}–${date(details.end_date)}`
  if (type === 'overtime' || type === 'schedule_change') return `${requestForms[type].label} · ${date(details.starts_at)}`
  if (type === 'attendance_correction') return `Attendance correction · ${date(details.attendance_date)}`
  if (type === 'reimbursement') return `${details.description} · ${details.currency} ${Number(details.amount).toFixed(2)}`
  return requestForms[type]?.label ?? type
}

export async function RequestsPage({ organizationId, userId, period, page }: { organizationId: string; userId: string; period: '30' | 'all'; page: number }) {
  const [result, policy, staff, reimbursement] = await Promise.all([
    getEmployeeRequests(organizationId, userId, period, page),
    getCompanyPolicies(organizationId),
    getWorkspaceEmployee(organizationId),
    getReimbursementMinimums(organizationId),
  ])
  const base = `/account/workspaces/${organizationId}/employee/requests`
  const periodLabel = period === '30' ? 'Last 30 days' : 'All time'
  return <>
    <PageIntro eyebrow="Workspace / My Requests" title="My requests" description="Your requests and their current status." />
    <nav aria-label="Request reporting period" className="flex flex-wrap items-center gap-3 text-sm">
      <span className="font-semibold">Reporting period</span>
      {(['30', 'all'] as const).map(value => <Link key={value} href={`${base}?period=${value}`} aria-current={period === value ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-lg border px-4 ${period === value ? 'border-[#3159ff] bg-[#3159ff] text-white' : 'border-[#111111]/30'}`}>{value === '30' ? 'Last 30 days' : 'All time'}</Link>)}
    </nav>
    <StatGrid label={`Request summary — ${periodLabel}`} stats={['Total filed', 'Pending', 'Approved', 'Declined'].map((label, index) => ({ label, value: result.error ? 'Unavailable' : String(result.counts[index]), hint: periodLabel }))} />
    <NewRequest organizationId={organizationId} leavePolicy={policy.snapshot}
      reimbursementMinimums={reimbursement.minimums} reimbursementUnavailable={reimbursement.error}
      currentSchedules={staff.error ? null : staff.employee?.shifts ?? []} />
    <Panel title="Request history" description={`${periodLabel} · Newest first`}>
      {result.error ? <div role="alert" className="p-5"><p>We could not load your requests. Please try again.</p><Link href={`${base}?period=${period}&page=${page}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline">Retry loading history</Link></div> : <>
        {result.rows.length === 0 ? <p className="p-5 text-sm">{page > 1 ? 'No requests on this page. Use Previous to return.' : 'No requests filed in this period.'}</p> : <ul className="divide-y divide-[#111111]/15">
          {result.rows.map(request => <li key={request.id}>
            <details className="group">
              <summary className="flex min-h-24 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#3159ff] sm:px-6 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0 space-y-1">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/55">REQ-{request.id.slice(0, 8)} · {requestForms[request.request_type]?.label ?? request.request_type}</p>
                  <h3 className="break-words text-sm font-semibold sm:text-base">{requestSummary(request)}</h3>
                  <p className="break-words text-xs leading-relaxed text-[#111111]/65">Filed {new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }).format(new Date(request.filed_at))} · Approver: {request.approver_user_id ? `Assigned HR member (${request.approver_user_id})` : 'HR — awaiting assignment'}</p>
                </div>
                <span className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
                  <StatusBadge tone={statusTone(request.status)}>{request.status}</StatusBadge>
                  <ChevronDown aria-hidden="true" className="size-4 text-[#111111]/65 group-open:rotate-180" />
                  <span className="sr-only">Toggle request details</span>
                </span>
              </summary>
              <dl className="grid gap-4 border-t border-[#111111]/15 bg-white/40 px-5 py-5 text-sm sm:grid-cols-2 sm:px-6">
                <div className="sm:col-span-2"><dt className="font-semibold">Request ID</dt><dd className="break-all font-mono text-xs leading-6">{request.id}</dd></div>
                <div className="sm:col-span-2"><dt className="font-semibold">Date filed</dt><dd>{new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }).format(new Date(request.filed_at))} (Manila)</dd></div>
                {Object.entries(request.details).map(([key, value]) => <div key={key}><dt className="font-semibold">{requestForms[request.request_type]?.fields.find(field => field.name === key)?.label ?? key}</dt><dd className="whitespace-pre-wrap break-words">{String(value)}</dd></div>)}
                {request.has_receipt && <div>
                  <dt className="font-semibold">Supporting receipt</dt>
                  <dd><a href={reimbursementReceiptHref(organizationId, request.id)} className="inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline">Download receipt</a></dd>
                </div>}
                {request.request_type === 'leave' && <div className="min-w-0 sm:col-span-2">
                  <dt className="font-semibold">Supporting Documents</dt>
                  <dd><LeaveDocument organizationId={organizationId} request={request} /></dd>
                </div>}
                {request.status === 'Declined' && request.decline_reason && <div className="sm:col-span-2">
                  <dt className="font-semibold">Decline reason</dt>
                  <dd className="whitespace-pre-wrap break-words">{request.decline_reason}</dd>
                </div>}
              </dl>
            </details>
          </li>)}
        </ul>}
        <nav aria-label="Request history pages" className="flex items-center justify-between gap-3 border-t border-[#111111]/15 p-5 text-sm">
          {page > 1 ? <Link className="inline-flex min-h-11 items-center underline" href={`${base}?period=${period}&page=${page - 1}`}>Previous</Link> : <span />}
          <span>Page {page}</span>
          {page * 5 < result.counts[0] ? <Link className="inline-flex min-h-11 items-center underline" href={`${base}?period=${period}&page=${page + 1}`}>Next</Link> : <span />}
        </nav>
      </>}
    </Panel>
  </>
}
