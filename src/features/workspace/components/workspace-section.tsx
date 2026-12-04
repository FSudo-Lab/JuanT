import { notFound } from 'next/navigation'
import { PageIntro, Panel, StatGrid } from '@/components/dashboard/primitives'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'
import type { Role } from '@/lib/config/navigation'
import { SettingsTabs } from '@/features/hr/components/settings-tabs'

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
    settings: ['JuanT platform controls'],
  },
}

export function WorkspaceSection({ role, section, email, tab }: { role: Role; section: string; email?: string; tab?: string }) {
  const details = getWorkspaceSection(role, section)
  if (!details) notFound()
  const { title, area, navLabel, hrModule } = details
  const panelTitles = rolePanels[role]?.[section] ?? employeePanels[section] ?? [title]

  if (role === 'hr' && section === 'approval-center') {
    const tabs = [
      { id: 'all', label: 'All requests' },
      { id: 'attendance', label: 'Attendance' },
      { id: 'leave', label: 'Leave' },
      { id: 'overtime', label: 'Overtime & holiday work' },
    ]
    const activeTab = tabs.find((item) => item.id === tab)?.id ?? 'all'

    return <>
      <PageIntro eyebrow={`${area} / ${navLabel}`} title={title} description="Review team requests." />
      <p className="text-sm text-[#111111]/60">Scope: all team members in this workspace, all dates. Live data is not available yet.</p>
      <SettingsTabs key={activeTab} initialTab={activeTab} label="Approval categories" tabs={tabs.map(({ id, label }) => ({
        id,
        label,
        content: <Panel title={label}><Unavailable /></Panel>,
      }))} />
    </>
  }

  return (
    <>
      <PageIntro eyebrow={`${area} / ${navLabel}`} title={title} description={hrModule?.description ?? ''} />
      {hrModule && (
        <>
          {hrModule.stats.length > 0 && <StatGrid label={`${title} summary`} stats={hrModule.stats.map(({ label }) => ({ label, value: 'Unavailable' }))} />}
          {hrModule.chart && <Panel title={hrModule.chart.title}><Unavailable /></Panel>}
          <Panel title={hrModule.table.title} description={hrModule.table.description}>
            <div className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3159ff]" role="region" aria-label={hrModule.table.title} tabIndex={0}>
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
