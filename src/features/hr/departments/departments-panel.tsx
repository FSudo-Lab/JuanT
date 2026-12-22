import { Panel } from '@/components/dashboard/primitives'
import { listDepartments } from '@/lib/supabase/departments'
import { DepartmentsTable } from './departments-table'

export async function DepartmentsPanel({ organizationId }: { organizationId: string }) {
  const departments = await listDepartments(organizationId)
  if (!departments) {
    return (
      <Panel title="Departments">
        <p role="alert" className="p-5 text-sm text-[#111111]/70 sm:p-6">
          Departments could not be loaded. Refresh the page to try again. If this continues, ask your administrator to confirm the J-53 database setup is applied.
        </p>
      </Panel>
    )
  }
  return <DepartmentsTable organizationId={organizationId} departments={departments} />
}
