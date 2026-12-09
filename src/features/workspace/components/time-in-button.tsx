'use client'

import { useActionState } from 'react'
import { clockIn, type ClockInState } from '../actions'

const initialState: ClockInState = { message: '' }

export function TimeInButton({ organizationId, timedIn }: { organizationId: string; timedIn: boolean }) {
  const [state, action, pending] = useActionState(clockIn.bind(null, organizationId), initialState)
  const hasTimeIn = timedIn || state.success

  return (
    <form action={action} className="flex min-w-0 flex-col items-start gap-2">
      <button
        type="submit"
        disabled={pending || hasTimeIn}
        className="min-h-11 w-full bg-[#3159ff] px-5 py-2 text-sm font-semibold text-white hover:bg-[#2447d6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-50 @sm:w-auto"
      >
        {pending ? 'Recording…' : hasTimeIn ? 'Timed in' : 'Time In'}
      </button>
      {state.message && (
        <p role={state.success ? 'status' : 'alert'} className={state.success ? 'text-sm' : 'text-sm text-[#9a3412]'}>
          {state.message}
        </p>
      )}
    </form>
  )
}
