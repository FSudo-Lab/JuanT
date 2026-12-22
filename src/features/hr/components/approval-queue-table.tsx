'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { ConfirmProvider } from '@/components/dashboard/confirm-dialog'
import { StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { ResponsiveTable, TableCellLabel } from '@/components/dashboard/responsive-table'
import { requestForms } from '@/features/employee/lib/request-contract'
import { formatWorkspaceTimestamp } from '@/features/workspace/lib/workspace-calendar'
import { reimbursementReceiptHref } from '@/features/employee/lib/reimbursement-receipt'
import { LeaveDocumentView } from '@/features/employee/components/leave-document-view'
import type { ApprovalQueueStatus, getRequestApprovalQueue } from '@/lib/supabase/employee-requests'
import { RequestDecision } from './request-decision'
import { RequestLeaveDocument } from './request-leave-document'
import { ReceiptPreview } from '@/components/dashboard/attachment-preview'

type Row = NonNullable<Awaited<ReturnType<typeof getRequestApprovalQueue>>>['rows'][number]
const statuses = ['All', 'Pending', 'Approved', 'Declined'] as const
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' })
const hoursFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 })

function overtimeHours(row: Row) {
  const hours = (Date.parse(String(row.details.ends_at)) - Date.parse(String(row.details.starts_at))) / 3600000
  return Number.isFinite(hours) && hours > 0 ? hoursFormat.format(hours) : 'Unavailable'
}

function leaveTypeLabel(row: Row) {
  const { leave_type: type, leave_type_other: specified } = row.details
  if (type === 'Other' && typeof specified === 'string' && specified.trim()) return specified.trim()
  return typeof type === 'string' ? type.trim() : ''
}

function coePurposeLabel(row: Row) {
  const { purpose, purpose_other: specified } = row.details
  if (purpose === 'Other' && typeof specified === 'string' && specified.trim()) return specified.trim()
  return typeof purpose === 'string' ? purpose : ''
}

function scheduleDateTime(value: Row['details'][string] | undefined) {
  if (typeof value !== 'string' || !value.trim()) return 'Unavailable'
  return /(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))
    ? formatWorkspaceTimestamp(value)
    : value
}

function ScheduleComparison({ details }: { details: Row['details'] }) {
  const { current_schedule, starts_at, ends_at } = details
  return <section aria-label="Schedule comparison" className="border-b border-[#111111]/15 p-4 sm:p-6">
    <p className="mb-3 text-xs text-[#111111]/65">Philippine time (UTC+8)</p>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <div className="min-w-0 border border-[#111111]/15 bg-white/50 p-3 [overflow-wrap:anywhere]">
        <h3 className="text-sm font-semibold">Current schedule</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm tabular-nums">
          {typeof current_schedule === 'string' && current_schedule.trim() ? current_schedule : 'No current schedule was saved.'}
        </p>
      </div>
      <div className="min-w-0 border border-[#111111]/15 bg-white/50 p-3 [overflow-wrap:anywhere]">
        <h3 className="text-sm font-semibold">Requested schedule</h3>
        <dl className="mt-2 grid gap-2 text-sm tabular-nums">
          <div><dt className="text-xs text-[#111111]/65">Start</dt><dd>{scheduleDateTime(starts_at)}</dd></div>
          <div><dt className="text-xs text-[#111111]/65">End</dt><dd>{scheduleDateTime(ends_at)}</dd></div>
        </dl>
      </div>
    </div>
  </section>
}

