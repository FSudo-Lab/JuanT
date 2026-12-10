import { FileText } from 'lucide-react'
import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { UpcomingPayday } from '@/features/workspace/components/upcoming-payday'
import { getEmployeePayslips } from '@/lib/supabase/employee-downloads'
import { employeeDocumentGroups } from '../lib/download-catalog'
import { EmployeeDownloadButton } from './employee-download-button'

type DownloadFile = { title: string; fileName: string }

function FileList({ organizationId, files, label }: {
  organizationId: string
  files: DownloadFile[]
  label: (file: DownloadFile) => string
}) {
  return (
    <ul className="divide-y divide-[#111111]/15">
      {files.map(file => (
        <li key={file.fileName} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 p-4 @3xl:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <FileText aria-hidden="true" className="size-5 shrink-0 text-[#3159ff]" />
            <p className="min-w-0 font-semibold tabular-nums [overflow-wrap:anywhere]">{file.title}</p>
          </div>
          <EmployeeDownloadButton organizationId={organizationId} fileName={file.fileName} title={label(file)} />
        </li>
      ))}
    </ul>
  )
}

export async function EmployeeFilesPage({ organizationId, userId, section }: {
  organizationId: string
  userId: string
  section: 'documents' | 'payroll'
}) {
  if (section === 'documents') {
    return (
      <>
        <PageIntro eyebrow="My Employment / My Documents" title="My documents" description="Download documents assigned to you." />
        {employeeDocumentGroups.map(group => (
          <Panel key={group.title} title={group.title}>
            <FileList organizationId={organizationId} files={group.files} label={file => file.title} />
          </Panel>
        ))}
      </>
    )
  }

  const payslips = await getEmployeePayslips(organizationId, userId)
  return (
    <>
      <PageIntro eyebrow="My Employment / Payroll & Payslips" title="Payroll & payslips" description="Download your released payslips." />
      <UpcomingPayday organizationId={organizationId} />
      <Panel title="Payslip history" description="Released payslips">
        {payslips === null ? (
          <p role="status" className="p-4 text-sm @3xl:p-6">Payslips could not be loaded. Reload the page to try again.</p>
        ) : payslips.length === 0 ? (
          <p className="p-4 text-sm @3xl:p-6">No released payslips yet.</p>
        ) : (
          <FileList organizationId={organizationId} files={payslips} label={file => `payslip for ${file.title}`} />
        )}
      </Panel>
    </>
  )
}
