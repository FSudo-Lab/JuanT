'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, CalendarDays, ChevronDown, Clock3, Plus, X } from 'lucide-react'
import { Panel } from '@/components/dashboard/primitives'
import { countLeaveDays, leaveDocumentRule, type PolicySnapshot } from '@/features/hr/lib/policy-contract'
import { submitRequest } from '@/features/employee/actions'
import { readUploadFile, requestAttachmentAccept } from '@/lib/files/file-types'
import { SelectedDocumentPreview, type SelectedDocument } from './selected-document-preview'
import { assignedShiftOn, formatWorkspaceDate, nextWorkspaceDate, proposedShiftMinimums, shiftHours, type WorkspaceShift } from '@/features/workspace/lib/workspace-calendar'
import { formatReimbursementMinimum, requestForms, type ReimbursementCurrency, type ReimbursementMinimums, type RequestField, type RequestState, type RequestType } from '../lib/request-contract'

export function NewRequest({ organizationId, leavePolicy, leaveOnly = false, currentSchedules = null, reimbursementMinimums = {}, reimbursementUnavailable = false }: {
  organizationId: string; leavePolicy?: PolicySnapshot | null; leaveOnly?: boolean; currentSchedules?: WorkspaceShift[] | null
  reimbursementMinimums?: ReimbursementMinimums; reimbursementUnavailable?: boolean
}) {
  const [selected, setSelected] = useState<{ type: RequestType; submissionId: string } | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  function close() { setSelected(null); trigger.current?.focus() }
  return <>
    {leaveOnly ? <button type="button" onClick={event => { trigger.current = event.currentTarget; setSelected({ type: 'leave', submissionId: crypto.randomUUID() }) }} className="inline-flex min-h-11 items-center justify-center gap-2 bg-[#3159ff] px-5 py-3 text-sm font-semibold text-white hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]"><Plus aria-hidden="true" className="size-4" />File a leave</button> : <Panel title="New request" description="Choose what you want to file">
      <ul className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
        {(Object.keys(requestForms) as RequestType[]).map(type => <li key={type} className="rounded-lg border border-[#111111]/15 bg-[#f6f6f3]">
          <button type="button" onClick={event => { trigger.current = event.currentTarget; setSelected({ type, submissionId: crypto.randomUUID() }) }} className="flex min-h-16 w-full items-center justify-between gap-3 p-5 text-left text-sm font-semibold transition-colors hover:bg-surface-hover hover:text-[#3159ff] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#3159ff]">
            {requestForms[type].label}<ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
          </button>
        </li>)}
      </ul>
    </Panel>}
    {selected && <RequestForm key={selected.submissionId} {...selected} organizationId={organizationId} leavePolicy={leavePolicy} currentSchedules={currentSchedules}
      reimbursementMinimums={reimbursementMinimums} reimbursementUnavailable={reimbursementUnavailable} close={close} />}
  </>
}

