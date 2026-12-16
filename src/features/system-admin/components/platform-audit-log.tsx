import { PageIntro, Panel, PrimaryButton, StatusBadge } from '@/components/dashboard/primitives'
import { getPlatformAuditFilters, platformAuditActions, readPlatformAuditEvents, type PlatformAuditFilters } from '@/lib/supabase/platform-audit-events'
import { AuditDateField } from './audit-date-field'

const auditHref = '/account/system-admin/audit-log'
const inputClassName = 'min-h-11 w-full min-w-0 border border-[#111111]/20 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#3159ff]'
const linkClassName = 'inline-flex min-h-10 items-center px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]'
const auditCell = 'min-w-0 [overflow-wrap:anywhere] @3xl:table-cell @3xl:px-4 @3xl:py-3'
const auditCellLabel = 'mb-1 block text-xs font-semibold text-[#111111]/65 @3xl:hidden'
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
        <form action={auditHref} method="get" className="grid min-w-0 items-end gap-3 p-4 @sm:grid-cols-2 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] @3xl:p-6">
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
            Action
            <select name="action" defaultValue={filters.action ?? ''} className={inputClassName}>
              <option value="">All actions</option>
              {Object.entries(platformAuditActions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <AuditDateField inputClassName={inputClassName} label="From (UTC)" name="from" defaultValue={filters.from} />
          <AuditDateField inputClassName={inputClassName} label="Through (UTC)" name="through" defaultValue={filters.through} />
          <PrimaryButton type="submit">Apply filters</PrimaryButton>
          {filtered && <div className="@sm:col-span-full"><a href={auditHref} className={linkClassName}>Clear filters</a></div>}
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
              <div className="max-w-full @3xl:overflow-x-auto" role="region" aria-label="Platform audit events" tabIndex={0}>
                <table role="table" className="block w-full min-w-0 text-left text-sm @3xl:table @3xl:min-w-[712px]">
                  <caption className="sr-only">Platform administrator access changes</caption>
                  <thead role="rowgroup" className="sr-only border-b border-[#111111]/15 @3xl:not-sr-only @3xl:table-header-group">
                    <tr role="row">
                      {['Timestamp (UTC)', 'Action', 'Actor', 'Affected account', 'Outcome', 'Scope'].map((label) => (
                        <th key={label} scope="col" role="columnheader" className="px-4 py-3 font-semibold">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody role="rowgroup" className="grid gap-3 p-3 @3xl:table-row-group @3xl:p-0">
                    {result.events.map((event) => (
                      <tr key={event.id} role="row" className="grid min-w-0 grid-cols-2 gap-3 border border-[#111111]/15 p-3 @3xl:table-row @3xl:border-x-0 @3xl:border-t-0 @3xl:p-0 @3xl:last:border-b-0">
                        <td role="cell" className={`${auditCell} col-span-2 @3xl:whitespace-nowrap`}><span aria-hidden="true" className={auditCellLabel}>Timestamp (UTC)</span><time dateTime={event.occurred_at}>{dateFormat.format(new Date(event.occurred_at))}</time></td>
                        <td role="cell" className={`${auditCell} col-span-2 @3xl:min-w-40`}><span aria-hidden="true" className={auditCellLabel}>Action</span>{platformAuditActions[event.action]}</td>
                        <td role="cell" className={`${auditCell} col-span-2 text-xs @sm:col-span-1 @3xl:max-w-44`}><span aria-hidden="true" className={auditCellLabel}>Actor</span>{event.actor_user_id ?? 'Database system'}</td>
                        <td role="cell" className={`${auditCell} col-span-2 text-xs @sm:col-span-1 @3xl:max-w-44`}><span aria-hidden="true" className={auditCellLabel}>Affected account</span>{event.target_user_id}</td>
                        <td role="cell" className={auditCell}><span aria-hidden="true" className={auditCellLabel}>Outcome</span><StatusBadge tone="blue">Succeeded</StatusBadge></td>
                        <td role="cell" className={auditCell}><span aria-hidden="true" className={auditCellLabel}>Scope</span>Platform</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {(filters.page > 1 || result.hasNextPage) && (
              <nav aria-label="Audit pages" className="flex flex-wrap items-center gap-2 border-t border-[#111111]/15 p-3 @sm:gap-4 @sm:p-4">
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
