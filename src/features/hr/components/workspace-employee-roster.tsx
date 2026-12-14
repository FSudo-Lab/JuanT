import Link from 'next/link'
import { CalendarDays, Search } from 'lucide-react'
import { PageIntro, statusTone } from '@/components/dashboard/primitives'
import { shiftHours } from '@/features/workspace/lib/workspace-calendar'
import { getEmployeeAccountAccess, getWorkspaceRoster } from '@/lib/supabase/workspace-staff'
import { EmployeeInvitationForm } from '@/features/employee-onboarding/invitation-form'
import { WorkspaceShiftEditor } from './workspace-shift-editor'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]'
const statusStyles = {
  blue: 'bg-[#eaf0ff] text-[#2447ad]',
  amber: 'bg-[#fff1e8] text-[#943308]',
  neutral: 'bg-[#eeeeea] text-[#41413d]',
  dark: 'bg-[#252529] text-white',
}

export async function WorkspaceEmployeeRoster({ organizationId, page, search }: {
  organizationId: string; page: number; search: string
}) {
  const roster = await getWorkspaceRoster(organizationId, page, search)
  const accountAccess = roster && await getEmployeeAccountAccess(organizationId, roster.rows.map(({ employee_id }) => employee_id))
  const base = '/account/workspaces/' + organizationId + '/hr/employee-management'
  const pageHref = (number: number) => base + '?' + new URLSearchParams({ q: search, page: String(number) }).toString()

  return (
    <>
      <PageIntro eyebrow="People Management / Employee Management" title="Employee management" description="Review company employee records and assigned schedules." />
      <section aria-labelledby="workspace-roster-title" className="min-w-0 rounded-2xl border border-[#111111]/12 bg-white shadow-sm">
        <div className="space-y-4 border-b border-[#111111]/10 p-4 @md:p-6">
          <h2 id="workspace-roster-title" className="text-xl font-semibold tracking-tight">Employee roster</h2>
          <form action={base} className="flex min-w-0 flex-wrap items-end gap-3">
            <div className="grid w-full min-w-0 gap-1.5 @sm:max-w-sm">
              <label htmlFor="staff-search" className="text-sm font-semibold">Search employees</label>
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#111111]/55" />
                <input key={search} id="staff-search" name="q" type="search" enterKeyHint="search" maxLength={100} defaultValue={search}
                  className={'min-h-11 w-full min-w-0 rounded-xl border border-[#111111]/20 bg-[#f9fafb] py-2 pr-3 pl-9 text-sm ' + focus}
                  placeholder="Name, ID, department, or position" />
              </div>
            </div>
            {search && <Link href={base}
              className={'inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-[#2447ad] hover:bg-[#eef2ff] ' + focus}>Clear search</Link>}
          </form>
        </div>
        {accountAccess && (
          <div className="border-b border-[#111111]/10 p-4 @md:p-6">
            <EmployeeInvitationForm organizationId={organizationId} />
          </div>
        )}
        {!roster ? (
          <p role="status" className="p-4 text-sm @md:p-6">Employee records could not be loaded. Ask the workspace administrator to verify setup.</p>
        ) : !roster.rows.length ? (
          <p role="status" className="p-4 text-sm @md:p-6">
            {search ? 'No employees match your search.' : page > 1 ? 'No employees on this page.' : 'No employees have been added to this workspace yet.'}
          </p>
        ) : (
          <ul aria-label="Employees" className="grid min-w-0 gap-4 p-4 @md:p-6">
            {roster.rows.map((employee) => {
              const name = employee.full_name ?? employee.employee_number
              const status = accountAccess?.get(employee.employee_id) ?? 'Unavailable'
              const fields = [
                ['Department', employee.department ?? 'Not recorded'],
                ['Position', employee.position ?? 'Not recorded'],
                ['Role', employee.workspace_role ?? 'Unassigned'],
                ['Manager', employee.manager ?? 'Not recorded'],
              ]

              return (
                <li key={employee.employee_id} className="min-w-0">
                  <article className="grid min-w-0 gap-4 rounded-2xl border border-[#111111]/12 p-4 @4xl:grid-cols-2 @4xl:p-5">
                    <header className="flex min-w-0 flex-wrap items-start justify-between gap-2 @4xl:col-span-2">
                      <div className="min-w-0">
                        <h3 className="text-lg font-semibold tracking-tight [overflow-wrap:anywhere]">{name}</h3>
                        {employee.full_name && <p className="mt-0.5 text-sm tabular-nums text-[#111111]/65">{employee.employee_number}</p>}
                      </div>
                      <span className={'rounded-full px-2.5 py-1 text-xs font-semibold ' + statusStyles[statusTone(status)]}>{status}</span>
                      {status === 'Pending activation' && <EmployeeInvitationForm organizationId={organizationId} employeeId={employee.employee_id} />}
                    </header>
                    <dl className="grid min-w-0 grid-cols-2 content-center gap-3 rounded-xl bg-[#f6f6f3] p-3 @md:p-4">
                      {fields.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="text-xs text-[#111111]/65">{label}</dt>
                          <dd className="mt-0.5 text-sm font-medium [overflow-wrap:anywhere]">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="flex min-w-0 flex-col gap-2.5 rounded-xl bg-[#f4f6fb] p-3 @md:p-4">
                      <h4 className="flex items-center gap-2 text-sm font-semibold">
                        <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-[#3159ff]" />
                        Weekly schedule
                      </h4>
                      {employee.shifts.length ? (
                        <ul className="flex min-w-0 flex-wrap gap-1.5 text-sm tabular-nums">
                          {employee.shifts.map((shift) => (
                            <li key={shift.weekday} className="inline-flex min-w-0 max-w-full flex-wrap items-baseline gap-x-1.5 rounded-lg bg-white px-2 py-1">
                              <span className="font-semibold">{days[shift.weekday - 1]}</span>
                              <span>{shiftHours(shift)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="text-sm text-[#111111]/70">No shifts assigned yet.</p>}
                      <div>
                        <WorkspaceShiftEditor organizationId={organizationId} employeeId={employee.employee_id}
                          employeeName={name} shifts={employee.shifts} />
                      </div>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
        {roster && (page > 1 || roster.hasMore) && (
          <nav aria-label="Employee roster pages" className="flex flex-wrap items-center gap-3 border-t border-[#111111]/10 p-4 text-sm @md:px-6">
            {page > 1 && <Link href={pageHref(page - 1)}
              className={'inline-flex min-h-11 items-center rounded-xl border border-[#111111]/15 px-3 font-semibold hover:bg-[#f4f6fb] ' + focus}>Previous</Link>}
            <span className="tabular-nums">Page {page}</span>
            {roster.hasMore && <Link href={pageHref(page + 1)}
              className={'inline-flex min-h-11 items-center rounded-xl border border-[#111111]/15 px-3 font-semibold hover:bg-[#f4f6fb] ' + focus}>Next</Link>}
          </nav>
        )}
      </section>
    </>
  )
}
