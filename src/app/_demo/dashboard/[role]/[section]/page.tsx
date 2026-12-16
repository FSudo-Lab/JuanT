import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageIntro, Panel, StatGrid } from '@/components/dashboard/primitives'
import { ApprovalCenter } from '@/features/hr/components/approval-center'
import { EmployeeFilesView } from '@/features/hr/components/employee-files-view'
import { EvalSurveyEditor } from '@/features/hr/components/eval-survey-editor'
import { EvaluationsView } from '@/features/hr/components/evaluations-view'
import { FaqEditor } from '@/features/hr/components/faq-editor'
import { HrAppearanceSettings } from '@/features/hr/components/hr-appearance-settings'
import { SettingsTabs } from '@/features/hr/components/settings-tabs'
import { HrModuleChart } from '@/features/hr/components/hr-module-chart'
import { HrModuleView } from '@/features/hr/components/hr-module-view'
import { ManagerSettingsForm } from '@/features/hr/components/manager-settings-form'
import { TeamOverview } from '@/features/hr/components/team-overview'
import { HrUserAccess } from '@/features/system-admin/components/hr-user-access'
import { SampleAccountSetup } from '@/features/system-admin/components/sample-account-setup'
import { getHrModule, hrModules } from '@/lib/demo/hr-modules'

type Params = Promise<{ role: string; section: string }>

const hrApprovalTabs = [
  { id: 'approval-center', label: 'All requests' },
  { id: 'attendance-management', label: 'Attendance' },
  { id: 'leave-management', label: 'Leave' },
  { id: 'overtime', label: 'Overtime & holiday work' },
]

const systemAdminSections = {
  users: { title: 'User access', description: 'Review workspace users and the roles assigned to them.' },
  'audit-log': { title: 'Audit log', description: 'Review recent access and permission changes across the workspace.' },
  'sample-new-account': { title: 'Sample new account', description: 'Prepare a company workspace, invite HR, and add the first employees before launch.' },
}

export function generateStaticParams() {
  return [
    ...hrModules.map((module) => ({ role: 'hr', section: module.slug })),
    ...Object.keys(systemAdminSections).map((section) => ({ role: 'system-admin', section })),
  ]
}

const shortSectionTitles: Record<string, string> = {
  'approval-center': 'Approvals',
  'employee-management': 'Employees',
  'organization-structure': 'Org chart',
  '201-files': '201 files',
  'company-documents': 'Documents',
  'attendance-management': 'Attendance',
  'schedules-shifts': 'Schedules',
  'leave-management': 'Leave',
  overtime: 'Overtime',
  'loans-reimbursements': 'Loans & claims',
  'government-contributions': 'Tax & benefits',
  offboarding: 'Offboarding',
  'reports-analytics': 'Reports',
  'sample-new-account': 'Sample account',
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { role, section } = await params
  const hrModule = getHrModule(section)
  const sectionTitle = hrModule?.label ?? systemAdminSections[section as keyof typeof systemAdminSections]?.title
  const roleLabel = role === 'system-admin' ? 'Admin' : 'HR'
  return { title: shortSectionTitles[section] ?? sectionTitle ?? roleLabel }
}

export default async function HrSectionPage({ params }: { params: Params }) {
  const { role, section } = await params
  if (role === 'hr' && section === 'employee-management') {
    return (
      <>
        <PageIntro
          eyebrow="People Management / Employee Management"
          title="Employee management"
          description="Everyone in the workspace in one place. Search by department or position, customize each person's schedule, and control what they can access."
        />
        <TeamOverview canGrantPower={role === 'hr'} />
      </>
    )
  }
  if (role === 'hr' && section === 'hr-settings') {
    const policies = getHrModule('hr-settings')
    return (
      <>
        <PageIntro eyebrow="Insights & System / Settings" title="Settings" description="Company policies, team rules, and the FAQs employees see — all in one place." />
        <SettingsTabs
          tabs={[
            { id: 'policies', label: 'Policies', content: policies ? <HrModuleView module={policies} /> : null },
            { id: 'team-rules', label: 'Team rules', content: <ManagerSettingsForm /> },
            { id: 'faqs', label: 'Employee FAQs', content: <FaqEditor /> },
            { id: 'appearance', label: 'Appearance', content: <HrAppearanceSettings /> },
          ]}
        />
      </>
    )
  }
  if (role === 'hr' && section === 'evaluations') {
    return (
      <>
        <PageIntro eyebrow="Employee Development / Evaluations" title="Evaluations" description="See how co-workers in the same department rated each employee. Open a record to view every rating and rationale." />
        <EvaluationsView />
      </>
    )
  }
  if (role === 'hr' && section === 'eval-surveys') {
    return (
      <>
        <PageIntro eyebrow="Employee Development / Eval Surveys" title="Eval surveys" description="Set up the categories and questions employees answer about their co-workers, open the survey, and choose which departments take part." />
        <EvalSurveyEditor />
      </>
    )
  }
  const customSection = role === 'system-admin' ? systemAdminSections[section as keyof typeof systemAdminSections] : undefined
  if (customSection) {
    if (role === 'system-admin' && section === 'users') {
      return (
        <>
          <PageIntro eyebrow="System / User access" title={customSection.title} description="Invite HR users and review how many employees each one manages." />
          <HrUserAccess />
        </>
      )
    }
    if (role === 'system-admin' && section === 'sample-new-account') {
      return <SampleAccountSetup />
    }
    return (
      <>
        <PageIntro eyebrow={`System / ${customSection.title}`} title={customSection.title} description={customSection.description} />
        <Panel title="Workspace controls" description="This workspace view is ready for your team data and permissions.">
          <div className="p-5 text-sm text-[#111111]/60 sm:p-6">Your current access allows you to review and manage this area from the JuanT workspace.</div>
        </Panel>
      </>
    )
  }
  if (role === 'hr' && section === 'approval-center') {
    const tabs = hrApprovalTabs.flatMap(({ id, label }) => {
      const module = getHrModule(id)
      return module ? [{ id, label, module }] : []
    })
    return (
      <>
        <PageIntro eyebrow="Workspace / Approval Center" title="Approval center" description="Every request waiting on HR, grouped by type. Review attendance, leave, and overtime without leaving the page." />
        <ApprovalCenter tabs={tabs} />
      </>
    )
  }
  const hrModule = role === 'hr' ? getHrModule(section) : undefined
  if (!hrModule) notFound()

  if (section === '201-files') {
    return (
      <>
        <PageIntro eyebrow={`${hrModule.group} / ${hrModule.label}`} title={hrModule.title} description={hrModule.description} />
        <EmployeeFilesView />
      </>
    )
  }

  return (
    <>
      <PageIntro eyebrow={`${hrModule.group} / ${hrModule.label}`} title={hrModule.title} description={hrModule.description} />
      <StatGrid stats={hrModule.stats} label={`${hrModule.label} summary`} />
      {hrModule.chart && <HrModuleChart chart={hrModule.chart} />}
      <HrModuleView key={hrModule.slug} module={hrModule} />
    </>
  )
}