function RequestForm({ type, submissionId, organizationId, leavePolicy, currentSchedules, reimbursementMinimums, reimbursementUnavailable, close }: {
  type: RequestType; submissionId: string; organizationId: string; leavePolicy?: PolicySnapshot | null; currentSchedules: WorkspaceShift[] | null
  reimbursementMinimums: ReimbursementMinimums; reimbursementUnavailable: boolean; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  function dismiss() { dialog.current?.close(); close() }
  const feedback = useRef<HTMLDivElement>(null)
  const [state, action, pending] = useActionState(submitRequest.bind(null, organizationId, type), { message: '' } as RequestState)
  const [values, setValues] = useState<Record<string, string>>({ currency: 'PHP' })
  const [receiptError, setReceiptError] = useState('')
  const [receiptChanged, setReceiptChanged] = useState(false)
  const [documentSelection, setDocumentSelection] = useState<SelectedDocument | null>(null)
  const requestFields: readonly RequestField[] = requestForms[type].fields
  const fields = requestFields.filter(field => !field.showWhen || values[field.showWhen.field] === field.showWhen.value)
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => { if (state.message) feedback.current?.focus() }, [state])
  const usesWorkingDays = leavePolicy?.settings.countingMethod === 'working_days'
  const leaveScheduleUnavailable = type === 'leave' && usesWorkingDays && currentSchedules === null
  let leaveDays: number | null = null
  let companyLeaveDays: number | null = null
  let leaveError = ''
  if (type === 'leave' && leavePolicy && !leaveScheduleUnavailable && values.start_date && values.end_date) {
    try {
      companyLeaveDays = countLeaveDays(values.start_date, values.end_date, leavePolicy.settings)
      leaveDays = usesWorkingDays && currentSchedules?.length
        ? countLeaveDays(values.start_date, values.end_date, leavePolicy.settings, currentSchedules.map(shift => shift.weekday))
        : companyLeaveDays
      if (leaveDays === 0) leaveError = 'Choose a range containing at least one eligible leave day.'
    } catch (error) { leaveError = error instanceof Error ? error.message : 'Choose a valid date range.' }
  }
  const documentRule = leaveDocumentRule(leavePolicy?.settings.leaveDocuments, values.leave_type === 'Other' ? values.leave_type_other || 'Other' : values.leave_type || 'Other')
  const documentRequired = type === 'leave' && Boolean(values.leave_type) && documentRule.enabled && leaveDays !== null && leaveDays >= documentRule.minimumDays
  const leaveUnavailable = type === 'leave' && (!leavePolicy || leaveScheduleUnavailable)
  const scheduleUnavailable = type === 'schedule_change' && !currentSchedules?.length
  const currency = values.currency as ReimbursementCurrency
  const minimum = type === 'reimbursement' ? state.reimbursementMinimums?.[currency] ?? reimbursementMinimums[currency] ?? null : null
  const fieldErrors = state.amountErrorCurrency && state.amountErrorCurrency !== currency ? undefined : state.errors
  const receiptFeedback = receiptError || (!receiptChanged || pending ? fieldErrors?.[type === 'leave' ? 'supporting_document' : 'receipt'] : undefined)
  const reimbursementBlocked = type === 'reimbursement' && reimbursementUnavailable
  const amountBelowMinimum = minimum !== null && Boolean(values.amount) && Number(values.amount) < minimum
  const minimumLeaveStart = type === 'leave' ? nextWorkspaceDate() : ''
  const minimumLeaveEnd = values.start_date >= minimumLeaveStart ? values.start_date : minimumLeaveStart
  const shiftMinimums = type === 'schedule_change' ? proposedShiftMinimums(values.starts_at) : null
  const controlClass = 'mt-2 block min-h-11 w-full min-w-0 border border-[#111111]/40 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-[#3159ff]'
  const isLeave = type === 'leave'
  return <dialog ref={dialog} aria-labelledby="request-form-title" aria-describedby="request-form-help" onCancel={event => { event.preventDefault(); if (!pending) dismiss() }} className={`m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] overflow-y-auto overscroll-y-contain border border-[#111111]/20 bg-[#f6f6f3] p-0 text-[#111111] backdrop:bg-[#111111]/50 ${isLeave ? 'max-w-5xl' : 'max-w-[40rem]'}`}>
    <div className="flex items-center justify-between gap-3 border-b border-[#111111]/15 p-4 sm:p-5">
      <h2 id="request-form-title" className="min-w-0 text-xl font-semibold [overflow-wrap:anywhere] sm:text-2xl">{type === 'leave' ? 'Leave request' : requestForms[type].label}</h2>
      <button type="button" aria-label="Close request form" disabled={pending} onClick={dismiss} className="flex size-11 shrink-0 items-center justify-center border border-[#111111]/30 disabled:opacity-50"><X aria-hidden="true" className="size-5" /></button>
    </div>
    <p id="request-form-help" className="px-4 pt-4 text-sm sm:px-5">Required fields are marked *. Requests are sent to HR for review.</p>
    {state.message && (!state.errors || fieldErrors) && <div ref={feedback} tabIndex={-1} role={state.id ? 'status' : 'alert'} className="m-5 rounded-lg border border-[#111111]/30 p-4 text-sm focus:outline-2 focus:outline-[#3159ff]">
      <p>{state.message}</p>
      {state.errors && <ul className="mt-2 list-inside list-disc">{Object.entries(state.errors).map(([field, error]) => <li key={field}><a className="underline" href={`#${field}`} onClick={event => { event.preventDefault(); document.getElementById(field)?.focus() }}>{error}</a></li>)}</ul>}
      {state.id && <p className="mt-2 break-all">Request ID: {state.id}</p>}
    </div>}
    {state.id ? <div className="p-5"><button type="button" onClick={dismiss} className="min-h-11 bg-[#3159ff] px-5 py-3 font-semibold text-white hover:bg-action-hover">Done</button></div> :
      <form action={action} onSubmit={() => setReceiptChanged(false)} onReset={event => event.preventDefault()} className="p-4 sm:p-5">
        {type === 'reimbursement' && reimbursementBlocked && <p role="alert" className="mb-4 text-sm">Could not load the reimbursement minimum. Reload to try again.</p>}
        {type === 'leave' && <div className="mb-5 rounded-lg border border-[#111111]/20 p-4 text-sm" role="status" aria-live="polite">
          {leavePolicy ? <>
            <p className="font-semibold">Leave days: {leaveDays === null ? 'Select dates' : leaveDays}</p>
            <p className="mt-2">{usesWorkingDays ? leaveScheduleUnavailable ? 'Working days' : currentSchedules?.length ? 'Your assigned working days' : 'Company working days (no assigned schedule)' : 'Calendar days'}; {leavePolicy.settings.excludeHolidays ? 'company holidays excluded' : 'holidays included'}. Both dates are included.</p>
            {leaveScheduleUnavailable && <p role="alert" className="mt-2">Your assigned schedule could not be loaded. Reload before submitting.</p>}
            {usesWorkingDays && Boolean(currentSchedules?.length) && companyLeaveDays !== null && <p className="mt-2">Company calendar: {companyLeaveDays} {companyLeaveDays === 1 ? 'day' : 'days'} | Your schedule: {leaveDays} {leaveDays === 1 ? 'day' : 'days'}</p>}
            <p className="mt-2 text-[#111111]/65">The final count uses your current schedule and company policy at submission.</p>
            {leaveError && <p className="mt-2 text-[#9a3412]">{leaveError}</p>}
          </> : <p>Company leave policies are unavailable. Ask HR to save the company calendar, or reload to try again. Submission is unavailable until policies can be loaded.</p>}
        </div>}
        <input type="hidden" name="submission_id" value={submissionId} />
        <div className={documentSelection ? 'grid items-start gap-4 min-[52rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] min-[52rem]:gap-6' : undefined}>
        <fieldset disabled={pending} className={`grid min-w-0 items-start gap-4 sm:gap-5 disabled:opacity-60 ${isLeave ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <legend className="sr-only">Request details</legend>
          {fields.map(field => field.type === 'schedule-calendar' ? <ScheduleCalendar key={field.name} field={field}
            schedules={currentSchedules} firstDate={shiftMinimums?.start.slice(0, 10) ?? ''}
            value={values[field.name] ?? ''} onChange={value => setValues(previous => ({ ...previous, [field.name]: value }))}
            error={state.errors?.[field.name]} controlClass={controlClass} />
            : field.type === 'datetime-local' ? <DateTimeField key={field.name} field={field} value={values[field.name] ?? ''}
            onChange={value => setValues(previous => ({ ...previous, [field.name]: value }))}
            minDate={field.name === 'ends_at' ? values.starts_at?.split('T')[0] : field.name === 'corrected_time_out' ? values.corrected_time_in?.split('T')[0] : undefined}
            minDateTime={shiftMinimums ? (field.name === 'ends_at' ? shiftMinimums.end : shiftMinimums.start) : undefined}
            error={state.errors?.[field.name]} controlClass={controlClass} /> : <div key={field.name} className={`min-w-0 ${field.type === 'text' ? 'sm:col-span-full' : ''}`}>
            <label htmlFor={field.name} className="text-sm font-semibold">{field.label}{field.optional ? ' (optional)' : ' *'}</label>
            {field.type === 'select' ? <div className="relative">
              <select id={field.name} name={field.name} required={!field.optional} value={values[field.name] ?? ''}
                onChange={event => setValues(previous => ({ ...previous, [field.name]: event.target.value }))}
                aria-invalid={Boolean(state.errors?.[field.name])} aria-describedby={state.errors?.[field.name] ? `${field.name}-error` : undefined}
                className={`${controlClass} appearance-none pr-11`}>
                <option value="" disabled>Select {field.label.toLowerCase()}</option>
                {field.options?.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 size-5 text-[#111111]/65" />
            </div> : <div className="relative">
            <input id={field.name} name={field.name} type={field.type} required={!field.optional} maxLength={2000}
              value={values[field.name] ?? ''} onChange={event => setValues(previous => ({ ...previous, [field.name]: event.target.value }))}
              min={field.type === 'number' ? minimum ?? '0.01'
                : field.name === 'start_date' ? minimumLeaveStart
                  : field.name === 'end_date' ? minimumLeaveEnd : undefined}
              max={field.type === 'number' ? '9999999999.99' : undefined}
              step={field.type === 'number' ? '0.01' : undefined}
              aria-invalid={Boolean(fieldErrors?.[field.name]) || (field.name === 'amount' && amountBelowMinimum)}
              aria-describedby={[
                field.name === 'start_date' && 'leave-start-minimum',
                field.name === 'amount' && minimum !== null && 'amount-minimum',
                fieldErrors?.[field.name] && `${field.name}-error`,
              ].filter(Boolean).join(' ') || undefined}
              className={`${controlClass} ${field.type === 'date' ? 'pr-12 [&::-webkit-calendar-picker-indicator]:hidden' : ''}`} />
              {field.type === 'date' && <button type="button" aria-label={`Open calendar for ${field.label.toLowerCase()}`} className="absolute bottom-0 right-0 flex size-11 items-center justify-center text-[#3159ff] hover:bg-[#3159ff]/10 focus-visible:outline-2 focus-visible:outline-[#3159ff]"
                onClick={() => openNativePicker(field.name)}><CalendarDays aria-hidden="true" className="size-5" /></button>}
            </div>}
            {field.name === 'start_date' && <p id="leave-start-minimum" className="mt-2 text-sm text-[#111111]/65">
              Earliest start is {formatWorkspaceDate(minimumLeaveStart)} (Philippine time).
            </p>}
            {field.name === 'amount' && minimum !== null && <p id="amount-minimum" className={`mt-2 text-sm ${amountBelowMinimum ? 'text-[#9a3412]' : 'text-[#111111]/65'}`}>
              {amountBelowMinimum ? 'Enter at least' : 'Company minimum'} {formatReimbursementMinimum(minimum, currency)}.
            </p>}
            {fieldErrors?.[field.name] && <p id={`${field.name}-error`} className="mt-2 text-sm text-[#9a3412]">{fieldErrors[field.name]}</p>}
          </div>)}
          {(type === 'reimbursement' || type === 'leave') && <div className="min-w-0 sm:col-span-full">
            <label htmlFor={type === 'leave' ? 'supporting_document' : 'receipt'} className="text-sm font-semibold">{type === 'leave' ? `Supporting Documents${documentRequired ? ' *' : ' (optional)'}` : 'Supporting receipt *'}</label>
            <input id={type === 'leave' ? 'supporting_document' : 'receipt'} name={type === 'leave' ? 'supporting_document' : 'receipt'} type="file" accept={requestAttachmentAccept} required={type === 'reimbursement' || documentRequired}
              aria-invalid={Boolean(receiptFeedback)} aria-describedby={'receipt-help' + (receiptFeedback ? ' receipt-error' : '')}
              className={controlClass}
              onChange={event => {
                const file = event.currentTarget.files?.[0] ?? null
                const result = file ? readUploadFile(file, 'requestAttachment', type === 'leave' ? 'document' : 'receipt') : null
                const error = result && 'error' in result ? result.error : ''
                event.currentTarget.setCustomValidity(error)
                setReceiptError(error)
                setReceiptChanged(true)
                if (type === 'leave') setDocumentSelection(result && 'file' in result ? result : null)
              }} />
            <p id="receipt-help" className="mt-2 text-sm text-[#111111]/65">Upload one PDF, JPG, or PNG file up to 3 MB.{type === 'leave' && values.leave_type && documentRule.enabled && ` Required for ${documentRule.minimumDays} or more leave days.`}</p>
            {receiptFeedback && <p id="receipt-error" role="alert" className="mt-2 text-sm text-[#9a3412]">{receiptFeedback}</p>}
          </div>}
          {fields.some(field => field.type === 'datetime-local') && <div id="utc_offset" tabIndex={-1} className="sm:col-span-2">
            <input type="hidden" name="utc_offset" value="+08:00" />
            <p className="flex items-center gap-2 text-sm font-semibold"><Clock3 aria-hidden="true" className="size-4 shrink-0" />Philippine time (UTC+8)</p>
            <p className="mt-2 text-sm text-[#111111]/65">For an overnight shift, choose the following day as the end date.</p>
            {state.errors?.utc_offset && <p className="mt-2 text-sm text-[#9a3412]">{state.errors.utc_offset}</p>}
          </div>}
          {type === 'attendance_correction' && <p className="text-sm sm:col-span-2">Provide at least one corrected time. Include its actual date for overnight attendance.</p>}
        </fieldset>
        {documentSelection && <section aria-label="Document preview" className="min-w-0">
          <h3 className="mb-2 text-sm font-semibold">Document preview</h3>
          <SelectedDocumentPreview selection={documentSelection} />
        </section>}
        </div>
        <div className={`mt-5 grid gap-2 min-[24rem]:flex min-[24rem]:flex-wrap min-[24rem]:justify-end ${isLeave ? 'sticky bottom-0 -mx-4 border-t border-[#111111]/15 bg-[#f6f6f3] px-4 py-3 sm:-mx-5 sm:px-5' : ''}`}>
          <button type="button" disabled={pending} onClick={dismiss} className="min-h-11 border border-[#111111]/30 px-5 py-3 text-sm font-semibold disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={pending || leaveUnavailable || Boolean(leaveError) || scheduleUnavailable || reimbursementBlocked} className="min-h-11 bg-[#3159ff] px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-action-hover disabled:opacity-50">{pending ? 'Submitting…' : 'Submit request'}</button>
        </div>
      </form>}
  </dialog>
}

function openNativePicker(id: string) {
  const input = document.getElementById(id)
  if (input instanceof HTMLInputElement) {
    input.focus()
    try { input.showPicker?.() } catch { /* Native keyboard input remains available. */ }
  }
}

function ScheduleCalendar({ field, schedules, firstDate, value, onChange, error, controlClass }: {
  field: RequestField; schedules: WorkspaceShift[] | null; firstDate: string; value: string
  onChange: (value: string) => void; error?: string; controlClass: string
}) {
  const selected = assignedShiftOn(schedules, value, firstDate)
  const hours = selected ? shiftHours(selected) : ''
  const unavailable = 'Choose a date with an assigned shift.'
  const feedback = value && !selected ? unavailable : error
  const feedbackId = `${field.name}-feedback`
  return <div className="min-w-0">
    <label htmlFor={field.name} className="text-sm font-semibold">{field.label} *</label>
    <div className="relative">
      <input id={field.name} type="date" value={value} min={firstDate} required disabled={!schedules?.length}
        onChange={event => {
          const date = event.currentTarget.value
          event.currentTarget.setCustomValidity(date && !assignedShiftOn(schedules, date, firstDate) ? unavailable : '')
          onChange(date)
        }}
        aria-invalid={Boolean(feedback)} aria-describedby={feedbackId}
        className={`${controlClass} pr-12 [&::-webkit-calendar-picker-indicator]:hidden`} />
      <button type="button" aria-label="Open calendar for schedule to change" disabled={!schedules?.length}
        onClick={() => openNativePicker(field.name)}
        className="absolute bottom-0 right-0 flex size-11 items-center justify-center text-[#3159ff] hover:bg-[#3159ff]/10 focus-visible:outline-2 focus-visible:outline-[#3159ff] disabled:opacity-50">
        <CalendarDays aria-hidden="true" className="size-5" />
      </button>
    </div>
    <input type="hidden" name={field.name} value={selected ? `${value} ${hours}` : ''} />
    <p id={feedbackId} aria-live="polite" className={`mt-2 text-sm ${feedback ? 'text-[#9a3412]' : ''}`}>
      {feedback || hours || (schedules?.length ? 'Choose an assigned shift.' : schedules ? 'No shifts are assigned.' : 'Assigned shifts could not be loaded. Reload to try again.')}
    </p>
  </div>
}

function DateTimeField({ field, value, onChange, minDate, minDateTime, error, controlClass }: {
  field: RequestField; value: string; onChange: (value: string) => void; minDate?: string; minDateTime?: string; error?: string; controlClass: string
}) {
  const [date = '', time = ''] = value.split('T')
  const [earliestDate, earliestTime] = minDateTime?.split('T') ?? []
  const label = field.label.replace(' date and time', '')
  return <fieldset className="min-w-0 rounded-xl border border-[#111111]/20 p-4 sm:col-span-2">
    <legend className="px-1 text-sm font-semibold">{label}{field.optional ? ' (optional)' : ' *'}</legend>
    <input type="hidden" name={field.name} value={date || time ? value : ''} />
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="min-w-0">
        <label htmlFor={field.name} className="text-sm">Date</label>
        <div className="relative">
          <input id={field.name} type="date" value={date} min={earliestDate ?? minDate} required={!field.optional || Boolean(time)}
            onChange={event => onChange(`${event.target.value}T${time}`)}
            aria-invalid={Boolean(error)} aria-describedby={error ? `${field.name}-error` : undefined}
            className={`${controlClass} min-w-0 pr-12 [&::-webkit-calendar-picker-indicator]:hidden`} />
          <button type="button" aria-label={`Open calendar for ${label.toLowerCase()}`} onClick={() => openNativePicker(field.name)}
            className="absolute bottom-0 right-0 flex size-11 items-center justify-center text-[#3159ff] hover:bg-[#3159ff]/10 focus-visible:outline-2 focus-visible:outline-[#3159ff]"><CalendarDays aria-hidden="true" className="size-5" /></button>
        </div>
      </div>
      <div className="min-w-0">
        <label htmlFor={`${field.name}-time`} className="text-sm">Time</label>
        <div className="relative">
          <input id={`${field.name}-time`} type="time" value={time} min={date === earliestDate ? earliestTime : undefined} required={!field.optional || Boolean(date)}
            onChange={event => onChange(`${date}T${event.target.value}`)}
            aria-invalid={Boolean(error)} aria-describedby={error ? `${field.name}-error` : undefined}
            className={`${controlClass} min-w-0 pr-12 [&::-webkit-calendar-picker-indicator]:hidden`} />
          <button type="button" aria-label={`Open clock for ${label.toLowerCase()}`} onClick={() => openNativePicker(`${field.name}-time`)}
            className="absolute bottom-0 right-0 flex size-11 items-center justify-center text-[#3159ff] hover:bg-[#3159ff]/10 focus-visible:outline-2 focus-visible:outline-[#3159ff]"><Clock3 aria-hidden="true" className="size-5" /></button>
        </div>
      </div>
    </div>
    {error && <p id={`${field.name}-error`} className="mt-2 text-sm text-[#9a3412]">{error}</p>}
  </fieldset>
}
