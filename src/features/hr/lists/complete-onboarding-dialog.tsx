'use client'

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { completeOnboardingHire } from '@/features/employee-onboarding/actions'
import { defaultShift, schedulePresets, weekdayNames, type CompleteOnboardingErrors } from './onboarding-contract'
import type { HrListItem } from './contract'

type Props = {
  organizationId: string
  item: HrListItem
  departmentName: string
  onClose: () => void
  onDone: (result: { tone: 'status' | 'alert'; text: string }) => void
}

const labelClass = 'font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#111111]/60'
const inputClass = (error?: string) => 'h-10 w-full border bg-white px-3 text-sm outline-none focus:border-[#3159ff] ' + (error ? 'border-[#c2410c]' : 'border-[#111111]/15')

/** J-55: collects the employee number, company email and work schedule, then completes onboarding. */
export function CompleteOnboardingDialog({ organizationId, item, departmentName, onClose, onDone }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [days, setDays] = useState<number[]>([...schedulePresets[0].days])
  const [errors, setErrors] = useState<CompleteOnboardingErrors>({})
  const [message, setMessage] = useState('')
  const [pending, startSave] = useTransition()

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  // Rows added before Recruitment existed have no personal email, so no invitation can be sent.
  const missingEmail = !item.fields.personalEmail

  const toggleDay = (day: number) => setDays((current) => current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort())

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startSave(async () => {
      const result = await completeOnboardingHire(organizationId, item.id, data)
      if (result.completed) {
        dialogRef.current?.close()
        onDone({ tone: result.success ? 'status' : 'alert', text: (item.fields.hire ?? 'New hire') + ' – ' + result.message })
        return
      }
      setErrors(result.errors ?? {})
      setMessage(result.message)
    })
  }

  const field = (name: keyof CompleteOnboardingErrors) => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? 'complete-' + name + '-error' : undefined,
  })
  const error = (name: keyof CompleteOnboardingErrors) => errors[name] && <p id={'complete-' + name + '-error'} className="text-xs text-[#c2410c]">{errors[name]}</p>

  return (
    <dialog ref={dialogRef} aria-labelledby="complete-onboarding-title" onClose={onClose}
      className="m-auto max-h-[92dvh] w-[min(94vw,34rem)] border border-[#111111]/15 bg-[#f6f6f3] p-0 text-[#111111] backdrop:bg-[#111111]/50">
      <form onSubmit={submit} noValidate>
        <div className="flex items-start justify-between gap-4 border-b border-[#111111]/15 p-5">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#3159ff]">Complete onboarding</p>
            <h2 id="complete-onboarding-title" className="mt-1 text-xl font-semibold tracking-[-0.04em]">{item.fields.hire ?? 'New hire'}</h2>
            <p className="mt-1 text-sm text-[#111111]/60">{(item.fields.role ?? 'No role') + ' · ' + departmentName}</p>
          </div>
          <button type="button" onClick={() => dialogRef.current?.close()} className="p-1 text-[#111111]/60 hover:text-[#111111]">
            <X aria-hidden="true" className="size-4" /><span className="sr-only">Close</span>
          </button>
        </div>

        <div className="flex flex-col gap-4 p-5">
          {missingEmail && (
            <p role="alert" className="border border-[#c2410c]/30 bg-[#c2410c]/5 p-3 text-sm text-[#c2410c]">
              This new hire has no personal email from Recruitment, so the account invitation cannot be sent. Add them through Recruitment instead.
            </p>
          )}
          <p className="border border-[#3159ff]/25 bg-[#3159ff]/5 p-3 text-sm text-[#111111]/75">
            The account invitation goes to <strong className="[overflow-wrap:anywhere]">{item.fields.personalEmail ?? 'the personal email from Recruitment'}</strong>.
            They will sign in with the company email below.
          </p>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="complete-employeeNumber" className={labelClass}>Employee number *</label>
            <input id="complete-employeeNumber" name="employeeNumber" required maxLength={64} autoComplete="off" className={inputClass(errors.employeeNumber)} {...field('employeeNumber')} />
            {error('employeeNumber')}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="complete-companyEmail" className={labelClass}>Company email *</label>
            <input id="complete-companyEmail" name="companyEmail" type="email" required maxLength={254} autoComplete="off" className={inputClass(errors.companyEmail)} {...field('companyEmail')} />
            {error('companyEmail')}
          </div>

          <fieldset className="flex flex-col gap-3" {...field('schedule')}>
            <legend className={labelClass + ' mb-1.5'}>Work schedule</legend>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Schedule presets">
              {schedulePresets.map((preset) => {
                const active = preset.days.length === days.length && preset.days.every((day) => days.includes(day))
                return (
                  <button key={preset.label} type="button" aria-pressed={active} onClick={() => setDays([...preset.days])}
                    className={'min-h-9 border px-3 py-1.5 text-xs font-semibold transition-colors ' + (active ? 'border-[#111111] bg-[#111111] text-[#f6f6f3]' : 'border-[#111111]/15 text-[#111111]/70 hover:border-[#3159ff] hover:text-[#3159ff]')}>
                    {preset.label}
                  </button>
                )
              })}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {weekdayNames.map((name, index) => {
                const day = index + 1
                const checked = days.includes(day)
                return (
                  <label key={name} className={'flex min-h-10 cursor-pointer flex-col items-center justify-center border text-xs font-semibold ' + (checked ? 'border-[#3159ff] bg-[#3159ff] text-white' : 'border-[#111111]/15 bg-white text-[#111111]/70')}>
                    <input type="checkbox" name="weekday" value={day} checked={checked} onChange={() => toggleDay(day)} className="sr-only" />
                    {name}
                  </label>
                )
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="complete-start" className={labelClass}>Shift start</label>
                <input id="complete-start" name="start" type="time" defaultValue={defaultShift.start} className={inputClass(errors.schedule) + ' tabular-nums'} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="complete-end" className={labelClass}>Shift end</label>
                <input id="complete-end" name="end" type="time" defaultValue={defaultShift.end} className={inputClass(errors.schedule) + ' tabular-nums'} />
              </div>
            </div>
            <p className="text-xs text-[#111111]/55">{days.length ? days.length + ' work day' + (days.length === 1 ? '' : 's') + ' selected.' : 'No work days selected; you can set the schedule later in Employee Management.'}</p>
            {error('schedule')}
          </fieldset>

          {message && <p role="alert" className="text-sm text-[#c2410c]">{message}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-[#111111]/15 p-5">
          <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-10 border border-[#111111]/20 px-4 py-2.5 text-sm font-semibold hover:border-[#111111]">Cancel</button>
          <button type="submit" disabled={pending || missingEmail} className="min-h-10 bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-60">
            {pending ? 'Completing…' : 'Complete onboarding'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
