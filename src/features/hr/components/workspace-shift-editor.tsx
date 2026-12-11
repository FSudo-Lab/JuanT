'use client'

import { CalendarClock, Check, X } from 'lucide-react'
import { useActionState, useEffect, useId, useRef, useState } from 'react'
import type { WorkspaceShift } from '@/features/workspace/lib/workspace-calendar'
import { saveEmployeeShift } from '../workspace-shift-actions'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff]'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-55 ' + focus
const timeInput = 'min-h-12 w-full min-w-0 rounded-xl border border-[#111111]/20 bg-white px-3 text-base font-normal tabular-nums [color-scheme:light] ' + focus

type EditorProps = { organizationId: string; employeeId: string; employeeName: string; shifts: WorkspaceShift[] }
type EditorResult = Awaited<ReturnType<typeof saveEmployeeShift>> & { day: number }
const initialResult: EditorResult = { message: '', day: 0 }

function getDraft(day: number, shifts: WorkspaceShift[] = []) {
  const shift = shifts.find(({ weekday }) => weekday === day)
  return { day, start: shift?.start ?? '08:00', end: shift?.end ?? '17:00' }
}

function ScheduleForm({ organizationId, employeeId, employeeName, shifts, titleId, close }: EditorProps & {
  titleId: string; close: () => void
}) {
  const [draft, setDraft] = useState(() => getDraft(shifts[0]?.weekday ?? 1, shifts))
  const [result, formAction, pending] = useActionState(async (previous: EditorResult, form: FormData) => {
    const response = await saveEmployeeShift(organizationId, employeeId, previous, form)
    const day = Number(form.get('weekday'))
    if (response.success && form.get('operation') === 'clear') setDraft(getDraft(day))
    return { ...response, day }
  }, initialResult)
  const selectedDay = days[draft.day - 1]
  const current = shifts.find(({ weekday }) => weekday === draft.day)
  const overnight = draft.start && draft.end && draft.end < draft.start

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-[#111111]/10 px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <h3 id={titleId} className="text-xl font-semibold tracking-tight">Edit schedule</h3>
          <p className="mt-1 text-sm text-[#111111]/70 [overflow-wrap:anywhere]">{employeeName} · Asia/Manila</p>
        </div>
        <button type="button" onClick={close} aria-label="Close schedule editor"
          className={'grid size-11 shrink-0 place-items-center rounded-full text-[#111111]/75 hover:bg-[#f1f3f7] ' + focus}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <form action={formAction} className="space-y-4 p-4 sm:p-6">
        <fieldset disabled={pending} className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">Working day</legend>
          <div className="grid min-w-0 grid-cols-4 gap-1.5 sm:grid-cols-7">
            {days.map((day, index) => {
              const value = index + 1
              const assigned = shifts.some(({ weekday }) => weekday === value)
              return (
                <label key={day} className="min-w-0">
                  <input type="radio" name="weekday" value={value} checked={draft.day === value}
                    onChange={() => setDraft(getDraft(value, shifts))} className="peer sr-only" />
                  <span className="flex min-h-11 cursor-pointer flex-wrap items-center justify-center gap-0.5 rounded-xl border border-[#111111]/15 px-1 py-1.5 text-xs font-semibold hover:bg-[#f4f6fb] peer-checked:border-[#3159ff] peer-checked:bg-[#edf1ff] peer-checked:text-[#2447ad] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#3159ff] peer-disabled:cursor-wait">
                    <span aria-hidden="true">{day.slice(0, 3)}</span>
                    <span className="sr-only">{day}{assigned ? ', shift assigned' : ''}</span>
                    {assigned && <Check aria-hidden="true" className="size-3 shrink-0" />}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
        <fieldset disabled={pending} className="min-w-0 rounded-2xl bg-[#f4f6fb] px-3 pt-2 pb-3 sm:px-4">
          <legend className="px-1 text-sm font-semibold">{selectedDay} shift</legend>
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
            <label className="grid min-w-0 gap-1 text-sm font-semibold">
              Shift start
              <input name="start" type="time" required value={draft.start} className={timeInput}
                onChange={(event) => setDraft({ ...draft, start: event.target.value })} />
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-semibold">
              Shift end
              <input name="end" type="time" required value={draft.end} className={timeInput}
                onChange={(event) => setDraft({ ...draft, end: event.target.value })} />
            </label>
          </div>
          {overnight && <p className="mt-2 text-xs text-[#111111]/70">This shift ends the following day.</p>}
        </fieldset>
        {result.message && result.day === draft.day && (
          <p role={result.success ? 'status' : 'alert'} className={'rounded-xl px-3 py-2 text-sm ' + (result.success
            ? 'bg-[#e9f5eb] text-[#20522f]' : 'bg-[#fff0e8] text-[#943308]')}>{result.message}</p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-[#111111]/10 pt-4">
          <button type="submit" name="operation" value="save" disabled={pending}
            className={button + ' bg-[#3159ff] text-white enabled:hover:bg-action-hover'}>{pending ? 'Saving…' : 'Save shift'}</button>
          {current && (
            <button type="submit" name="operation" value="clear" formNoValidate disabled={pending}
              className={button + ' border border-[#111111]/15 text-[#943308] hover:bg-[#fff0e8]'}>Remove shift</button>
          )}
          <button type="button" onClick={close} className={button + ' ml-auto text-[#111111]/75 hover:bg-[#f4f6fb]'}>Done</button>
        </div>
      </form>
    </>
  )
}

export function WorkspaceShiftEditor(props: EditorProps) {
  const [editing, setEditing] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (editing && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [editing])

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setEditing(true)}
        className={button + ' bg-white text-[#2447ad] shadow-sm ring-1 ring-[#3159ff]/20 hover:bg-[#eef2ff]'}>
        <CalendarClock aria-hidden="true" className="size-4" />
        Edit schedule<span className="sr-only"> for {props.employeeName}</span>
      </button>
      <dialog ref={dialog} aria-labelledby={titleId}
        onClose={() => {
          setEditing(false)
          trigger.current?.focus()
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-[#111111]/12 bg-white p-0 text-[#111111] shadow-2xl backdrop:bg-[#111111]/45 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)]">
        {editing && <ScheduleForm {...props} titleId={titleId} close={() => dialog.current?.close()} />}
      </dialog>
    </>
  )
}

