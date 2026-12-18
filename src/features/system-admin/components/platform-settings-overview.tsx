import Link from 'next/link'
import { LegalSettings } from '@/features/legal/legal-settings'
import { readLegalDocuments } from '@/features/legal/data'
import { DashboardHeading } from '@/components/dashboard/dashboard-heading'
import { Panel } from '@/components/dashboard/primitives'
import { platformSettingsOverviewTitle } from '@/lib/config/navigation'

const linkClassName = 'inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]'

export async function PlatformSettingsOverview({ hrOrganizationIds, workspaceAccessUnavailable }: {
  hrOrganizationIds: string[]
  workspaceAccessUnavailable: boolean
}) {
  const documents = await readLegalDocuments()
  const [organizationId] = hrOrganizationIds
  const hasMultipleHrWorkspaces = hrOrganizationIds.length > 1

  return (
    <>
      <DashboardHeading
        eyebrow="System / Overview"
        title={platformSettingsOverviewTitle}
        description="Manage platform legal documents and find platform administration and company settings."
      />
      <div className="grid min-w-0 gap-4 @2xl:grid-cols-2">
        <Panel title="Platform administration">
          <div className="space-y-2 p-4 text-sm leading-relaxed @md:p-6">
            <p>System Admin reviews platform access and recorded changes to platform administrator assignments.</p>
            <ul>
              <li><Link href="/account/system-admin/users" className={linkClassName}>View user access</Link></li>
              <li><Link href="/account/system-admin/audit-log" className={linkClassName}>View platform audit log</Link></li>
            </ul>
          </div>
        </Panel>
        <Panel title="Company workspace settings">
          <div className="space-y-2 p-4 text-sm leading-relaxed @md:p-6">
            <p>HR manages company policies, work calendars, and holidays in each company’s HR workspace.</p>
            {hasMultipleHrWorkspaces ? (
              <>
                <p>Select the company’s HR workspace, then open Settings from its sidebar.</p>
                <Link href="/account" className={linkClassName}>Choose an HR workspace</Link>
              </>
            ) : organizationId ? (
              <Link href={`/account/workspaces/${organizationId}/hr/hr-settings`} className={linkClassName}>
                Open HR settings
              </Link>
            ) : (
              <p>
                {workspaceAccessUnavailable
                  ? 'HR workspace access could not be verified. Reload to try again.'
                  : 'Contact the company’s HR team to update its settings.'}
              </p>
            )}
          </div>
        </Panel>
      </div>
      <LegalSettings documents={documents} />
    </>
  )
}
