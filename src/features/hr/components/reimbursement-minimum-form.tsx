'use client'

import { useActionState, useState } from 'react'
import {
  formatReimbursementMinimum,
  reimbursementCurrencies,
  reimbursementCurrencyCodes,
  type ReimbursementCurrency,
  type ReimbursementMinimums,
} from '@/features/employee/lib/request-contract'
import { saveReimbursementMinimums } from '../actions'

export function ReimbursementMinimumForm({ organizationId, minimums }: { organizationId: string; minimums: ReimbursementMinimums }) {
  const [drafts, setDrafts] = useState<Partial<Record<ReimbursementCurrency, string>>>({})
  const [message, action, pending] = useActionState(async (_previous: string, form: FormData) => {
    const result = await saveReimbursementMinimums(organizationId, form)
    if (result.saved) setDrafts({})
    return result.message
  }, '')
  function isChanged(currency: ReimbursementCurrency) {
    const draft = drafts[currency]
    return draft !== undefined && (draft === '' ? minimums[currency] !== undefined : Number(draft) !== minimums[currency])
  }
  const hasChanges = reimbursementCurrencyCodes.some(isChanged)

  return <form action={action}>
    <div className="hidden grid-cols-3 gap-5 border-b border-[#111111]/10 px-6 py-3 text-xs font-semibold text-[#111111]/65 @md:grid">
      <span>Currency</span><span>Current minimum</span><span>Set minimum</span>
    </div>
    <ul className="divide-y divide-[#111111]/10">
      {reimbursementCurrencyCodes.map(currency => {
        const saved = minimums[currency]
        const value = drafts[currency] ?? (saved?.toFixed(2) ?? '')
        return <li key={currency} className="grid grid-cols-2 items-center gap-3 px-4 py-4 @md:grid-cols-3 @md:gap-5 @md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-md bg-[#3159ff]/8 px-2 py-1 font-mono text-xs font-bold text-[#2448d4]">{currency}</span>
            <span className="text-sm font-semibold">{reimbursementCurrencies[currency]}</span>
          </div>
          <div className="break-words text-right text-sm text-[#111111]/65 @md:text-left">
            <span className="sr-only">Current minimum for {currency} </span>
            {saved === undefined ? 'No minimum' : formatReimbursementMinimum(saved, currency)}
          </div>
          <label className="col-span-2 block @md:col-span-1">
            <span className="sr-only">Set minimum for {reimbursementCurrencies[currency]}</span>
            <input type="number" inputMode="decimal" min="0.01" max="9999999999.99" step="0.01"
              value={value} placeholder="No minimum" readOnly={pending}
              onChange={event => setDrafts({ ...drafts, [currency]: event.target.value })}
              className="min-h-11 w-full rounded-lg border border-[#111111]/25 bg-white px-3 py-2 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-[#3159ff]" />
          </label>
          {isChanged(currency) && <input type="hidden" name={currency} value={value} />}
        </li>
      })}
    </ul>
    <div className="flex flex-col gap-3 border-t border-[#111111]/10 px-4 py-4 @md:flex-row @md:items-center @md:justify-between @md:px-6">
      <div className="text-sm text-[#111111]/65">
        <p>Clear a field to remove that currency’s minimum.</p>
        <p role="status" className="font-semibold text-[#111111]">{message}</p>
      </div>
      <button type="submit" disabled={pending || !hasChanges}
        className="min-h-11 shrink-0 rounded-lg bg-[#3159ff] px-5 text-sm font-semibold text-white enabled:hover:bg-action-hover disabled:opacity-50">
        {pending ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  </form>
}
