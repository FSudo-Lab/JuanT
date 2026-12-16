'use client'

import { startTransition, useActionState, useState } from 'react'
import { useConfirm } from '@/components/dashboard/confirm-dialog'
import { decideEmployeeRequest } from '../actions'

export function RequestDecision({ organizationId, requestId, requireDeclineReason }: { organizationId: string; requestId: string; requireDeclineReason: boolean }) {
  const [message, action, pending] = useActionState(decideEmployeeRequest.bind(null, organizationId, requestId), '')
  const [declining, setDeclining] = useState(false)
  const confirm = useConfirm()

  async function choose(decision: 'Approved' | 'Declined') {
    const approving = decision === 'Approved'
    const accepted = await confirm({
      title: approving ? 'Approve this request?' : 'Decline this request?',
      description: `The employee will see the status change to ${decision}.`,
      confirmLabel: approving ? 'Yes, approve' : 'Yes, decline',
      tone: approving ? 'primary' : 'danger',
    })
    if (!accepted) return
    const form = new FormData()
    form.set('decision', decision)
    startTransition(() => action(form))
  }

  return <div>
    <div className="flex flex-wrap gap-2 @3xl:justify-end">
      <button type="button" onClick={() => void choose('Approved')} disabled={pending || declining} className="min-h-11 bg-[#3159ff] px-3 text-xs font-semibold text-white enabled:hover:bg-action-hover disabled:opacity-50">Approve</button>
      <button type="button" onClick={() => requireDeclineReason ? setDeclining(true) : void choose('Declined')} disabled={pending || declining} className="min-h-11 border border-[#111111]/20 px-3 text-xs hover:border-[#3159ff] disabled:opacity-50">Decline</button>
    </div>
    {declining && <form action={action} onReset={event => event.preventDefault()} className="mt-3 space-y-2 text-left">
      <input type="hidden" name="decision" value="Declined" />
      <label className="block text-xs font-semibold">Decline reason
        <textarea name="decline_reason" required maxLength={2000} autoFocus readOnly={pending}
          className="mt-1 block min-h-16 w-full min-w-0 border border-[#111111]/40 bg-white p-2 text-sm" />
      </label>
      <p className="text-xs">The employee can see this reason.</p>
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="min-h-11 border border-[#111111]/20 px-2 text-xs font-semibold">Confirm decline</button>
        <button type="button" disabled={pending} onClick={() => setDeclining(false)} className="min-h-11 px-2 text-xs underline">Cancel</button>
      </div>
    </form>}
    <p role="status" className={pending || message ? 'mt-2 text-xs' : 'sr-only'}>{pending ? 'Saving decision...' : message}</p>
  </div>
}
