import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { RoleDashboard } from '@/features/workspace/components/role-dashboard'
import { WorkspaceSection } from '@/features/workspace/components/workspace-section'
import { AttendancePage } from '@/features/workspace/components/attendance-page'
import { EmployeeWorkspaceSchedule } from '@/features/employee/components/employee-workspace-schedule'
import { WorkspaceEmployeeRoster } from '@/features/hr/components/workspace-employee-roster'
import { WorkspaceProfile } from '@/features/workspace/components/workspace-profile'
import { UpcomingPayday } from '@/features/workspace/components/upcoming-payday'
import { getWorkspaceSection } from '@/features/workspace/lib/workspace-section'
import { isOrganizationWorkspaceRole } from '@/lib/config/roles'
import { Suspense } from 'react'
import { LeavePage } from '@/features/employee/components/leave-page'
import { NotificationsPage } from '@/features/employee/components/notifications-page'
import { RequestsPage } from '@/features/employee/components/requests-page'
import { EmployeeFilesPage } from '@/features/employee/components/employee-files-page'
import { ReimbursementRequests, RequestApprovals } from '@/features/hr/components/request-approvals'
import { PolicySettingsPage } from '@/features/hr/components/policy-settings-page'
import { ReimbursementSettings } from '@/features/hr/components/reimbursement-settings'
import { DepartmentsPanel } from '@/features/hr/departments/departments-panel'
import { HrListPage } from '@/features/hr/lists/hr-list-page'
import { hrListKeyForSection } from '@/features/hr/lists/config'

type WorkspaceSectionPageProps = {
  params: Promise<{ organizationId: string; role: string; section: string }>
  searchParams: Promise<{ period?: string; page?: string; tab?: string | string[]; status?: string | string[]; q?: string | string[] }>
}

export async function generateMetadata({ params }: WorkspaceSectionPageProps): Promise<Metadata> {
  const { role, section } = await params
  if (!isOrganizationWorkspaceRole(role)) return {}
  const details = getWorkspaceSection(role, section)
  return details ? { title: details.title } : {}
}

export default async function WorkspaceSectionPage({ params, searchParams }: WorkspaceSectionPageProps) {
  const { organizationId, role, section } = await params
  const { user, memberships, platformAdmin } = await getAccountAccess()
  const membership = memberships.find((item) => item.organizationId === organizationId && item.role === role)
  if (!membership) notFound()
  const query = await searchParams
  const listKey = membership.role === 'hr' ? hrListKeyForSection(section) : undefined
  const page = /^\d{1,5}$/.test(query.page ?? '') ? Math.max(1, Number(query.page)) : 1

  return (
    <RoleDashboard role={membership.role} accountId={user.id} email={user.email} organizationId={membership.organizationId} canSwitch={platformAdmin || memberships.length > 1}>
      {section === 'attendance' ? (
        <Suspense fallback={<p role="status" className="p-5">Loading time records…</p>}>
          <AttendancePage organizationId={organizationId} userId={user.id} role={membership.role} />
        </Suspense>
      ) : membership.role === 'employee' && section === 'schedule' ? (
        <EmployeeWorkspaceSchedule organizationId={organizationId} />
      ) : section === 'profile' ? (
        <WorkspaceProfile organizationId={organizationId} email={user.email} role={membership.role} />
      ) : membership.role === 'hr' && section === 'employee-management' ? (
        <WorkspaceEmployeeRoster organizationId={organizationId} page={page} search={typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''} />
      ) : membership.role === 'hr' && section === 'payroll-runs' ? (
        <>
          <WorkspaceSection role="hr" section={section} />
          <UpcomingPayday organizationId={organizationId} />
        </>
      ) : membership.role === 'employee' && (section === 'documents' || section === 'payroll') ? (
        <Suspense fallback={<p role="status" className="p-5">Loading files…</p>}>
          <EmployeeFilesPage organizationId={organizationId} userId={user.id} section={section} />
        </Suspense>
      ) : membership.role === 'employee' && section === 'requests' ? (
        <Suspense key={`${query.period}-${page}`} fallback={<p role="status" className="p-5">Loading requests…</p>}>
          <RequestsPage organizationId={organizationId} userId={user.id} period={query.period === 'all' ? 'all' : '30'} page={page} />
        </Suspense>
      ) : membership.role === 'employee' && section === 'leave' ? (
        <Suspense key={page} fallback={<p role="status" className="p-5">Loading leave history...</p>}>
          <LeavePage organizationId={organizationId} userId={user.id} page={page} />
        </Suspense>
      ) : membership.role === 'employee' && section === 'notifications' ? (
        <Suspense key={page} fallback={<p role="status" className="p-5">Loading notifications...</p>}>
          <NotificationsPage organizationId={organizationId} userId={user.id} page={page} />
        </Suspense>
      ) : membership.role === 'hr' && section === 'loans-reimbursements' ? (
        <>
          <ReimbursementSettings organizationId={organizationId} />
          <Suspense fallback={<p role="status">Loading reimbursement requests...</p>}>
            <ReimbursementRequests organizationId={organizationId} status={typeof query.status === 'string' ? query.status : undefined} page={page} />
          </Suspense>
        </>
      ) : membership.role === 'hr' && section === 'approval-center' ? (
        <Suspense fallback={<p role="status">Loading team requests...</p>}>
          <RequestApprovals organizationId={organizationId} tab={query.tab} status={typeof query.status === 'string' ? query.status : undefined} page={page} />
        </Suspense>
      ) : membership.role === 'hr' && section === 'organization-structure' ? (
        <WorkspaceSection role="hr" section={section} table={
          <Suspense fallback={<p role="status" className="p-5">Loading departments…</p>}>
            <DepartmentsPanel organizationId={organizationId} />
          </Suspense>
        } />
      ) : listKey ? (
        <Suspense key={section} fallback={<p role="status" className="p-5">Loading records…</p>}>
          <HrListPage organizationId={organizationId} section={section} listKey={listKey} />
        </Suspense>
      ) : membership.role === 'hr' && section === 'hr-settings' ? (
        <Suspense fallback={<p role="status" className="p-5">Loading company policies…</p>}>
          <PolicySettingsPage organizationId={organizationId} tab={typeof query.tab === 'string' ? query.tab : undefined} />
        </Suspense>
      ) : <WorkspaceSection role={membership.role} section={section} email={user.email} />}
    </RoleDashboard>
  )
}
