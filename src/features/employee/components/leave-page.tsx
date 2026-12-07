import Link from 'next/link'
import { PageIntro, Panel, StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { getEmployeeRequests } from '@/lib/supabase/employee-requests'
import { getCompanyPolicies } from '@/lib/supabase/company-policies'
import { NewRequest } from './new-request'

export async function LeavePage({ organizationId, userId, page }: { organizationId: string; userId: string; page: number }) {
  const [history, policy] = await Promise.all([
    getEmployeeRequests(organizationId, userId, 'all', page, true), getCompanyPolicies(organizationId),
  ])
  const base = `/account/workspaces/${organizationId}/employee/leave`
  const date = (value: string | number) => new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(String(value)))
  return <>
    <PageIntro eyebrow="Workspace / Leave Management" title="Leave management" description="File leave and follow your requests."
      action={<NewRequest organizationId={organizationId} leavePolicy={policy.snapshot} leaveOnly />} />
    <Panel title="Leave history" description="All time · Newest first">
      {history.error ? <div role="alert" className="p-5 text-sm"><p>We could not load your leave history. Please try again.</p><Link href={`${base}?page=${page}`} className="mt-3 inline-flex min-h-11 items-center text-[#3159ff] underline">Retry loading history</Link></div> : <>
        {history.rows.length === 0 ? <p className="p-5 text-sm">{page > 1 ? 'No leave requests on this page. Use Previous to return.' : 'No leave requests filed yet.'}</p> :
          <div className="overflow-x-auto" role="region" aria-label="Leave history" tabIndex={0}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#111111]/15"><tr>{['Type', 'Dates', 'Days', 'Status'].map(label => <th key={label} scope="col" className="px-5 py-4">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#111111]/15">{history.rows.map(request => <tr key={request.id}>
                <th scope="row" className="px-5 py-4 font-semibold">{String(request.details.leave_type)}</th>
                <td className="min-w-40 px-5 py-4">{date(request.details.start_date)} – {date(request.details.end_date)}</td>
                <td className="px-5 py-4">{request.leave_days ?? <span title="This request predates saved leave-day calculations">Not recorded</span>}</td>
                <td className="px-5 py-4"><StatusBadge tone={statusTone(request.status)}>{request.status}</StatusBadge></td>
              </tr>)}</tbody>
            </table>
          </div>}
        <nav aria-label="Leave history pages" className="flex items-center justify-between gap-3 border-t border-[#111111]/15 p-5 text-sm">
          {page > 1 ? <Link className="inline-flex min-h-11 items-center underline" href={`${base}?page=${page - 1}`}>Previous</Link> : <span />}
          <span>Page {page}</span>
          {page * 5 < history.counts[0] ? <Link className="inline-flex min-h-11 items-center underline" href={`${base}?page=${page + 1}`}>Next</Link> : <span />}
        </nav>
      </>}
    </Panel>
  </>
}
