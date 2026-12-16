import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { getReimbursementMinimums } from '@/lib/supabase/reimbursement-settings'
import { ReimbursementMinimumForm } from './reimbursement-minimum-form'

export async function ReimbursementSettings({ organizationId }: { organizationId: string }) {
  const { error, minimums } = await getReimbursementMinimums(organizationId)
  return <>
    <PageIntro eyebrow="Workspace / Payroll & Benefits" title="Loans & Reimbursements" description="Manage reimbursement policy and review employee requests." />
    <Panel title="Reimbursement minimums" description="Set an optional minimum for each currency. Changes apply across all expense categories for future requests.">
      {error ? <p role="alert" className="p-5 text-sm">Could not load reimbursement settings. Reload to try again.</p> :
        <ReimbursementMinimumForm organizationId={organizationId} minimums={minimums} />}
    </Panel>
  </>
}
