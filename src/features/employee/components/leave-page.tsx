import Link from 'next/link'
import { PageIntro, Panel, StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { ResponsiveTable, TableCellLabel } from '@/components/dashboard/responsive-table'
import { getEmployeeRequests } from '@/lib/supabase/employee-requests'
import { getWorkspaceEmployee } from '@/lib/supabase/workspace-staff'
import { getCompanyPolicies } from '@/lib/supabase/company-policies'
import { NewRequest } from './new-request'
import { LeaveDocument } from './leave-document'

export async function LeavePage({ organizationId, userId, page }: { organizationId: string; userId: string; page: number }) {
  const [history, policy, staff] = await Promise.all([
    getEmployeeRequests(organizationId, userId, 'all', page, true), getCompanyPolicies(organizationId), getWorkspaceEmployee(organizationId),
  ])
  const base = `/account/workspaces/${organizationId}/employee/leave`
  const date = (value: string | number) => new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(String(value)))
  return <>
    <PageIntro eyebrow="Workspace / Leave Management" title="Leave management" description="File leave and follow your requests."
      action={<NewRequest organizationId={organizationId} leavePolicy={policy.snapshot} currentSchedules={staff.error ? null : staff.employee?.shifts ?? []} leaveOnly />} />
    <Panel title="Leave history" description="All time · Newest first">
      {history.error ? <div role="alert" className="p-5 text-sm"><p>We could not load your leave history. Please try again.</p><Link href={`${base}?page=${page}`} className="mt-3 inline-flex min-h-11 items-center text-[#3159ff] underline">Retry loading history</Link></div> : <>
        {history.rows.length === 0 ? <p className="p-5 text-sm">{page > 1 ? 'No leave requests on this page. Use Previous to return.' : 'No leave requests filed yet.'}</p> :
          <ResponsiveTable label="Leave history">
            <thead role="rowgroup" className="border-b border-[#111111]/15">
              <tr role="row">
                <th role="columnheader" scope="col" className="w-[23%] px-5 py-4">Type</th>
                <th role="columnheader" scope="col" className="w-[27%] px-5 py-4">Dates</th>
                <th role="columnheader" scope="col" className="w-[9%] px-3 py-4">Days</th>
                <th role="columnheader" scope="col" className="w-[14%] px-3 py-4">Status</th>
                <th role="columnheader" scope="col" className="w-[27%] px-5 py-4">Supporting Documents</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="@3xl:divide-y @3xl:divide-[#111111]/15">
              {history.rows.map(request => (
                <tr key={request.id} role="row">
                  <th role="rowheader" scope="row" className="px-5 py-4 font-semibold [overflow-wrap:anywhere]">{String(request.details.leave_type)}</th>
                  <td role="cell" data-wide className="px-5 py-4 tabular-nums"><TableCellLabel>Dates</TableCellLabel>{date(request.details.start_date)} – {date(request.details.end_date)}</td>
                  <td role="cell" className="px-3 py-4"><TableCellLabel>Days</TableCellLabel>{request.leave_days ?? <span title="This request predates saved leave-day calculations">Not recorded</span>}</td>
                  <td role="cell" className="px-3 py-4"><TableCellLabel>Status</TableCellLabel><StatusBadge tone={statusTone(request.status)}>{request.status}</StatusBadge></td>
                  <td role="cell" data-wide className="px-5 py-3"><TableCellLabel>Supporting Documents</TableCellLabel><LeaveDocument organizationId={organizationId} request={request} /></td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>}
        <nav aria-label="Leave history pages" className="flex items-center justify-between gap-2 border-t border-[#111111]/15 px-4 py-3 text-sm @3xl:p-5">
          {page > 1 ? <Link className="inline-flex min-h-11 items-center underline" href={`${base}?page=${page - 1}`}>Previous</Link> : <span />}
          <span>Page {page}</span>
          {page * 5 < history.counts[0] ? <Link className="inline-flex min-h-11 items-center underline" href={`${base}?page=${page + 1}`}>Next</Link> : <span />}
        </nav>
      </>}
    </Panel>
  </>
}
