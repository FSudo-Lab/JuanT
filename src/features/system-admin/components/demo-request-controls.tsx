'use client'

import { useActionState } from 'react'
import { acknowledgeDemoNotifications, decideDemoRequest } from '../demo-request-actions'

const buttonClass = 'min-h-11 border border-[#111111]/20 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-50'

export function DemoRequestDecision({ requestId, canApprove }: { requestId: string; canApprove: boolean }) {
  const [feedback, action, pending] = useActionState(decideDemoRequest.bind(null, requestId), '')

  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button name="decision" value="approved" disabled={pending || !canApprove} className={buttonClass + ' bg-[#3159ff] text-white enabled:hover:bg-action-hover'}>Approve</button>
        <button name="decision" value="declined" disabled={pending} className={buttonClass + ' enabled:hover:bg-surface-hover'}>Decline</button>
      </div>
      <p role="status" className="text-sm">{pending ? 'Saving decision…' : feedback || (!canApprove && 'The preferred time has passed.')}</p>
    </form>
  )
}

export function DemoNotificationReadButton() {
  const [feedback, action, pending] = useActionState(acknowledgeDemoNotifications, '')

  return (
    <form action={action}>
      <button disabled={pending} className={buttonClass + ' enabled:hover:bg-surface-hover'}>{pending ? 'Saving…' : 'Mark notifications as read'}</button>
      <p role="status" className="text-sm">{feedback}</p>
    </form>
  )
}
