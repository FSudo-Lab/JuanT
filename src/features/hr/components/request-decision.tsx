'use client'

import { startTransition, useActionState } from 'react'
import { useConfirm } from '@/components/dashboard/confirm-dialog'
import { decideEmployeeRequest } from '../actions'

export function RequestDecision({ organizationId, requestId }: { organizationId: string; requestId: string }) {
  const [message, action, pending] = useActionState(decideEmployeeRequest.bind(null, organizationId, requestId), '')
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
    <div className="flex justify-end gap-2 whitespace-nowrap">
      <button type="button" onClick={() => void choose('Approved')} disabled={pending} className="min-h-8 bg-[#3159ff] px-3 text-xs font-semibold text-white hover:bg-[#2447d6] disabled:opacity-50">Approve</button>
      <button type="button" onClick={() => void choose('Declined')} disabled={pending} className="min-h-8 border border-[#111111]/20 px-3 text-xs hover:border-[#3159ff] disabled:opacity-50">Decline</button>
    </div>
    <p role="status" className={pending || message ? 'mt-2 text-xs' : 'sr-only'}>{pending ? 'Saving decision...' : message}</p>
  </div>
}
