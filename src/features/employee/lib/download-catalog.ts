export const employeeDocumentGroups = [
  {
    title: 'Employment',
    files: [
      { title: 'Employment contract', fileName: 'employment-contract.pdf' },
      { title: 'Job description', fileName: 'job-description.pdf' },
      { title: 'Certificate of Employment', fileName: 'certificate-of-employment.pdf' },
    ],
  },
  {
    title: 'Tax & government',
    files: [
      { title: 'BIR Form 2316', fileName: 'bir-form-2316.pdf' },
      { title: 'SSS E-1 form', fileName: 'sss-e-1-form.pdf' },
      { title: 'PhilHealth MDR', fileName: 'philhealth-mdr.pdf' },
    ],
  },
  {
    title: 'Policies',
    files: [
      { title: 'Employee handbook', fileName: 'employee-handbook.pdf' },
      { title: 'Data privacy policy', fileName: 'data-privacy-policy.pdf' },
    ],
  },
]

const payslipFileName = /^payslip-(\d{4}-\d{2}-\d{2})_to_(\d{4}-\d{2}-\d{2})\.pdf$/
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' })

function calendarDate(input: string) {
  const date = new Date(`${input}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === input ? date : null
}

export function payslipPeriod(fileName: string) {
  const match = payslipFileName.exec(fileName)
  if (!match) return null
  const start = calendarDate(match[1])
  const end = calendarDate(match[2])
  if (!start || !end || start > end) return null
  return `${dateFormat.format(start)} – ${dateFormat.format(end)}`
}

export function getEmployeeDownloadFolder(fileName: string) {
  if (employeeDocumentGroups.some(group => group.files.some(file => file.fileName === fileName))) {
    return 'documents'
  }
  return payslipPeriod(fileName) ? 'released-payslips' : null
}
