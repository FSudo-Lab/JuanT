'use client'

import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { ConfirmProvider } from '@/components/dashboard/confirm-dialog'
import { StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { requestForms } from '@/features/employee/lib/request-contract'
import type { getRequestApprovalQueue } from '@/lib/supabase/employee-requests'
import { RequestDecision } from './request-decision'

type Row = NonNullable<Awaited<ReturnType<typeof getRequestApprovalQueue>>>['rows'][number]
const statuses = ['All', 'Pending', 'Approved', 'Declined'] as const
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' })
const hoursFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 })

function overtimeHours(row: Row) {
  const hours = (Date.parse(String(row.details.ends_at)) - Date.parse(String(row.details.starts_at))) / 3600000
  return Number.isFinite(hours) && hours > 0 ? hoursFormat.format(hours) : 'Unavailable'
}

export function ApprovalQueueTable({ rows, overtime, organizationId }: {
  rows: Row[]; overtime: boolean; organizationId: string
}) {
  const [status, setStatus] = useState<typeof statuses[number]>('All')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Row | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal()
  }, [selected])

  function openRequest(row: Row, button: HTMLButtonElement | null) {
    trigger.current = button
    setSelected(row)
  }
  const term = search.trim().toLowerCase()
  const visible = rows.filter(row => (status === 'All' || row.status === status) &&
    [row.requester_email, row.requester_user_id, requestForms[row.request_type].label, ...Object.values(row.details)]
      .some(value => String(value ?? '').toLowerCase().includes(term)))
  const columns = overtime ? ['Employee', 'Date', 'Type', 'Hours', 'Reason', 'Status', 'Actions']
    : ['Request', 'Employee', 'Type', 'Filed', 'Status', 'Actions']

  return <ConfirmProvider>
    <div className="flex flex-col gap-4 border-b border-[#111111]/15 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div role="group" aria-label="Filter this page by status" className="flex flex-wrap gap-2">
        {statuses.map(value => <button key={value} type="button" aria-pressed={value === status} onClick={() => setStatus(value)}
          className={`inline-flex min-h-8 items-center gap-2 border px-3 py-1.5 text-xs ${value === status ? 'border-[#111111] bg-[#111111] font-semibold text-white' : 'border-[#111111]/15 hover:border-[#3159ff]'}`}>
          {value} <span className="font-mono text-[10px] opacity-75">{value === 'All' ? rows.length : rows.filter(row => row.status === value).length}</span>
        </button>)}
      </div>
      <label className="relative block sm:w-64">
        <span className="sr-only">Search requests on this page</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#111111]/40" />
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search..."
          className="h-10 w-full border border-[#111111]/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#3159ff]" />
      </label>
    </div>
    {visible.length === 0 ? <p role="status" className="p-6 text-sm">{rows.length ? 'No matching requests on this page.' : 'No requests on this page.'}</p> :
      <div className="overflow-x-auto" role="region" aria-label="Request queue" tabIndex={0}>
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[#111111]/15 bg-[#111111]/[0.03]">
            <tr>{columns.map(label => <th key={label} scope="col" className={`px-6 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/50 ${label === 'Actions' ? 'text-right' : ''}`}>{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-[#111111]/15">
            {visible.map(row => {
              const form = requestForms[row.request_type]
              const requester = row.requester_email ?? row.requester_user_id
              const date = new Date(String(overtime ? row.details.starts_at : row.filed_at))
              const title = overtime ? requester : row.details.leave_type ? `${row.details.leave_type} leave` : form.label
              return <tr key={row.id} className="cursor-pointer transition-colors hover:bg-white focus-within:bg-white"
                onClick={event => {
                  if (!(event.target instanceof Element) || event.target.closest('button, a, input, select, textarea')) return
                  openRequest(row, event.currentTarget.querySelector<HTMLButtonElement>('[data-request-trigger]'))
                }}>
                <th scope="row" className="min-w-36 px-6 py-4 font-semibold">
                  <button type="button" data-request-trigger aria-haspopup="dialog" aria-label={`Open ${form.label} request from ${requester}`}
                    onClick={event => openRequest(row, event.currentTarget)}
                    className="break-words text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]">
                    {title}
                  </button>
                </th>
                {!overtime && <td className="min-w-36 px-4 py-4 text-[#111111]/70 [overflow-wrap:anywhere]">{requester}</td>}
                {overtime && <td className="whitespace-nowrap px-4 py-4 text-[#111111]/70">{Number.isFinite(date.getTime()) ? dateFormat.format(date) : 'Unavailable'}</td>}
                <td className="px-4 py-4 text-[#111111]/70">{form.label}</td>
                {overtime ? <>
                  <td className="px-4 py-4 text-[#111111]/70">{overtimeHours(row)}</td>
                  <td className="min-w-32 break-words px-4 py-4 text-[#111111]/70">{String(row.details.reason ?? '')}</td>
                </> : <td className="whitespace-nowrap px-4 py-4 text-[#111111]/70">{dateFormat.format(date)}</td>}
                <td className="px-4 py-4 text-[#111111]/70"><StatusBadge tone={statusTone(row.status)}>{row.status}</StatusBadge></td>
                <td className="px-6 py-4 text-right">{row.status === 'Pending'
                  ? <RequestDecision organizationId={organizationId} requestId={row.id} />
                  : <span aria-label="Decision recorded">-</span>}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>}
    <dialog ref={dialog} aria-labelledby="queue-request-title" onClose={() => { setSelected(null); trigger.current?.focus() }}
      className="m-auto max-h-[85dvh] w-[min(92vw,36rem)] overflow-y-auto border border-[#111111]/20 bg-[#f6f6f3] p-0 text-[#111111] shadow-xl backdrop:bg-black/40">
      {selected && <>
        <div className="flex items-start justify-between gap-4 border-b border-[#111111]/15 p-6">
          <div>
            <h2 id="queue-request-title" className="text-xl font-semibold">{requestForms[selected.request_type].label} request</h2>
            <p className="mt-1 break-all text-sm text-[#111111]/65">{selected.requester_email ?? selected.requester_user_id}</p>
          </div>
          <button type="button" aria-label="Close request details" onClick={() => dialog.current?.close()}
            className="grid size-11 shrink-0 place-items-center border border-[#111111]/20 hover:bg-white focus-visible:outline-2 focus-visible:outline-[#3159ff]">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <dl className="grid gap-4 p-6 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold">Status</dt><dd className="mt-1"><StatusBadge tone={statusTone(selected.status)}>{selected.status}</StatusBadge></dd></div>
          <div><dt className="font-semibold">Filed</dt><dd className="mt-1">{dateFormat.format(new Date(selected.filed_at))}</dd></div>
          {Object.entries(selected.details).map(([key, value]) => <div key={key} className="min-w-0">
            <dt className="font-semibold">{requestForms[selected.request_type].fields.find(field => field.name === key)?.label ?? key}</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words">{String(value)}</dd>
          </div>)}
          {selected.leave_days != null && <div><dt className="font-semibold">Leave days</dt><dd className="mt-1">{selected.leave_days}</dd></div>}
          <div className="sm:col-span-2"><dt className="font-semibold">Request ID</dt><dd className="mt-1 break-all">{selected.id}</dd></div>
        </dl>
      </>}
    </dialog>
  </ConfirmProvider>
}