export function ApprovalQueueTable({ rows, status, statusCounts, statusLinks, overtime, organizationId }: {
  rows: Row[]
  status: ApprovalQueueStatus
  statusCounts: Record<ApprovalQueueStatus, number>
  statusLinks: Record<ApprovalQueueStatus, string>
  overtime: boolean
  organizationId: string
}) {
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = rows.find(row => row.id === selectedId)
  const isScheduleChange = selected?.request_type === 'schedule_change'
  const isCoe = selected?.request_type === 'certificate_of_employment'
  const isReimbursement = selected?.request_type === 'reimbursement'
  const dedicatedDetails = isScheduleChange ? ['current_schedule', 'starts_at', 'ends_at']
    : isCoe ? ['purpose', 'purpose_other']
    : selected?.request_type === 'leave' ? ['leave_type', 'leave_type_other'] : []
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal()
    if (!selected && dialog.current?.open) dialog.current.close()
  }, [selected])

  function openRequest(row: Row, button: HTMLButtonElement | null) {
    trigger.current = button
    setSelectedId(row.id)
  }
  const term = search.trim().toLowerCase()
  const visible = rows.filter(row => (status === 'All' || row.status === status) &&
    [row.requester_email, row.requester_user_id, requestForms[row.request_type].label, ...Object.values(row.details)]
      .some(value => String(value ?? '').toLowerCase().includes(term)))
  const columns = overtime ? ['Employee', 'Date', 'Type', 'Hours', 'Reason', 'Status', 'Actions']
    : ['Request', 'Employee', 'Type', 'Filed', 'Status', 'Actions']

  return <ConfirmProvider>
    <div className="flex min-w-0 flex-col gap-4 border-b border-[#111111]/15 p-4 @xl:flex-row @xl:items-center @xl:justify-between @3xl:p-6">
      <div role="group" aria-label="Filter queue by status" className="flex flex-wrap gap-2">
        {statuses.map(value => <Link key={value} href={statusLinks[value]} aria-current={value === status ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-2 border px-3 py-1.5 text-xs ${value === status ? 'border-[#111111] bg-[#111111] font-semibold text-white' : 'border-[#111111]/15 hover:border-[#3159ff]'}`}>
          {value} <span className="font-mono text-[10px] opacity-75">{statusCounts[value]}</span>
        </Link>)}
      </div>
      <label className="relative block w-full min-w-0 @xl:w-56">
        <span className="sr-only">Search requests on this page</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#111111]/40" />
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search..."
          className="min-h-11 w-full min-w-0 border border-[#111111]/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#3159ff]" />
      </label>
    </div>
    {visible.length === 0 ? <p role="status" className="p-6 text-sm">{rows.length ? 'No matching requests on this page.' : 'No requests on this page.'}</p> :
      <ResponsiveTable label={overtime ? 'Overtime filings' : 'Request queue'}>
        <thead role="rowgroup" className="border-b border-[#111111]/15 bg-[#111111]/[0.03]">
          <tr role="row">
            {columns.map(label => <th key={label} role="columnheader" scope="col" className={`px-3 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/50 ${label === 'Actions' ? 'w-44 text-right' : ''}`}>{label}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup" className="@3xl:divide-y @3xl:divide-[#111111]/15">
          {visible.map(row => {
            const form = requestForms[row.request_type]
            const requester = row.requester_email ?? row.requester_user_id
            const date = new Date(String(overtime ? row.details.starts_at : row.filed_at))
            const leaveType = row.request_type === 'leave' ? leaveTypeLabel(row) : ''
            const title = overtime ? requester : leaveType || form.label
            const reviewLabel = row.request_type === 'schedule_change' ? 'Review schedule'
              : row.request_type === 'certificate_of_employment' ? 'Review COE'
              : row.request_type === 'reimbursement' ? 'Review reimbursement' : ''
            return <tr key={row.id} role="row" className="cursor-pointer transition-colors hover:bg-white focus-within:bg-white"
              onClick={event => {
                if (!(event.target instanceof Element) || event.target.closest('button, a, input, select, textarea')) return
                openRequest(row, event.currentTarget.querySelector<HTMLButtonElement>('[data-request-trigger]'))
              }}>
              <th role="rowheader" scope="row" className="px-3 py-4 font-semibold">
                <button type="button" data-request-trigger aria-haspopup="dialog" aria-label={`Open ${overtime ? form.label : title} request from ${requester}`}
                  onClick={event => openRequest(row, event.currentTarget)}
                  className="min-h-11 max-w-full text-left [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]">
                  {title}
                </button>
              </th>
              {!overtime && <td role="cell" data-wide className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Employee</TableCellLabel>{requester}</td>}
              {overtime && <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Date</TableCellLabel>{Number.isFinite(date.getTime()) ? dateFormat.format(date) : 'Unavailable'}</td>}
              <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Type</TableCellLabel>{form.label}</td>
              {overtime ? <>
                <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Hours</TableCellLabel>{overtimeHours(row)}</td>
                <td role="cell" data-wide className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Reason</TableCellLabel>{String(row.details.reason ?? '')}</td>
              </> : <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Filed</TableCellLabel>{dateFormat.format(date)}</td>}
              <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Status</TableCellLabel><StatusBadge tone={statusTone(row.status)}>{row.status}</StatusBadge></td>
              <td role="cell" data-wide className="px-3 py-4 text-right">
                {reviewLabel ? (
                  <button type="button" aria-haspopup="dialog" onClick={event => openRequest(row, event.currentTarget)}
                    className="min-h-11 border border-[#111111]/20 px-3 text-xs font-semibold hover:border-[#3159ff] focus-visible:outline-2 focus-visible:outline-[#3159ff]">
                    {reviewLabel}
                  </button>
                ) : row.status === 'Pending'
                  ? <div className="flex flex-col items-end gap-2">
                    {row.request_type === 'leave' && row.has_leave_document === false && <RequestLeaveDocument
                      organizationId={organizationId} requestId={row.id} requestedAt={row.leave_document_requested_at} />}
                    <RequestDecision organizationId={organizationId} requestId={row.id} requireDeclineReason={false} />
                  </div>
                  : <span aria-label="Decision recorded">-</span>}
              </td>
            </tr>
          })}
        </tbody>
      </ResponsiveTable>}
    <dialog ref={dialog} aria-labelledby="queue-request-title" onClose={() => { setSelectedId(null); trigger.current?.focus() }}
      className={`m-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-y-contain border border-[#111111]/20 bg-[#f6f6f3] p-0 text-[#111111] shadow-xl backdrop:bg-black/40 ${isReimbursement ? 'w-[min(calc(100%-1.5rem),96rem)]' : 'w-[min(calc(100%-1.5rem),36rem)]'}`}>
      {selected && <>
        <div className="flex items-start justify-between gap-3 border-b border-[#111111]/15 p-4 sm:p-6">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h2 id="queue-request-title" className="text-xl font-semibold">{requestForms[selected.request_type].label} request</h2>
            <p className="mt-1 break-all text-sm text-[#111111]/65">{selected.requester_email ?? selected.requester_user_id}</p>
          </div>
          <button type="button" aria-label="Close request details" onClick={() => dialog.current?.close()}
            className="grid size-11 shrink-0 place-items-center border border-[#111111]/20 hover:bg-white focus-visible:outline-2 focus-visible:outline-[#3159ff]">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        {isScheduleChange && <ScheduleComparison details={selected.details} />}
        <div className={isReimbursement ? 'md:grid md:grid-cols-[minmax(15rem,1fr)_minmax(0,2.5fr)]' : undefined}>
          <dl className={`grid min-w-0 content-start gap-4 p-4 text-sm [overflow-wrap:anywhere] sm:grid-cols-2 sm:p-6 ${isReimbursement ? 'md:grid-cols-1 lg:grid-cols-2' : ''}`}>
            <div className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold">Status</dt><dd className="mt-1"><StatusBadge tone={statusTone(selected.status)}>{selected.status}</StatusBadge></dd></div>
            <div className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold">Filed</dt><dd className="mt-1">{dateFormat.format(new Date(selected.filed_at))}</dd></div>
            {selected.request_type === 'leave' && <div className="min-w-0 col-span-full">
              <dt className="font-semibold">Leave type</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words">{leaveTypeLabel(selected) || 'Unspecified'}</dd>
            </div>}
            {isCoe && <div className="min-w-0 col-span-full">
              <dt className="font-semibold">Purpose</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words">{coePurposeLabel(selected) || 'Unspecified'}</dd>
            </div>}
            {Object.entries(selected.details)
              .filter(([key]) => !dedicatedDetails.includes(key))
              .map(([key, value]) => <div key={key} className="min-w-0">
                <dt className="font-semibold">{requestForms[selected.request_type].fields.find(field => field.name === key)?.label ?? key}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words">{String(value)}</dd>
              </div>)}
            {selected.leave_days != null && <div><dt className="font-semibold">Leave days</dt><dd className="mt-1">{selected.leave_days}</dd></div>}
            {selected.request_type === 'leave' && <div>
              <dt className="font-semibold">Supporting Documents</dt>
              <dd className="mt-1">{selected.has_leave_document
                ? <LeaveDocumentView organizationId={organizationId} requestId={selected.id} />
                : selected.has_leave_document === null ? 'Document availability could not be checked.' : 'No document attached.'}</dd>
              {selected.leave_document_requested_at && <p className="mt-2 text-xs font-semibold text-[#9a3412]">{selected.has_leave_document
                ? 'The requested document has been provided.'
                : 'Requested from the employee. Approval is blocked until a document is provided.'}</p>}
            </div>}
            <div className="col-span-full"><dt className="font-semibold">Request ID</dt><dd className="mt-1 break-all">{selected.id}</dd></div>
          </dl>
          {isReimbursement && <section aria-label="Supporting receipt" className="min-w-0 border-t border-[#111111]/15 p-4 text-sm sm:p-6 md:border-l md:border-t-0">
            {selected.has_receipt
              ? <ReceiptPreview key={selected.id} href={reimbursementReceiptHref(organizationId, selected.id)} />
              : <><h3 className="font-semibold">Supporting receipt</h3><p className="mt-2">{selected.has_receipt === null ? 'Receipt availability could not be checked. Reload the page to try again.' : 'No receipt attached.'}</p></>}
          </section>}
        </div>
        {(isScheduleChange || isCoe || isReimbursement) && selected.status === 'Pending' && (
          <div className="border-t border-[#111111]/15 p-4 sm:p-6">
            <RequestDecision key={selected.id} organizationId={organizationId} requestId={selected.id} requireDeclineReason={isReimbursement} />
          </div>
        )}
      </>}
    </dialog>
  </ConfirmProvider>
}
