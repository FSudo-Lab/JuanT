import Link from 'next/link'
import { PageIntro, Panel, StatGrid } from '@/components/dashboard/primitives'
import { ApprovalQueueTable } from './approval-queue-table'
import type { RequestType } from '@/features/employee/lib/request-contract'
import {
  getRequestApprovalQueue,
  getRequestPendingCounts,
  isApprovalQueueStatus,
  type ApprovalQueueStatus,
} from '@/lib/supabase/employee-requests'

const categories: { id: string; label: string; type?: RequestType }[] = [
  { id: 'all', label: 'All requests' },
  { id: 'attendance', label: 'Attendance', type: 'attendance_correction' },
  { id: 'leave', label: 'Leave', type: 'leave' },
  { id: 'overtime', label: 'Overtime & holiday work', type: 'overtime' },
  { id: 'schedule_change', label: 'Schedule Changes', type: 'schedule_change' },
  { id: 'reimbursement', label: 'Reimbursements', type: 'reimbursement' },
]
export async function RequestApprovals({ organizationId, tab, status, page }: { organizationId: string; tab?: string | string[]; status?: string; page: number }) {
  const active = categories.find(category => category.id === tab) ?? categories[0]
  const activeStatus: ApprovalQueueStatus = isApprovalQueueStatus(status) ? status : 'All'
  const [result, pending] = await Promise.all([
    getRequestApprovalQueue(organizationId, page, active.type, activeStatus),
    getRequestPendingCounts(organizationId),
  ])
  const base = `/account/workspaces/${organizationId}/hr/approval-center`
  const pageLink = (n: number) => `${base}?tab=${active.id}${activeStatus === 'All' ? '' : `&status=${activeStatus}`}&page=${n}`
  const statusLinks: Record<ApprovalQueueStatus, string> = {
    All: `${base}?tab=${active.id}`,
    Pending: `${base}?tab=${active.id}&status=Pending`,
    Approved: `${base}?tab=${active.id}&status=Approved`,
    Declined: `${base}?tab=${active.id}&status=Declined`,
  }
  const overtime = active.id === 'overtime'
  const counts = new Map(await Promise.all(categories.map(async category => {
      if (pending?.[category.id] !== undefined) return [category.id, String(pending[category.id])] as const
      const firstPage = category === active && page === 1
        ? result
        : await getRequestApprovalQueue(organizationId, 1, category.type)
      return [category.id, firstPage?.pendingPreview ?? null] as const
    })))
  const pendingValue = counts.get(active.id)?.padStart(2, '0') ?? 'Unavailable'
  const summary = [
    { label: 'Pending', value: pendingValue, hint: active.id === 'all' ? 'Across all request types' : active.label },
    { label: 'Approved this week', value: 'Unavailable' },
    { label: 'Declined this week', value: 'Unavailable' },
    { label: 'Avg. turnaround', value: 'Unavailable' },
  ]
  return <>
    <PageIntro eyebrow="Workspace / Approval Center" title="Approval center" description="Review requests from your company." />
    <nav aria-label="Approval categories" className="grid min-w-0 grid-cols-2 gap-x-2 border-b border-[#111111]/15 @lg:flex @lg:flex-wrap">
      {categories.map(category => <Link key={category.id} href={`${base}?tab=${category.id}`} aria-current={active === category ? 'page' : undefined}
        className={`inline-flex min-h-11 min-w-0 items-center gap-2 border-b-2 px-2 py-2 @lg:px-4 @lg:py-3 text-sm font-semibold ${active === category ? 'border-[#3159ff] text-[#111111]' : 'border-transparent text-[#111111]/55 hover:text-[#111111]'}`}>
        <span className="min-w-0 [overflow-wrap:anywhere]">{category.label}</span>
        <span aria-label={counts.get(category.id) ? `${counts.get(category.id)} pending` : 'Pending count unavailable'}
          className={`shrink-0 px-1.5 py-0.5 font-mono text-[10px] ${active === category ? 'bg-[#3159ff] text-white' : 'bg-[#111111]/10 text-[#111111]/60'}`}>
          {counts.get(category.id) ?? '-'}
        </span>
      </Link>)}
    </nav>
    <p className="text-sm leading-relaxed text-[#111111]/60">{active.id === 'overtime'
      ? 'Review overtime filings before payroll cutoff.'
      : 'Review requests from team members in this workspace.'}</p>
    <StatGrid label={`${active.label} summary`} stats={summary} />
    <RequestQueue key={`${active.id}:${activeStatus}`} organizationId={organizationId} page={page} status={activeStatus} result={result} pageLink={pageLink} statusLinks={statusLinks}
      title={overtime ? 'Overtime filings' : 'Request queue'} overtime={overtime} />
  </>
}

export async function ReimbursementRequests({ organizationId, status, page }: { organizationId: string; status?: string; page: number }) {
  const activeStatus: ApprovalQueueStatus = isApprovalQueueStatus(status) ? status : 'All'
  const result = await getRequestApprovalQueue(organizationId, page, 'reimbursement', activeStatus)
  const base = `/account/workspaces/${organizationId}/hr/loans-reimbursements`
  const pageLink = (n: number) => `${base}?${activeStatus === 'All' ? '' : `status=${activeStatus}&`}page=${n}`
  const statusLinks: Record<ApprovalQueueStatus, string> = {
    All: base,
    Pending: `${base}?status=Pending`,
    Approved: `${base}?status=Approved`,
    Declined: `${base}?status=Declined`,
  }
  return <RequestQueue organizationId={organizationId} page={page} status={activeStatus} result={result} pageLink={pageLink} statusLinks={statusLinks}
    title="Reimbursement requests" overtime={false} />
}

function RequestQueue({ organizationId, page, status, result, pageLink, statusLinks, title, overtime }: {
  organizationId: string
  page: number
  status: ApprovalQueueStatus
  result: Awaited<ReturnType<typeof getRequestApprovalQueue>>
  pageLink: (page: number) => string
  statusLinks: Record<ApprovalQueueStatus, string>
  title: string
  overtime: boolean
}) {
  return <Panel title={title} description="Pending requests first, oldest first within each group.">
      {result === null ? <div className="p-5"><p role="alert">Could not load team requests.</p><Link className="inline-flex min-h-11 items-center underline" href={pageLink(page)}>Retry loading requests</Link></div> : <>
        <ApprovalQueueTable key={`${status}:${page}`} rows={result.rows} status={status} statusCounts={result.statusCounts} statusLinks={statusLinks} overtime={overtime} organizationId={organizationId} />
        {(page > 1 || result.hasNext) && <nav aria-label="Approval queue pages" className="flex items-center justify-between gap-2 border-t border-[#111111]/15 px-4 py-3 text-sm @3xl:p-5">
          {page > 1 ? <Link className="inline-flex min-h-11 items-center underline" href={pageLink(page - 1)}>Previous</Link> : <span />}
          <span>Page {page}</span>
          {result.hasNext ? <Link className="inline-flex min-h-11 items-center underline" href={pageLink(page + 1)}>Next</Link> : <span />}
        </nav>}
      </>}
    </Panel>
}
