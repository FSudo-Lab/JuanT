'use client'

import { CalendarDays } from 'lucide-react'
import { useId, useRef } from 'react'

export function AuditDateField({ label, name, defaultValue, inputClassName }: {
  label: string
  name: 'from' | 'through'
  defaultValue?: string
  inputClassName: string
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  function openCalendar() {
    const input = inputRef.current
    if (!input) return

    input.focus()
    try {
      input.showPicker?.()
    } catch {
      // The focused date field still supports native date entry.
    }
  }

  return (
    <div className="grid min-w-0 gap-1.5 text-sm font-semibold">
      <label htmlFor={id}>{label}</label>
      <div className="relative min-w-0">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="date"
          defaultValue={defaultValue}
          className={`${inputClassName} block [color-scheme:light] pr-11 [&::-webkit-calendar-picker-indicator]:hidden`}
        />
        <button
          type="button"
          aria-label={`Open calendar for ${label}`}
          aria-controls={id}
          onClick={openCalendar}
          className="absolute inset-y-px right-px inline-flex w-11 items-center justify-center bg-white focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#3159ff]"
        >
          <CalendarDays aria-hidden="true" className="size-4.5" />
        </button>
      </div>
    </div>
  )
}
