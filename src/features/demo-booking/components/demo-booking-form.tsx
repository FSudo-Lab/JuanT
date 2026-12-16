'use client'

import Link from 'next/link'
import parsePhoneNumber, { getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js/min'
import { ChevronDown } from 'lucide-react'
import 'flag-icons/css/flag-icons.min.css'
import { useEffect, useRef, useState, useTransition, type ChangeEvent, type FocusEvent, type FormEvent } from 'react'
import { submitDemoBooking } from '../actions'
import { enquiryFields, type BookingErrors, type BookingResult } from '../lib/booking'
import type { DemoContactCountry } from '../lib/contact-number'

const fieldGroupClassName = 'flex min-w-0 flex-col gap-1.5 text-sm font-semibold'
const fieldClassName = 'block h-12 w-full min-w-0 shrink-0 rounded-lg border border-[#111111]/25 bg-white px-3 text-base font-normal text-[#111111] focus-visible:outline-2 focus-visible:outline-[#3159ff] aria-invalid:border-[#a12b13] aria-invalid:bg-[#fff8f6] disabled:bg-[#111111]/5'
const buttonClassName = 'inline-flex min-h-12 items-center justify-center rounded-lg bg-[#3159ff] px-5 py-2.5 text-sm font-semibold text-white hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-55'

type Availability = { date: string; times: string[] } | { date: string; failed: true }

function FieldError({ name, errors }: { name: keyof BookingErrors; errors: BookingErrors }) {
  const message = errors[name]
  return message ? <p id={name + '-error'} className="text-sm font-normal text-[#a12b13]">{message}</p> : null
}

export function DemoBookingForm({ minDate, maxDate, contactCountries }: {
  minDate: string
  maxDate: string
  contactCountries: readonly DemoContactCountry[]
}) {
  const [contactCountry, setContactCountry] = useState('PH')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [slots, setSlots] = useState<Availability | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ status: BookingResult['status'] } | null>(null)
  const [errors, setErrors] = useState<BookingErrors>({})
  const [submitting, startSubmission] = useTransition()
  const feedback = useRef<HTMLDivElement>(null)
  const dateInRange = Boolean(date && date >= minDate && date <= maxDate)
  const callingCode = isSupportedCountry(contactCountry) ? '+' + getCountryCallingCode(contactCountry) : ''

  useEffect(() => {
    if (!dateInRange) return
    const controller = new AbortController()

    async function loadTimes() {
      try {
        const response = await fetch('/api/demo-booking/availability?date=' + encodeURIComponent(date), {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Availability could not be loaded')
        const { times }: { times: string[] } = await response.json()
        if (!controller.signal.aborted) setSlots({ date, times })
      } catch {
        if (!controller.signal.aborted) setSlots({ date, failed: true })
      }
    }

    void loadTimes()
    return () => controller.abort()
  }, [date, dateInRange, attempt])

  useEffect(() => {
    if (result) feedback.current?.focus()
  }, [result])

  const availability = dateInRange && slots?.date === date ? slots : null
  const times = availability && 'times' in availability ? availability.times : []
  const showFeedback = result && (result.status !== 'invalid' || Object.keys(errors).length > 0)
  const slotMessage = !dateInRange ? 'Choose a date to see available times.'
    : !availability ? 'Loading available times…'
      : 'failed' in availability ? 'Available times could not be loaded.'
        : times.length === 0 ? 'No times are available. Choose another date.'
          : 'Times are shown in Philippine time (UTC+8).'

  function reloadTimes() {
    setSlots(null)
    setTime('')
    setAttempt((current) => current + 1)
  }

  function clearEditedFieldError(event: ChangeEvent<HTMLFormElement>) {
    const name = event.target.name === 'contactCountry' ? 'contactNumber' : event.target.name as keyof BookingErrors
    if (!Object.hasOwn(errors, name)) return

    setErrors((current) => {
      const remaining = { ...current }
      delete remaining[name]
      return remaining
    })
  }

  function formatContactNumber(event: FocusEvent<HTMLInputElement>) {
    const number = event.currentTarget.value.trim()
    if (!isSupportedCountry(contactCountry) || !/^\+?[0-9(). -]+$/.test(number)) return

    const parsed = parsePhoneNumber(number, { defaultCountry: contactCountry, extract: false })
    if (!parsed?.isPossible()) return

    const formatted = parsed.formatInternational()
    event.currentTarget.value = parsed.countryCallingCode === getCountryCallingCode(contactCountry)
      ? formatted.slice(parsed.countryCallingCode.length + 2)
      : formatted
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    startSubmission(async () => {
      try {
        const next = await submitDemoBooking(form)
        setResult({ status: next.status })
        setErrors(next.status === 'invalid' ? next.errors : {})
        if (next.status === 'slot_unavailable') reloadTimes()
      } catch {
        setResult({ status: 'unavailable' })
        setErrors({})
      }
    })
  }

  if (result?.status === 'submitted') {
    return (
      <div ref={feedback} tabIndex={-1} role="status" className="min-w-0 space-y-4 rounded-xl border border-[#111111]/15 bg-white p-5 shadow-sm sm:p-8">
        <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Demo request received</h2>
        <p>Your request is pending review. The JuanT team aims to reply by email within one business day to confirm the schedule or suggest another time.</p>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline">Return to the homepage</Link>
      </div>
    )
  }

  return (
    <form method="post" onSubmit={handleSubmit} onChange={clearEditedFieldError} noValidate
      className="@container min-w-0 rounded-xl border border-[#111111]/15 bg-white p-4 shadow-sm sm:p-7">
      {showFeedback && (
        <div ref={feedback} tabIndex={-1} role="alert" className="mb-5 rounded-lg border border-[#a12b13]/30 bg-[#fff3ef] px-3 py-2.5 text-sm leading-relaxed text-[#a12b13]">
          {result.status === 'invalid' && 'Review the highlighted fields and submit again.'}
          {result.status === 'slot_unavailable' && 'That time is no longer available. Choose a different time.'}
          {result.status === 'unavailable' && 'We could not confirm receipt of your request. Check your connection and try again.'}
        </div>
      )}
      <fieldset disabled={submitting} className="grid min-w-0 items-start gap-x-5 gap-y-4 @lg:grid-cols-2">
        <legend className="mb-4 text-xl font-semibold tracking-tight">Your details</legend>
        {enquiryFields.map(({ name, label, type, autoComplete, maxLength }) => {
          const input = (
            <input id={name} name={name} type={type} autoComplete={autoComplete} maxLength={maxLength}
              className={name === 'contactNumber'
                ? 'min-w-0 flex-1 bg-transparent px-3 text-base font-normal text-[#111111] tabular-nums outline-none'
                : fieldClassName}
              required aria-invalid={Boolean(errors[name])}
              onBlur={name === 'contactNumber' ? formatContactNumber : undefined}
              aria-describedby={errors[name] ? name + '-error' : undefined} />
          )
          return (
            <div key={name} className={fieldGroupClassName + (name === 'companyAddress' ? ' @lg:col-span-2' : '')}>
              <label htmlFor={name}>{label}</label>
              {name === 'contactNumber' ? (
                <div data-invalid={Boolean(errors.contactNumber)} data-disabled={submitting}
                  className="flex h-12 min-w-0 border border-[#111111]/25 bg-white focus-within:outline-2 focus-within:outline-[#3159ff] data-[invalid=true]:border-[#a12b13] data-[invalid=true]:bg-[#fff8f6] data-[disabled=true]:bg-[#111111]/5">
                  <div className="relative flex shrink-0">
                    <select name="contactCountry" value={contactCountry} aria-label="Country calling code"
                      onChange={(event) => setContactCountry(event.target.value)}
                      className="peer absolute inset-0 size-full cursor-pointer bg-white text-[#111111] opacity-0 [color-scheme:only_light] disabled:cursor-not-allowed">
                      {contactCountries.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                    </select>
                    <div aria-hidden="true"
                      className="pointer-events-none flex items-center gap-1.5 px-3 text-base font-normal text-[#111111] peer-focus-visible:text-[#3159ff]">
                      <span className={'fi fi-' + contactCountry.toLowerCase() + ' shrink-0'} />
                      <span className="tabular-nums">{callingCode}</span>
                      <ChevronDown className="size-3.5 shrink-0" />
                    </div>
                  </div>
                  <span aria-hidden="true" className="h-6 w-px shrink-0 self-center bg-[#111111]/25" />
                  {input}
                </div>
              ) : input}
              <FieldError name={name} errors={errors} />
            </div>
          )
        })}
        <div className={fieldGroupClassName}>
          <label htmlFor="employeeCount">Number of employees</label>
          <input id="employeeCount" name="employeeCount" type="number" inputMode="numeric" min={1} max={1000000} step={1}
            className={fieldClassName} required aria-invalid={Boolean(errors.employeeCount)}
            aria-describedby={errors.employeeCount ? 'employeeCount-error' : undefined} />
          <FieldError name="employeeCount" errors={errors} />
        </div>
      </fieldset>

      <fieldset disabled={submitting} className="mt-7 grid min-w-0 items-start gap-x-5 gap-y-4 @lg:grid-cols-2">
        <legend className="mb-4 w-full border-t border-[#111111]/15 pt-5 text-xl font-semibold tracking-tight">Preferred schedule</legend>
        <div className={fieldGroupClassName}>
          <label htmlFor="date">Preferred date</label>
          <input id="date" name="date" type="date" value={date} min={minDate} max={maxDate}
            className={fieldClassName + ' [color-scheme:light] [&::-webkit-date-and-time-value]:text-left'} required aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'date-error' : undefined}
            onChange={(event) => { setDate(event.target.value); reloadTimes() }} />
          <FieldError name="date" errors={errors} />
        </div>
        <div className={fieldGroupClassName}>
          <label htmlFor="time">Preferred time</label>
          <select id="time" name="time" value={time} onChange={(event) => setTime(event.target.value)}
            className={fieldClassName} required disabled={!times.length} aria-invalid={Boolean(errors.time)}
            aria-describedby={errors.time ? 'time-hint time-error' : 'time-hint'}>
            <option value="">Select a time</option>
            {times.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
          </select>
          <p id="time-hint" role="status" className="font-normal text-[#111111]/70">{slotMessage}</p>
          {availability && 'failed' in availability && (
            <button type="button" onClick={reloadTimes} className="min-h-11 self-start text-[#3159ff] underline">Retry available times</button>
          )}
          <FieldError name="time" errors={errors} />
        </div>
      </fieldset>

      <p className="mt-6 text-sm leading-relaxed text-[#111111]/70">JuanT uses these details to review your request and contact you about the demo.</p>
      <button type="submit" disabled={submitting} className={buttonClassName + ' mt-4 w-full @lg:w-auto'}>
        {submitting ? 'Submitting…' : 'Submit demo request'}
      </button>
    </form>
  )
}
