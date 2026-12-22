import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { PageIntro, Panel, StatGrid } from '@/components/dashboard/primitives'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'
import type { Role } from '@/lib/config/navigation'

const employeePanels: Record<string, readonly string[]> = {
  attendance: ['Time clock', 'Daily time records', 'Manual requests'],
  schedule: ['Next week', 'Upcoming holidays'],
  leave: ['Leave balances', 'Leave history'],
  requests: ['New request', 'Request history'],
  payroll: ['Latest payslip', 'Payslip history'],
  documents: ['Employment documents', 'Government forms', 'Company policies'],
  performance: ['Goals', 'Peer feedback', 'Recent feedback'],
  'peer-evaluation': ['Peer evaluation survey'],
  notifications: ['All notifications'],
  'ask-juan': ['Ask Juan'],
  help: ['Frequently asked questions', 'My support tickets'],
  settings: ['Account preferences'],
}

const rolePanels: Partial<Record<Role, Record<string, readonly string[]>>> = {
  hr: {
    'employee-management': ['Team roster', 'Individual schedules & permissions'],
    '201-files': ['Employee files', 'Document requirements'],
    evaluations: ['Employee ratings', 'Peer review responses'],
    'eval-surveys': ['Survey settings', 'Categories and questions', 'Participating departments'],
    'hr-settings': ['Policies', 'Team rules', 'Employee FAQs', 'Appearance'],
  },
  'system-admin': {
    users: ['HR users', 'User access'],
    'sample-new-account': ['Company workspace', 'HR invitation', 'First employees'],
    settings: ['JuanT platform controls'],
  },
}

/** `table` replaces the module's placeholder table with live content, keeping the rest of the page. */
export function WorkspaceSection({ role, section, email, action, table }: { role: Role; section: string; email?: string; action?: ReactNode; table?: ReactNode }) {
  const details = getWorkspaceSection(role, section)
  if (!details) notFound()
  const { title, area, navLabel, hrModule } = details
  const panelTitles = rolePanels[role]?.[section] ?? employeePanels[section] ?? [title]

  return (
    <>
      <PageIntro eyebrow={`${area} / ${navLabel}`} title={title} description={hrModule?.description ?? ''} action={action} />
      {hrModule && (
        <>
          {hrModule.stats.length > 0 && <StatGrid label={`${title} summary`} stats={hrModule.stats.map(({ label }) => ({ label, value: 'Unavailable' }))} />}
          {hrModule.chart && <Panel title={hrModule.chart.title}><Unavailable /></Panel>}
          {table ?? <Panel title={hrModule.table.title} description={hrModule.table.description}>
            <table role="table" className="block w-full table-fixed text-left text-sm @3xl:table">
              <caption className="sr-only">{hrModule.table.title}</caption>
              <thead role="rowgroup" className="block border-b border-[#111111]/15 @3xl:table-header-group">
                <tr role="row" className="grid grid-cols-2 gap-x-3 gap-y-2 p-4 @lg:grid-cols-3 @3xl:table-row">
                  {hrModule.table.columns.map(({ key, label }) => (
                    <th key={key} role="columnheader" scope="col" className="min-w-0 [overflow-wrap:anywhere] @3xl:px-4 @3xl:py-3">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup" className="block @3xl:table-row-group">
                <tr role="row" className="block @3xl:table-row">
                  <td role="cell" colSpan={hrModule.table.columns.length} className="block @3xl:table-cell"><Unavailable /></td>
                </tr>
              </tbody>
            </table>
          </Panel>}
        </>
      )}
      {section === 'profile' ? (
        <Panel title="Account"><p className="break-all p-5 text-sm">{email ?? 'Email unavailable'}</p></Panel>
      ) : (!hrModule || rolePanels[role]?.[section]) && panelTitles.filter((panelTitle) => panelTitle !== hrModule?.table.title).map((panelTitle) => (
        <Panel key={panelTitle} title={panelTitle}><Unavailable /></Panel>
      ))}
    </>
  )
}

function Unavailable() {
  return <p className="p-5 text-sm text-[#111111]/60">Live data is not available yet.</p>
}
