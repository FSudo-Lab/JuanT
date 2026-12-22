'use client'

import { useRef, useState, useTransition, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { Panel, StatusBadge } from '@/components/dashboard/primitives'
import { ConfirmProvider, useConfirm } from '@/components/dashboard/confirm-dialog'
import { ResponsiveTable, TableCellLabel } from '@/components/dashboard/responsive-table'
import { departmentHeadMax, departmentNameMax, type Department, type DepartmentFieldErrors } from './contract'
import { saveDepartmentEntry, setDepartmentStateEntry } from './actions'

type Props = { organizationId: string; departments: Department[] }

export function DepartmentsTable(props: Props) {
  return <ConfirmProvider><DepartmentsTableBody {...props} /></ConfirmProvider>
}

function DepartmentsTableBody({ organizationId, departments }: Props) {
  const confirm = useConfirm()
  const [feedback, setFeedback] = useState<{ tone: 'status' | 'alert'; text: string } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Department | null>(null)
  const [formKey, setFormKey] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [, startChange] = useTransition()

  const openForm = (department: Department | null) => {
    setEditing(department)
    setFormKey((key) => key + 1)
    dialogRef.current?.showModal()
  }

  const changeState = async (department: Department) => {
    const deactivate = department.state === 'Active'
    const ok = await confirm({
      title: (deactivate ? 'Deactivate ' : 'Reactivate ') + department.name + '?',
      description: deactivate
        ? 'It will no longer appear in department dropdowns. Records that already use it keep their department.'
        : 'It will appear in department dropdowns again.',
      confirmLabel: deactivate ? 'Yes, deactivate' : 'Yes, reactivate',
      tone: deactivate ? 'danger' : 'primary',
    })
    if (!ok) return
    setBusyId(department.id)
    startChange(async () => {
      const result = await setDepartmentStateEntry(organizationId, department.id, deactivate ? 'Inactive' : 'Active', department.version)
      setFeedback({ tone: result.success ? 'status' : 'alert', text: result.success ? department.name + ': ' + result.message : result.message })
      setBusyId(null)
    })
  }

  const activeCount = departments.filter((department) => department.state === 'Active').length

  return (
    <>
      <Panel
        title="Departments"
        description={departments.length ? activeCount + ' active of ' + departments.length + ' departments' : 'Set up the departments used across this workspace.'}
        action={
          <button type="button" onClick={() => openForm(null)}
            className="inline-flex min-h-10 items-center justify-center gap-2 bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-action-hover">
            <Plus aria-hidden="true" className="size-4" /> Add department
          </button>
        }
      >
        <p role={feedback?.tone ?? 'status'} aria-live="polite"
          className={feedback ? 'border-b border-[#111111]/15 px-5 py-3 text-sm sm:px-6 ' + (feedback.tone === 'alert' ? 'text-[#c2410c]' : 'text-[#111111]/70') : 'sr-only'}>
          {feedback?.text}
        </p>
        <ResponsiveTable label="Departments">
          <thead role="rowgroup" className="border-b border-[#111111]/15 bg-[#111111]/[0.03] font-mono text-[10px] uppercase tracking-[0.12em] text-[#111111]/50">
            <tr role="row">
              <th role="columnheader" scope="col" className="w-[28%] px-5 py-3 font-bold sm:px-6">Department</th>
              <th role="columnheader" scope="col" className="w-[24%] px-4 py-3 font-bold">Department head</th>
              <th role="columnheader" scope="col" className="w-[13%] px-4 py-3 font-bold">Headcount</th>
              <th role="columnheader" scope="col" className="w-[13%] px-4 py-3 font-bold">Status</th>
              <th role="columnheader" scope="col" className="w-[22%] px-5 py-3 text-right font-bold sm:px-6">Actions</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="divide-y divide-[#111111]/15">
            {departments.map((department) => {
              const busy = busyId === department.id
              const inactive = department.state === 'Inactive'
              return (
                <tr key={department.id} role="row" aria-busy={busy} className={inactive ? 'text-[#111111]/55' : undefined}>
                  <th role="rowheader" scope="row" data-wide className="px-5 py-4 font-semibold sm:px-6">{department.name}</th>
                  <td role="cell" className="px-4 py-4"><TableCellLabel>Department head</TableCellLabel>{department.headName ?? '—'}</td>
                  <td role="cell" className="px-4 py-4 tabular-nums"><TableCellLabel>Headcount</TableCellLabel>{department.headcount ?? '—'}</td>
                  <td role="cell" className="px-4 py-4"><TableCellLabel>Status</TableCellLabel>
                    <StatusBadge tone={inactive ? 'neutral' : 'blue'}>{department.state}</StatusBadge>
                  </td>
                  <td role="cell" data-wide className="px-5 py-4 sm:px-6">
                    <TableCellLabel>Actions</TableCellLabel>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button type="button" disabled={busyId !== null} onClick={() => openForm(department)} aria-label={'Edit ' + department.name}
                        className="min-h-9 border border-[#111111]/20 px-3 py-1.5 text-xs font-semibold text-[#111111]/80 transition-colors hover:border-[#111111] disabled:opacity-50">
                        Edit
                      </button>
                      <button type="button" disabled={busyId !== null} onClick={() => changeState(department)}
                        aria-label={(inactive ? 'Reactivate ' : 'Deactivate ') + department.name}
                        className={'min-h-9 px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ' + (inactive ? 'bg-[#3159ff] text-white hover:bg-action-hover' : 'border border-[#c2410c]/40 text-[#c2410c] hover:border-[#c2410c]')}>
                        {busy ? 'Saving…' : inactive ? 'Reactivate' : 'Deactivate'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {departments.length === 0 && (
              <tr role="row">
                <td role="cell" colSpan={5} className="px-6 py-12 text-center text-sm text-[#111111]/50">
                  No departments yet. Use Add department to create the first one.
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </Panel>

      <dialog ref={dialogRef} aria-labelledby="department-form-title"
        className="m-auto max-h-[92dvh] w-[min(92vw,30rem)] border border-[#111111]/15 bg-[#f6f6f3] p-0 text-[#111111] backdrop:bg-[#111111]/50">
        <DepartmentForm
          key={formKey}
          organizationId={organizationId}
          department={editing}
          confirm={confirm}
          onClose={() => dialogRef.current?.close()}
          onSaved={(text) => {
            dialogRef.current?.close()
            setFeedback({ tone: 'status', text })
          }}
        />
      </dialog>
    </>
  )
}

function DepartmentForm({ organizationId, department, confirm, onClose, onSaved }: {
  organizationId: string
  department: Department | null
  confirm: ReturnType<typeof useConfirm>
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [errors, setErrors] = useState<DepartmentFieldErrors>({})
  const [message, setMessage] = useState('')
  const [pending, startSave] = useTransition()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (department) {
      const ok = await confirm({
        title: 'Save changes to ' + department.name + '?',
        description: 'The new details will show wherever this department is listed.',
        confirmLabel: 'Yes, save changes',
      })
      if (!ok) return
    }
    startSave(async () => {
      const result = await saveDepartmentEntry(organizationId, department?.id ?? null, department?.version ?? null, data)
      if (result.success) return onSaved(result.message)
      setErrors(result.errors ?? {})
      setMessage(result.message)
    })
  }

  const field = (name: keyof DepartmentFieldErrors) => ({
    id: 'department-' + name,
    name,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? 'department-' + name + '-error' : undefined,
    className: 'h-10 w-full border bg-white px-3 text-sm outline-none focus:border-[#3159ff] ' + (errors[name] ? 'border-[#c2410c]' : 'border-[#111111]/15'),
  })
  const label = 'font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/60'
  const error = (name: keyof DepartmentFieldErrors) => errors[name] && <p id={'department-' + name + '-error'} className="text-xs text-[#c2410c]">{errors[name]}</p>

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex items-center justify-between border-b border-[#111111]/15 p-5">
        <h2 id="department-form-title" className="text-xl font-semibold tracking-[-0.04em]">{department ? 'Edit department' : 'Add department'}</h2>
        <button type="button" onClick={onClose} className="p-1 text-[#111111]/60 hover:text-[#111111]">
          <X aria-hidden="true" className="size-4" /><span className="sr-only">Close</span>
        </button>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="department-name" className={label}>Name *</label>
          <input {...field('name')} required maxLength={departmentNameMax} autoComplete="off" defaultValue={department?.name ?? ''} />
          {error('name')}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="department-headName" className={label}>Department head</label>
          <input {...field('headName')} maxLength={departmentHeadMax} autoComplete="off" defaultValue={department?.headName ?? ''} />
          {error('headName')}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="department-headcount" className={label}>Headcount</label>
          <input {...field('headcount')} type="number" min={0} step={1} inputMode="numeric" defaultValue={department?.headcount ?? ''} />
          {error('headcount')}
        </div>
        {message && <p role="alert" className="text-sm text-[#c2410c]">{message}</p>}
      </div>
      <div className="flex justify-end gap-2 border-t border-[#111111]/15 p-5">
        <button type="button" onClick={onClose} className="min-h-10 border border-[#111111]/20 px-4 py-2.5 text-sm font-semibold hover:border-[#111111]">Cancel</button>
        <button type="submit" disabled={pending} className="min-h-10 bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-60">
          {pending ? 'Saving…' : department ? 'Save changes' : 'Add department'}
        </button>
      </div>
    </form>
  )
}
