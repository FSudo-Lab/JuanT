'use client'

import { Clock3, LogOut } from 'lucide-react'
import { useActionState, useEffect, useState } from 'react'
import { formatWorkspaceTimestamp, workspaceTimeZone } from '../lib/workspace-calendar'
import { recordWorkspacePunch, type ClockInState } from '../actions'

const initialState: ClockInState = { message: '' }
const calendar = new Intl.DateTimeFormat('en-PH', {
  timeZone: workspaceTimeZone, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
})
const clock = new Intl.DateTimeFormat('en-PH', {
  timeZone: workspaceTimeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
})

export function AttendanceClock({ organizationId, initialTime, open }: {
  organizationId: string; initialTime: string; open: { id: string; clock_in_at: string } | null
}) {
  const [tickedTime, setTickedTime] = useState<string | null>(null)
  const [state, action, pending] = useActionState(recordWorkspacePunch.bind(null, organizationId), initialState)
  const now = new Date(tickedTime ?? initialTime)

  useEffect(() => {
    const start = performance.now()
    const serverTime = Date.parse(initialTime)
    const timer = window.setInterval(() => {
      setTickedTime(new Date(serverTime + performance.now() - start).toISOString())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [initialTime])

  return (
    <div className="p-4 @lg:p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-[#111111]/60">Philippine time · Asia/Manila</p>
      <div className="mt-3 flex min-w-0 flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="text-sm font-semibold tabular-nums">{calendar.format(now)}</p>
          <time dateTime={now.toISOString()} className="mt-1 block text-3xl font-semibold tracking-tight tabular-nums @lg:text-5xl">
            {clock.format(now)}
          </time>
          {open && <p className="mt-2 text-sm">Timed in at <time dateTime={open.clock_in_at} className="tabular-nums">{formatWorkspaceTimestamp(open.clock_in_at)}</time></p>}
        </div>
        <form action={action} className="w-full min-w-0 @sm:w-auto">
          {open && <input type="hidden" name="attendanceId" value={open.id} />}
          <button type="submit" name="direction" value={open ? 'out' : 'in'} disabled={pending}
            className={'inline-flex min-h-11 w-full items-center justify-center gap-2 px-5 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-50 ' + (open ? 'bg-[#111111] enabled:hover:bg-dark-action-hover' : 'bg-[#3159ff] enabled:hover:bg-action-hover')}>
            {open ? <LogOut className="size-4" aria-hidden="true" /> : <Clock3 className="size-4" aria-hidden="true" />}
            {pending ? 'Recording…' : open ? 'Time Out' : 'Time In'}
          </button>
          {state.message && (
            <p className={'mt-2 text-sm ' + (state.success ? 'text-[#111111]' : 'text-[#9a3412]')}
              role={state.success ? 'status' : 'alert'}>{state.message}</p>
          )}
        </form>
      </div>
    </div>
  )
}
