import { PageIntro, Panel, PrimaryButton, StatusBadge } from '@/components/dashboard/primitives'
import { getPlatformAuditFilters, platformAuditActions, readPlatformAuditEvents, type PlatformAuditFilters } from '@/lib/supabase/platform-audit-events'

const auditHref = '/account/system-admin/audit-log'
const inputClassName = 'min-h-10 border border-[#111111]/20 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#3159ff]'
const linkClassName = 'inline-flex min-h-10 items-center px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]'
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' })
const auditStatusMessage = {
  'not-configured': 'The platform audit table is missing or incomplete. Apply the J-08 database setup for this environment.',
  'permission-denied': 'This session cannot read platform audit events. Check the J-08 database grants and read policy.',
  unavailable: 'Audit events could not be loaded. Try again later.',
}

function auditPageHref(filters: PlatformAuditFilters, page: number) {
  const search = new URLSearchParams()
  if (filters.action) search.set('action', filters.action)
  if (filters.from) search.set('from', filters.from)
  if (filters.through) search.set('through', filters.through)
  if (page > 1) search.set('page', String(page))
  return search.size ? `${auditHref}?${search.toString()}` : auditHref
}

export async function PlatformAuditLog({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const filters = getPlatformAuditFilters(searchParams)
  const invalidDateRange = filters.from && filters.through && filters.from > filters.through
  const result = invalidDateRange ? null : await readPlatformAuditEvents(filters)
  const filtered = Boolean(filters.action || filters.from || filters.through)
  const emptyMessage = filters.page > 1
    ? 'There are no audit events on this page.'
    : filtered
      ? 'No audit events match these filters.'
      : 'No recorded platform admin grants or revocations are visible. The audit log records new access changes after database setup.'

  return (
    <>
      <PageIntro
        eyebrow="System / Audit log"
        title="Platform audit log"
        description="Review recorded grants and revocations of platform administrator access. Company HR activity belongs to separate organization workspaces."
      />

      <Panel title="Filter events">
        <form action={auditHref} method="get" className="flex flex-wrap items-end gap-4 p-5 sm:p-6">
          <label className="grid gap-1.5 text-sm font-semibold">
            Action
            <select name="action" defaultValue={filters.action ?? ''} className={inputClassName}>
              <option value="">All actions</option>
              {Object.entries(platformAuditActions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            From (UTC)
            <input name="from" type="date" defaultValue={filters.from} className={inputClassName} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            Through (UTC)
            <input name="through" type="date" defaultValue={filters.through} className={inputClassName} />
          </label>
          <PrimaryButton type="submit">Apply filters</PrimaryButton>
          {filtered && <a href={auditHref} className={linkClassName}>Clear filters</a>}
        </form>
      </Panel>

      <Panel title="Recorded events" description="Newest first. All timestamps are UTC.">
        {!result ? (
          <p className="p-5 text-sm" role="alert">Choose a through date on or after the from date.</p>
        ) : result.status !== 'ready' ? (
          <p className="p-5 text-sm" role="status">{auditStatusMessage[result.status]}</p>
        ) : (
          <>
            {result.events.length === 0 ? (
              <p className="p-5 text-sm" role="status">{emptyMessage}</p>
            ) : (
              <div className="overflow-x-auto" role="region" aria-label="Platform audit events" tabIndex={0}>
                <table className="w-full min-w-[760px] text-left text-sm">
                  <caption className="sr-only">Platform administrator access changes</caption>
                  <thead className="border-b border-[#111111]/15">
                    <tr>
                      {['Timestamp (UTC)', 'Action', 'Actor', 'Affected account', 'Outcome', 'Scope'].map((label) => (
                        <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.events.map((event) => (
                      <tr key={event.id} className="border-b border-[#111111]/15 last:border-0">
                        <td className="whitespace-nowrap px-4 py-3"><time dateTime={event.occurred_at}>{dateFormat.format(new Date(event.occurred_at))}</time></td>
                        <td className="min-w-48 px-4 py-3">{platformAuditActions[event.action]}</td>
                        <td className="max-w-44 break-all px-4 py-3 text-xs">{event.actor_user_id ?? 'Database system'}</td>
                        <td className="max-w-44 break-all px-4 py-3 text-xs">{event.target_user_id}</td>
                        <td className="px-4 py-3"><StatusBadge tone="blue">Succeeded</StatusBadge></td>
                        <td className="px-4 py-3">Platform</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {(filters.page > 1 || result.hasNextPage) && (
              <nav aria-label="Audit pages" className="flex items-center gap-4 border-t border-[#111111]/15 p-4">
                {filters.page > 1 && <a href={auditPageHref(filters, filters.page - 1)} className={linkClassName}>Previous page</a>}
                <span className="text-sm">Page {filters.page}</span>
                {result.hasNextPage && <a href={auditPageHref(filters, filters.page + 1)} className={linkClassName}>Next page</a>}
              </nav>
            )}
          </>
        )}
      </Panel>
    </>
  )
}
