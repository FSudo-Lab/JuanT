import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'
import { listHrListItems } from '@/lib/supabase/hr-lists'
import { hrListConfigs, type HrListKey } from './config'
import { HrListTable } from './hr-list-table'

export async function HrListPage({ organizationId, section, listKey }: { organizationId: string; section: string; listKey: HrListKey }) {
  const config = hrListConfigs[listKey]
  const details = getWorkspaceSection('hr', section)
  const result = await listHrListItems(organizationId, listKey)

  return (
    <>
      <PageIntro
        eyebrow={(details?.area ?? 'Workspace') + ' / ' + (details?.navLabel ?? details?.title ?? config.title)}
        title={details?.title ?? config.title}
        description={config.description}
      />
      {result ? (
        <HrListTable organizationId={organizationId} listKey={listKey} items={result.items} truncated={result.truncated} />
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
