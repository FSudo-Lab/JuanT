import { notFound } from 'next/navigation'
import { PageIntro, Panel, StatGrid } from '@/components/dashboard/primitives'
import { getHrModule } from '@/lib/demo/hr-modules'
import { employeeNavigation, hrNavigation, systemAdminNavigation, type Role } from '@/lib/config/navigation'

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
    'approval-center': ['All requests', 'Attendance', 'Leave', 'Overtime & holiday work'],
    'employee-management': ['Team roster', 'Individual schedules & permissions'],
    '201-files': ['Employee files', 'Document requirements'],
    evaluations: ['Employee ratings', 'Peer review responses'],
    'eval-surveys': ['Survey settings', 'Categories and questions', 'Participating departments'],
    'hr-settings': ['Policies', 'Team rules', 'Employee FAQs', 'Appearance'],
  },
  'system-admin': {
    users: ['HR users', 'User access'],
    'sample-new-account': ['Company workspace', 'HR invitation', 'First employees'],
    'audit-log': ['Workspace controls', 'Audit events'],
    settings: ['JuanT platform controls'],
  },
}

const navigationByRole = { employee: employeeNavigation, hr: hrNavigation, 'system-admin': systemAdminNavigation }
const directSections: Partial<Record<Role, Record<string, { title: string; group: string }>>> = {
  hr: { profile: { title: 'My Profile', group: 'Workspace' }, settings: { title: 'Settings', group: 'Support' } },
  'system-admin': {
    attendance: { title: 'Time In', group: 'Workspace' },
    'ask-juan': { title: 'Ask Juan', group: 'Support' },
  },
}

export function WorkspaceSection({ role, section, email }: { role: Role; section: string; email?: string }) {
  const path = `/demo/dashboard/${role}/${section}`
  const group = navigationByRole[role].find((item) => item.items.some(({ href }) => href === path))
  const navItem = group?.items.find(({ href }) => href === path)
  const hrModule = role === 'hr' ? getHrModule(section) : undefined
  const directSection = directSections[role]?.[section]
  if (!navItem && !hrModule && !directSection) notFound()

  const title = hrModule?.title ?? navItem?.label ?? directSection?.title ?? section
  const area = hrModule?.group ?? group?.heading ?? directSection?.group ?? 'Workspace'
  const panelTitles = rolePanels[role]?.[section] ?? employeePanels[section] ?? [title]

  return (
    <>
      <PageIntro eyebrow={`${area} / ${navItem?.label ?? title}`} title={title} description={hrModule?.description ?? ''} />
      {hrModule && (
        <>
          {hrModule.stats.length > 0 && <StatGrid label={`${title} summary`} stats={hrModule.stats.map(({ label }) => ({ label, value: 'Unavailable' }))} />}
          {hrModule.chart && <Panel title={hrModule.chart.title}><Unavailable /></Panel>}
          <Panel title={hrModule.table.title} description={hrModule.table.description}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#111111]/15">
                  <tr>{hrModule.table.columns.map(({ key, label }) => <th key={key} scope="col" className="whitespace-nowrap px-5 py-3">{label}</th>)}</tr>
                </thead>
                <tbody><tr><td colSpan={hrModule.table.columns.length}><Unavailable /></td></tr></tbody>
              </table>
            </div>
          </Panel>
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
