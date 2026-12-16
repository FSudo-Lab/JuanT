'use client'

import { useActionState, useState } from 'react'
import type { DemoResultEmailState } from '@/lib/supabase/demo-booking'
import { acknowledgeDemoNotifications, decideDemoRequest, retryDemoResultEmail } from '../demo-request-actions'
import { meetingLinkLimit, rejectionReasonLimit, type DemoBookingDecision } from '../lib/demo-request-review'

const buttonClass = 'min-h-11 border border-[#111111]/20 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-50'
const fieldClass = 'min-h-11 w-full min-w-0 rounded-lg border border-[#111111]/25 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#3159ff]'
const emailLabels = {
  queued: 'Email pending',
  sending: 'Email send in progress',
  sent: 'Email accepted by provider',
  failed: 'Email delivery unconfirmed',
}

export function DemoRequestDecision({ requestId, canApprove }: { requestId: string; canApprove: boolean }) {
  const [feedback, action, pending] = useActionState(decideDemoRequest.bind(null, requestId), '')
  const [decision, setDecision] = useState<DemoBookingDecision>(canApprove ? 'approved' : 'declined')
  const [meetingLink, setMeetingLink] = useState('')
  const [reason, setReason] = useState('')

  return (
    <form action={action} className="min-w-0 space-y-3 border border-[#111111]/10 bg-white/60 p-3 @md:p-4">
      <fieldset disabled={pending} className="grid min-w-0 gap-3 @xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <legend className="mb-2 font-semibold">Review request</legend>
        <label className="grid min-w-0 content-start gap-1.5 font-semibold">
          Decision
          <select name="decision" className={fieldClass} value={decision}
            onChange={(event) => setDecision(event.target.value === 'approved' ? 'approved' : 'declined')}>
            <option value="approved" disabled={!canApprove}>Approve</option>
            <option value="declined">Reject</option>
          </select>
        </label>
        {decision === 'approved' ? (
          <label className="grid min-w-0 content-start gap-1.5 font-semibold">
            Meeting link
            <input name="meetingLink" type="url" required autoComplete="off" maxLength={meetingLinkLimit}
              placeholder="https://…" className={fieldClass} value={meetingLink}
              onChange={(event) => setMeetingLink(event.target.value)} />
          </label>
        ) : (
          <label className="grid min-w-0 content-start gap-1.5 font-semibold">
            Rejection reason
            <textarea name="rejectionReason" required rows={1} maxLength={rejectionReasonLimit}
              className={fieldClass + ' field-sizing-content resize-y'} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
        )}
      </fieldset>
      <p className="text-[#111111]/70">
        {canApprove ? 'The client will receive the review result and these details by email.' : 'The preferred time has passed. You can reject this request and explain why.'}
      </p>
      <button type="submit" disabled={pending || (decision === 'approved' && !canApprove)}
        className={buttonClass + ' bg-[#3159ff] text-white enabled:hover:bg-action-hover'}>
        {pending ? 'Saving and sending…' : decision === 'approved' ? 'Approve and email client' : 'Reject and email client'}
      </button>
      <p role="status" className="text-sm empty:hidden">{feedback}</p>
    </form>
  )
}

export function DemoResultEmailStatus({ requestId, state }: { requestId: string; state: DemoResultEmailState }) {
  const [feedback, action, pending] = useActionState(retryDemoResultEmail.bind(null, requestId), '')
  return (
    <div className="space-y-2 border border-[#111111]/10 p-3 @md:p-4">
      <p role="status" className="font-semibold">{emailLabels[state]}</p>
      {state !== 'sent' && (
        <form action={action} className="space-y-2">
          {state !== 'queued' && (
            <p className="text-[#111111]/70">
              Check the sender’s Sent folder before retrying. An in-progress attempt can be retried after five minutes.
            </p>
          )}
          <button type="submit" disabled={pending} className={buttonClass + ' enabled:hover:bg-surface-hover'}>
            {pending ? 'Sending…' : state === 'queued' ? 'Send result email' : 'Retry result email'}
          </button>
        </form>
      )}
      <p role="status" className="text-sm empty:hidden">{feedback}</p>
    </div>
  )
}

export function DemoNotificationReadButton() {
  const [feedback, action, pending] = useActionState(acknowledgeDemoNotifications, '')
  return (
    <form action={action}>
      <button disabled={pending} className={buttonClass + ' enabled:hover:bg-surface-hover'}>{pending ? 'Saving…' : 'Mark notifications as read'}</button>
      <p role="status" className="text-sm empty:hidden">{feedback}</p>
    </form>
  )
}
