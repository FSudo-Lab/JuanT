'use client'

import { useActionState } from 'react'
import { Clock3 } from 'lucide-react'
import { requestLeaveSupportingDocument } from '../actions'

export function RequestLeaveDocument({ organizationId, requestId, requestedAt }: {
  organizationId: string; requestId: string; requestedAt?: string | null
}) {
  const [message, action, pending] = useActionState(
    requestLeaveSupportingDocument.bind(null, organizationId, requestId), '',
  )
  const requested = Boolean(requestedAt) || message.startsWith('The employee has been notified.') || message.startsWith('The employee was already notified.')

  return <div className="flex flex-col items-end gap-1">
    {requested ? <span role="status" className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[#fff1e8] px-2.5 text-[10px] font-semibold text-[#9a3412]">
      <Clock3 aria-hidden="true" className="size-3.5" />Document requested
    </span> :
      <form action={action}>
        <button disabled={pending} className="min-h-11 border border-[#111111]/20 px-3 text-xs font-semibold hover:border-[#3159ff] disabled:opacity-50">
          {pending ? 'Requesting…' : 'Request Supporting Document'}
        </button>
      </form>}
    {message && !requested && <p role="status" className="max-w-56 text-right text-xs">{message}</p>}
  </div>
}
