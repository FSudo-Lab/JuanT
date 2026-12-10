import { Panel } from '@/components/dashboard/primitives'
import { getNextWorkspacePayDate } from '@/lib/supabase/workspace-calendar'
import { formatWorkspaceDate, workspaceDate } from '../lib/workspace-calendar'

export async function UpcomingPayday({ organizationId }: { organizationId: string }) {
  const result = await getNextWorkspacePayDate(organizationId, workspaceDate())
  return (
    <Panel title="Next pay date" description="Company payroll schedule · Asia/Manila">
      <div className="p-4 @lg:p-6">
        {result.date ? <time dateTime={result.date} className="text-xl font-semibold tabular-nums">{formatWorkspaceDate(result.date)}</time>
          : <p className="text-sm" role="status">{result.error ? 'The pay schedule could not be loaded.' : 'No upcoming pay date is scheduled.'}</p>}
      </div>
    </Panel>
  )
}
