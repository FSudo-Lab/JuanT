'use client'

import { useMemo, useRef, useState, useTransition, type FormEvent } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { Panel, StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { ConfirmProvider, useConfirm } from '@/components/dashboard/confirm-dialog'
import { ResponsiveTable, TableCellLabel } from '@/components/dashboard/responsive-table'
import { hrListConfigs, type HrListKey, type HrListMove } from './config'
import { displayHrListValue, hrListSearchText, movesForStatus, type FieldErrors, type HrListItem } from './contract'
import { addHrListEntry, moveHrListEntry } from './actions'
import { CompleteOnboardingDialog } from './complete-onboarding-dialog'

export type HrListTableDepartment = { id: string; name: string; active: boolean }
type Props = {
  organizationId: string
  listKey: HrListKey
  items: HrListItem[]
  truncated: boolean
  /** All workspace departments for pages with a department field; only active ones are offered in the Add form. */
  departments?: HrListTableDepartment[]
  departmentsUnavailable?: boolean
}

export function HrListTable(props: Props) {
  return <ConfirmProvider><HrListTableBody {...props} /></ConfirmProvider>
}

function HrListTableBody({ organizationId, listKey, items, truncated, departments, departmentsUnavailable }: Props) {
  const config = hrListConfigs[listKey]
  const confirm = useConfirm()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [feedback, setFeedback] = useState<{ tone: 'status' | 'alert'; text: string } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [completing, setCompleting] = useState<HrListItem | null>(null)
  const [, startMove] = useTransition()

  // Show every configured status, plus any saved status no longer in the settings.
  const statuses = useMemo(
    () => ['All', ...new Set([...config.statuses, ...items.map((item) => item.status)])],
    [config.statuses, items],
  )
  const counts = useMemo(() => items.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1
    return acc
  }, {}), [items])

  const departmentNames = useMemo(() => new Map((departments ?? []).map((department) => [department.id, department.name])), [departments])
  const show = (item: HrListItem, key: string) => displayHrListValue(config, key, item.fields, departmentNames)
  const needle = query.trim().toLowerCase()
  const visible = items.filter((item) => (statusFilter === 'All' || item.status === statusFilter)
    && (!needle || hrListSearchText(config, item, departmentNames).includes(needle)))
  const firstColumn = config.columns[0]
  const nameOf = (item: HrListItem) => item.fields[firstColumn.key] || 'this record'

  const runMove = async (item: HrListItem, move: HrListMove) => {
    // J-55: Complete opens the employee details form, which is its own confirmation step.
    if (move.opens === 'complete-onboarding') {
      setCompleting(item)
      return
    }
    const ok = await confirm({
      title: 'Change ' + nameOf(item) + ' to ' + move.to + '?',
      description: move.label + ' will change the status from ' + item.status + ' to ' + move.to + '.',
      confirmLabel: 'Yes, ' + move.label.toLowerCase(),
      tone: move.variant === 'danger' ? 'danger' : 'primary',
    })
    if (!ok) return
    setBusyId(item.id)
    startMove(async () => {
      const result = await moveHrListEntry(organizationId, listKey, item.id, item.status, move.to)
      setFeedback({ tone: result.success ? 'status' : 'alert', text: (result.success ? nameOf(item) + ' – ' : '') + result.message })
      setBusyId(null)
    })
  }

  return (
    <>
      <Panel
        title={config.title}
        description={config.description}
        action={config.add.enabled && <AddRecord organizationId={organizationId} listKey={listKey} departments={departments} departmentsUnavailable={departmentsUnavailable} onSaved={(text) => {
          setStatusFilter('All')
          setFeedback({ tone: 'status', text })
        }} />}
      >
        <div className="flex flex-col gap-4 border-b border-[#111111]/15 p-5 @2xl:flex-row @2xl:items-center @2xl:justify-between sm:p-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {statuses.map((status) => {
              const active = statusFilter === status
              return (
                <button key={status} type="button" aria-pressed={active} onClick={() => setStatusFilter(status)}
                  className={'inline-flex min-h-9 items-center gap-2 border px-3 py-1.5 text-xs font-semibold transition-colors ' + (active ? 'border-[#111111] bg-[#111111] text-[#f6f6f3]' : 'border-[#111111]/15 text-[#111111]/70 hover:border-[#3159ff] hover:text-[#3159ff]')}>
                  {status}
                  <span className={'font-mono text-[10px] ' + (active ? 'text-white/60' : 'text-[#111111]/40')}>{status === 'All' ? items.length : counts[status] ?? 0}</span>
                </button>
              )
            })}
          </div>
          <label className="relative block @2xl:w-64">
            <span className="sr-only">Search {config.title}</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#111111]/40" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search…"
              className="h-10 w-full border border-[#111111]/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#3159ff]" />
          </label>
        </div>

        <p role={feedback?.tone ?? 'status'} aria-live="polite" className={feedback ? 'border-b border-[#111111]/15 px-5 py-3 text-sm sm:px-6 ' + (feedback.tone === 'alert' ? 'text-[#c2410c]' : 'text-[#111111]/70') : 'sr-only'}>
          {feedback?.text}
        </p>

        <ResponsiveTable label={config.title}>
          <thead role="rowgroup" className="border-b border-[#111111]/15 bg-[#111111]/[0.03] font-mono text-[10px] uppercase tracking-[0.12em] text-[#111111]/50">
            <tr role="row">
              {config.columns.map((column, index) => (
                <th key={column.key} role="columnheader" scope="col" className={'py-3 font-bold ' + (index === 0 ? 'px-5 sm:px-6' : 'px-4')}>{column.label}</th>
              ))}
              <th role="columnheader" scope="col" className="px-4 py-3 font-bold">Status</th>
              <th role="columnheader" scope="col" className="px-5 py-3 text-right font-bold sm:px-6">Actions</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="divide-y divide-[#111111]/15">
            {visible.map((item) => {
              const moves = movesForStatus(config, item.status)
              const busy = busyId === item.id
              return (
                <tr key={item.id} role="row" aria-busy={busy}>
                  {config.columns.map((column, index) => index === 0 ? (
                    <th key={column.key} role="rowheader" scope="row" data-wide className="px-5 py-4 font-semibold sm:px-6">{show(item, column.key)}</th>
                  ) : (
                    <td key={column.key} role="cell" className="px-4 py-4 text-[#111111]/70"><TableCellLabel>{column.label}</TableCellLabel>{show(item, column.key)}</td>
                  ))}
                  <td role="cell" className="px-4 py-4"><TableCellLabel>Status</TableCellLabel><StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge></td>
                  <td role="cell" data-wide className="px-5 py-4 sm:px-6">
                    <TableCellLabel>Actions</TableCellLabel>
                    <div className="flex flex-wrap justify-end gap-2">
                      {moves.length === 0 && <span className="text-xs text-[#111111]/40">No actions</span>}
                      {moves.map((move) => (
                        <button key={move.label} type="button" disabled={busyId !== null} onClick={() => runMove(item, move)}
                          aria-label={move.label + ' – ' + nameOf(item)}
                          className={'min-h-9 whitespace-nowrap px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ' + (move.variant === 'primary' ? 'bg-[#3159ff] text-white hover:bg-action-hover' : move.variant === 'danger' ? 'border border-[#c2410c]/40 text-[#c2410c] hover:border-[#c2410c]' : 'border border-[#111111]/20 text-[#111111]/70 hover:border-[#111111] hover:text-[#111111]')}>
                          {busy ? 'Saving…' : move.label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              )
            })}
            {visible.length === 0 && (
              <tr role="row">
                <td role="cell" colSpan={config.columns.length + 2} className="px-6 py-12 text-center text-sm text-[#111111]/50">
                  {items.length === 0 ? (config.add.enabled ? 'No records yet. Use ' + config.add.label + ' to add the first one.' : 'No records yet.') : 'No records match your filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
        {truncated && <p className="border-t border-[#111111]/15 px-5 py-3 text-xs text-[#111111]/60 sm:px-6">Showing the 500 most recent records.</p>}
      </Panel>
      {completing && (
        <CompleteOnboardingDialog
          organizationId={organizationId}
          item={completing}
          departmentName={show(completing, 'department')}
          onClose={() => setCompleting(null)}
          onDone={(result) => setFeedback(result)}
        />
      )}
    </>
  )
}

function AddRecord({ organizationId, listKey, departments, departmentsUnavailable, onSaved }: {
  organizationId: string
  listKey: HrListKey
  departments?: HrListTableDepartment[]
  departmentsUnavailable?: boolean
  onSaved: (message: string) => void
}) {
  const config = hrListConfigs[listKey]
  const dialogRef = useRef<HTMLDialogElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const [submissionId, setSubmissionId] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [pending, startSave] = useTransition()
  // Selects with an Others option reveal their text field when Others is chosen.
  const [selected, setSelected] = useState<Record<string, string>>({})
  const activeDepartments = useMemo(() => (departments ?? []).filter((department) => department.active)
    .sort((a, b) => a.name.localeCompare(b.name, 'en-US', { sensitivity: 'base' })), [departments])
  const needsDepartments = config.add.fields.some((field) => field.type === 'department')

  const open = () => {
    setSelected({})
    // A new ID per opened form; retries after a failed save reuse it so nothing is added twice.
    setSubmissionId(crypto.randomUUID())
    setErrors({})
    setMessage('')
    formRef.current?.reset()
    dialogRef.current?.showModal()
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startSave(async () => {
      const result = await addHrListEntry(organizationId, listKey, null, data)
      if (result.success) {
        dialogRef.current?.close()
        onSaved(result.message)
        return
      }
      setErrors(result.errors ?? {})
      setMessage(result.message)
      if (result.submissionId) setSubmissionId(result.submissionId)
    })
  }

  const titleId = listKey + '-add-title'
  return (
    <>
      <button type="button" onClick={open}
        className="inline-flex min-h-10 items-center justify-center gap-2 bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-action-hover">
        <Plus aria-hidden="true" className="size-4" /> {config.add.label}
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId}
        className="m-auto max-h-[92dvh] w-[min(92vw,30rem)] border border-[#111111]/15 bg-[#f6f6f3] p-0 text-[#111111] backdrop:bg-[#111111]/50">
        <form ref={formRef} onSubmit={submit} noValidate>
          <input type="hidden" name="submissionId" value={submissionId} />
          <div className="flex items-center justify-between border-b border-[#111111]/15 p-5">
            <h2 id={titleId} className="text-xl font-semibold tracking-[-0.04em]">{config.add.label}</h2>
            <button type="button" onClick={() => dialogRef.current?.close()} className="p-1 text-[#111111]/60 hover:text-[#111111]">
              <X aria-hidden="true" className="size-4" /><span className="sr-only">Close</span>
            </button>
          </div>
          <div className="flex flex-col gap-4 p-5">
            {config.add.fields.map((field) => {
              const id = listKey + '-' + field.name
              const error = errors[field.name]
              const inputClass = 'h-10 w-full border bg-white px-3 text-sm outline-none focus:border-[#3159ff] ' + (error ? 'border-[#c2410c]' : 'border-[#111111]/15')
              const shared = { id, name: field.name, required: field.required, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined, className: inputClass }
              return (
                <div key={field.name} className="flex flex-col gap-1.5">
                  <label htmlFor={id} className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/60">
                    {field.label}{field.required ? ' *' : ''}
                  </label>
                  {field.type === 'department' ? (
                    <select {...shared} defaultValue="">
                      <option value="" disabled>{activeDepartments.length ? 'Choose…' : 'No active departments'}</option>
                      {activeDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                    </select>
                  ) : field.type === 'select' ? (
                    <select {...shared} defaultValue="" onChange={(event) => setSelected((current) => ({ ...current, [field.name]: event.target.value }))}>
                      <option value="" disabled>Choose…</option>
                      {field.options?.map((option) => <option key={option}>{option}</option>)}
                    </select>
                  ) : (
                    <input {...shared} type={field.type ?? 'text'} maxLength={field.maxLength ?? 150} autoComplete="off" />
                  )}
                  {error && <p id={id + '-error'} className="text-xs text-[#c2410c]">{error}</p>}
                  {field.other && selected[field.name] === field.other.value && (
                    <OtherField listKey={listKey} other={field.other} error={errors[field.other.name]} />
                  )}
                </div>
              )
            })}
            {needsDepartments && (departmentsUnavailable || activeDepartments.length === 0) && (
              <p role="note" className="text-sm text-[#111111]/70">
                {departmentsUnavailable ? 'Departments could not be loaded. Refresh the page to try again.' : 'Add an active department in Organization Structure first.'}
              </p>
            )}
            {message && <p role="alert" className="text-sm text-[#c2410c]">{message}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#111111]/15 p-5">
            <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-10 border border-[#111111]/20 px-4 py-2.5 text-sm font-semibold hover:border-[#111111]">Cancel</button>
            <button type="submit" disabled={pending} className="min-h-10 bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-60">
              {pending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}

function OtherField({ listKey, other, error }: { listKey: HrListKey; other: { name: string; label: string }; error?: string }) {
  const id = listKey + '-' + other.name
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <label htmlFor={id} className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/60">{other.label} *</label>
      <input id={id} name={other.name} required maxLength={150} autoComplete="off" autoFocus aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined}
        className={'h-10 w-full border bg-white px-3 text-sm outline-none focus:border-[#3159ff] ' + (error ? 'border-[#c2410c]' : 'border-[#111111]/15')} />
      {error && <p id={id + '-error'} className="text-xs text-[#c2410c]">{error}</p>}
    </div>
  )
}
