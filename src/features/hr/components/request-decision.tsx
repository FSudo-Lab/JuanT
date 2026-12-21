'use client'

import { startTransition, useActionState, useEffect, useId, useRef, useState } from 'react'
import { useConfirm } from '@/components/dashboard/confirm-dialog'
import { decideEmployeeRequest } from '../actions'

export function RequestDecision({ organizationId, requestId, requireDeclineReason }: { organizationId: string; requestId: string; requireDeclineReason: boolean }) {
  const [message, action, pending] = useActionState(decideEmployeeRequest.bind(null, organizationId, requestId), '')
  const [declining, setDeclining] = useState(false)
  const approvalErrorId = useId()
  const approvalBlocked = message === 'Supporting documents are still missing.'
  const [showApprovalError, setShowApprovalError] = useState(false)
  const approvalFeedback = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!approvalBlocked || pending) {
      setShowApprovalError(false)
      return
    }
    setShowApprovalError(true)
    const timeout = window.setTimeout(() => setShowApprovalError(false), 5000)
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !approvalFeedback.current?.contains(event.target)) setShowApprovalError(false)
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('pointerdown', dismissOutside)
    }
  }, [approvalBlocked, pending])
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
      <span ref={approvalFeedback} className="relative inline-flex">
        <button type="button" aria-describedby={showApprovalError ? approvalErrorId : undefined}
          onClick={() => void choose('Approved')} disabled={pending || declining}
          className="min-h-11 bg-[#3159ff] px-3 text-xs font-semibold text-white enabled:hover:bg-action-hover disabled:opacity-50">Approve</button>
        {showApprovalError && <span id={approvalErrorId} role="alert"
          className="absolute bottom-full -left-20 z-50 mb-2 w-44 max-w-[calc(100vw-2rem)] border border-[#e83b3f] bg-white p-2 text-left sm:left-auto sm:right-0 sm:w-80">
          <span aria-hidden="true" className="absolute -bottom-2 left-28 size-0 border-x-[8px] border-t-[8px] border-x-transparent border-t-[#e83b3f] sm:left-auto sm:right-5" />
          <span className="block whitespace-normal bg-[#e83b3f] px-3 py-2 text-xs font-medium leading-relaxed text-white sm:whitespace-nowrap">
            {message}
          </span>
        </span>}
      </span>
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
    {!approvalBlocked && <p role="status" className={pending || message ? 'mt-2 text-xs' : 'sr-only'}>{pending ? 'Saving decision...' : message}</p>}
  </div>
}
