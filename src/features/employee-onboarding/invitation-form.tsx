'use client'

import { useActionState } from 'react'
import { issueEmployeeInvitation } from './actions'

const input = 'min-h-11 w-full rounded-lg border border-[#111111]/20 bg-white px-3 text-sm'

export function EmployeeInvitationForm({ organizationId, employeeId = null }: {
  organizationId: string; employeeId?: string | null
}) {
  const [result, action, pending] = useActionState(issueEmployeeInvitation.bind(null, organizationId, employeeId), null)
  return (
    <form action={action} className="grid gap-3">
      {!employeeId && (
        <div className="grid gap-3 @md:grid-cols-3">
          <label className="grid gap-1 text-sm font-medium">Employee number
            <input className={input} name="employeeNumber" maxLength={64} required />
          </label>
          <label className="grid gap-1 text-sm font-medium">Full name
            <input className={input} name="name" maxLength={150} autoComplete="off" required />
          </label>
          <label className="grid gap-1 text-sm font-medium">Work email
            <input className={input} name="email" type="email" maxLength={254} autoComplete="off" required />
          </label>
        </div>
      )}
      <button className="min-h-11 justify-self-start rounded-lg bg-[#111111] px-4 text-sm font-semibold text-white disabled:opacity-60"
        disabled={pending}>
        {pending ? 'Sending…' : employeeId ? 'Resend invitation' : 'Add employee and send invitation'}
      </button>
      {result && <p role={result.success ? 'status' : 'alert'} className="text-sm [overflow-wrap:anywhere]">{result.message}</p>}
    </form>
  )
}
