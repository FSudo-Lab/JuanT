import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { getWorkspaceEmployee } from '@/lib/supabase/workspace-staff'

export async function WorkspaceProfile({ organizationId, email, role }: {
  organizationId: string; email?: string; role: 'employee' | 'hr'
}) {
  const { employee, error } = await getWorkspaceEmployee(organizationId)
  const fields = [
    ['Employee ID', employee?.employee_number],
    ['Workspace role', employee?.workspace_role ?? (role === 'hr' ? 'HR' : 'Employee')],
    ['Position', employee?.position],
    ['Department', employee?.department],
    ['Manager', employee?.manager],
    ['Employment type', employee?.employment_type],
  ]

  return (
    <>
      <PageIntro eyebrow="My Employment / My Profile" title={employee?.full_name ?? 'My profile'} description="Your company employment record." />
      <Panel title="Employment details">
        {error && <p role="status" className="p-4 text-sm">Employment details could not be loaded. Ask HR to verify workspace setup.</p>}
        <dl className="grid @md:grid-cols-2">
          {[['Work email', email], ...fields].map(([label, value]) => (
            <div key={label} className="min-w-0 border-b border-[#111111]/15 p-4 last:border-b-0 @md:p-5">
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#111111]/60">{label}</dt>
              <dd className="mt-1 font-semibold [overflow-wrap:anywhere]">{value || 'Not recorded'}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </>
  )
}
