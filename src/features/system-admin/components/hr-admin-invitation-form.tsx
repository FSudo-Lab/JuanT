'use client'

import { useActionState, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Panel } from '@/components/dashboard/primitives'
import { sendHrAdminInvitation } from '../hr-invitation-actions'

export function HrAdminInvitationForm() {
  const [email, setEmail] = useState('')
  const [result, submit, pending] = useActionState(
    async (previous: { success: boolean; message: string }, form: FormData) => {
      const next = await sendHrAdminInvitation(previous, form)
      if (next.success) setEmail('')
      return next
    },
    { success: false, message: '' },
  )

  return (
    <Panel title="Invite HR Admin" description="Email a registration link to the HR Admin who will set up the company workspace.">
      <form action={submit} className="space-y-3 p-5 sm:p-6" aria-busy={pending}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex w-full max-w-md flex-col gap-2 text-sm font-semibold">
            Work email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-h-11 border border-[#111111]/20 bg-white px-3 text-sm outline-none focus:border-[#3159ff] focus:ring-2 focus:ring-[#3159ff]/20"
            />
          </label>
          <button type="submit" disabled={pending} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 bg-[#3159ff] px-5 text-sm font-semibold text-white enabled:hover:bg-action-hover disabled:opacity-60">
            <UserPlus aria-hidden="true" className="size-4" />
            {pending ? 'Sending…' : 'Send invitation'}
          </button>
        </div>
        {result.message && <p className={`text-sm ${result.success ? 'text-[#111111]/75' : 'text-red-700'}`} role={result.success ? 'status' : 'alert'}>{result.message}</p>}
      </form>
    </Panel>
  )
}
