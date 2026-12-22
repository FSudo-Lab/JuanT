import { PageIntro, Panel, StatGrid } from '@/components/dashboard/primitives'
import { HrModuleChart } from '@/features/hr/components/hr-module-chart'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'
import { workspaceDate } from '@/features/workspace/lib/workspace-calendar'
import { listHrListItems } from '@/lib/supabase/hr-lists'
import { listDepartments } from '@/lib/supabase/departments'
import { hrListConfigs, type HrListKey } from './config'
import type { HrListItem } from './contract'
import { formatDays, recruitmentInsights } from './recruitment-insights'
import { onboardingInsights } from './onboarding-contract'
import { HrListTable, type HrListTableDepartment } from './hr-list-table'

export async function HrListPage({ organizationId, section, listKey }: { organizationId: string; section: string; listKey: HrListKey }) {
  const config = hrListConfigs[listKey]
  const details = getWorkspaceSection('hr', section)
  const usesDepartments = config.add.fields.some((field) => field.type === 'department')
  const [result, departments] = await Promise.all([
    listHrListItems(organizationId, listKey),
    usesDepartments ? listDepartments(organizationId) : Promise.resolve(null),
  ])
  // Every department names saved rows (inactive ones too); only active ones appear in the Add form.
  const departmentList: HrListTableDepartment[] | undefined = departments?.map(({ id, name, state }) => ({ id, name, active: state === 'Active' }))

  return (
    <>
      <PageIntro
        eyebrow={(details?.area ?? 'Workspace') + ' / ' + (details?.navLabel ?? details?.title ?? config.title)}
        title={details?.title ?? config.title}
        description={config.description}
      />
      {result && config.insights === 'recruitment' && <RecruitmentInsights items={result.items} />}
      {result && config.insights === 'onboarding' && <OnboardingInsights items={result.items} />}
      {result ? (
        <HrListTable
          organizationId={organizationId}
          listKey={listKey}
          items={result.items}
          truncated={result.truncated}
          departments={departmentList}
          departmentsUnavailable={usesDepartments && !departments}
        />
      ) : (
        <Panel title={config.title}>
          <p role="alert" className="p-5 text-sm text-[#111111]/70 sm:p-6">
            These records could not be loaded. Refresh the page to try again. If this continues, ask your administrator to confirm the J-52 database setup is applied.
          </p>
        </Panel>
      )}
    </>
  )
}

function RecruitmentInsights({ items }: { items: HrListItem[] }) {
  const insight = recruitmentInsights(items, workspaceDate(), (timestamp) => workspaceDate(new Date(timestamp)))
  return (
    <>
      <StatGrid label="Recruitment summary" stats={[
        { label: 'New this week', value: String(insight.newThisWeek).padStart(2, '0'), hint: 'Applied in the last 7 days' },
        { label: 'Active candidates', value: String(insight.active).padStart(2, '0'), hint: 'Not yet hired or rejected' },
        { label: 'In interview', value: String(insight.inInterview).padStart(2, '0') },
        {
          label: 'Time to hire',
          value: formatDays(insight.averageDaysToHire),
          hint: insight.hiredCount ? 'Average from applied date, ' + insight.hiredCount + ' hired' : 'Average from applied date to hired',
        },
      ]} />
      <HrModuleChart chart={{ title: 'Pipeline', description: 'Candidates per stage', unit: 'candidates', data: insight.pipeline }} />
    </>
  )
}

function OnboardingInsights({ items }: { items: HrListItem[] }) {
  const insight = onboardingInsights(items, workspaceDate(), (timestamp) => workspaceDate(new Date(timestamp)))
  const average = insight.averageDaysToComplete
  return (
    <StatGrid label="Onboarding summary" stats={[
      { label: 'In onboarding', value: String(insight.inOnboarding).padStart(2, '0'), hint: 'Not started or in progress' },
      { label: 'Completed this month', value: String(insight.completedThisMonth).padStart(2, '0') },
      {
        label: 'Average days to complete',
        value: average === null ? 'No completions yet' : formatDays(average),
        hint: insight.completedCount ? 'From entering Onboarding, ' + insight.completedCount + ' completed' : 'From entering Onboarding to Completed',
      },
      { label: 'New this month', value: String(insight.newThisMonth).padStart(2, '0'), hint: 'Entered Onboarding this month' },
    ]} />
  )
}
