import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { getReimbursementMinimums } from '@/lib/supabase/reimbursement-settings'
import { ReimbursementMinimumForm } from './reimbursement-minimum-form'

export async function ReimbursementSettings({ organizationId }: { organizationId: string }) {
  const { error, minimums } = await getReimbursementMinimums(organizationId)
  return <>
    <PageIntro eyebrow="Workspace / Payroll & Benefits" title="Loans & Reimbursements" description="Manage your company’s reimbursement policy."
      action={<Link className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#111111]/20 px-4 text-sm font-semibold hover:bg-surface-hover"
        href={`/account/workspaces/${organizationId}/hr/approval-center?tab=reimbursement`}>Review requests <ArrowUpRight aria-hidden="true" className="size-4" /></Link>} />
    <Panel title="Reimbursement minimums" description="Set an optional minimum for each currency. Changes apply across all expense categories for future requests.">
      {error ? <p role="alert" className="p-5 text-sm">Could not load reimbursement settings. Reload to try again.</p> :
        <ReimbursementMinimumForm organizationId={organizationId} minimums={minimums} />}
    </Panel>
  </>
}
