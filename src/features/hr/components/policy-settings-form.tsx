'use client'

import { Fragment, startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, Plus, Search, Trash2 } from 'lucide-react'
import { Panel, StatusBadge, statusTone } from '@/components/dashboard/primitives'
import { ResponsiveTable, TableCellLabel } from '@/components/dashboard/responsive-table'
import { saveCompanyPolicies } from '@/features/hr/actions'
// ISO 3166 country and top-level subdivision names from pycountry 26.2.16.
import policyRegions from '../lib/policy-regions.json'
import { emptyPolicies, leaveDocumentRule, leaveTypes, policyCategories, type CompanyPolicies, type PolicySnapshot, type PolicyState } from '../lib/policy-contract'

const control = 'mt-2 block min-h-11 w-full min-w-0 border border-[#111111]/30 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-[#3159ff]'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 border border-[#111111]/30 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#3159ff] disabled:opacity-50'
const ruleAction = 'min-h-11 px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#3159ff]'
const secondaryRuleAction = 'border border-[#111111]/20 text-[#111111]/70 hover:border-[#111111] hover:text-[#111111]'
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, index, 1)))
)
const twoDigits = (value: number) => String(value).padStart(2, '0')
const ruleExamples = {
  Attendance: ['Clock-in grace period', 'Employees have 10 minutes after their scheduled start time to clock in.'],
  Leave: ['Vacation request notice', 'Submit vacation requests at least 3 working days before the first day off.'],
  Overtime: ['Overtime approval', 'Get manager approval before working overtime.'],
  Payroll: ['Payroll cutoff', 'Submit payroll corrections by the 15th of each month.'],
  Other: ['Equipment returns', 'Return company equipment on your last working day.'],
}
const timeZones = [
  ['Asia/Manila', 'Philippines'],
  ['Asia/Singapore', 'Singapore'],
  ['Asia/Tokyo', 'Japan'],
  ['Asia/Shanghai', 'China'],
  ['Asia/Kolkata', 'India'],
  ['Asia/Dubai', 'United Arab Emirates'],
  ['Australia/Sydney', 'Eastern Australia'],
  ['Pacific/Auckland', 'New Zealand'],
  ['Europe/London', 'United Kingdom'],
  ['Europe/Paris', 'Central Europe'],
  ['Africa/Johannesburg', 'South Africa'],
  ['Africa/Nairobi', 'East Africa'],
  ['America/Sao_Paulo', 'Eastern Brazil'],
  ['America/Mexico_City', 'Central Mexico'],
  ['America/Toronto', 'Eastern Canada'],
  ['America/New_York', 'Eastern United States'],
  ['America/Chicago', 'Central United States'],
  ['America/Los_Angeles', 'Pacific United States'],
  ['UTC', 'Coordinated Universal Time'],
]
const countries = Object.keys(policyRegions)
type PolicySection = 'rules' | 'calendar' | 'holidays' | 'leaveDocuments'
const sectionLabels = { rules: 'policy rules', calendar: 'company calendar', holidays: 'company holidays', leaveDocuments: 'supporting document requirements' }

function sectionSettings(section: PolicySection, source: CompanyPolicies) {
  if (section === 'leaveDocuments') return { leaveDocuments: source.leaveDocuments }
  if (section === 'rules') return { rules: source.rules }
  if (section === 'holidays') return { holidays: source.holidays }
  const { country, region, timeZone, countingMethod, workingDays, excludeHolidays } = source
  return { country, region, timeZone, countingMethod, workingDays, excludeHolidays }
}

export function PolicySettingsForm({ organizationId, initial }: { organizationId: string; initial: PolicySnapshot | null }) {
  const [saved, setSaved] = useState<PolicySnapshot>(initial ?? { revision: 0, settings: emptyPolicies(), updated_at: null })
  const [values, setValues] = useState(saved.settings)
  const [state, action, pending] = useActionState(saveCompanyPolicies.bind(null, organizationId), { message: '' } as PolicyState)
  const feedback = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const submittedSection = useRef<PolicySection | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [ruleFilter, setRuleFilter] = useState<'All' | 'Enabled' | 'Disabled'>('All')
  const [ruleSearch, setRuleSearch] = useState('')
  const [editingRule, setEditingRule] = useState<string | null>(null)
  const enabledCount = values.rules.filter(rule => rule.enabled).length
  const search = ruleSearch.trim().toLowerCase()
  const visibleRules = values.rules.map((rule, index) => ({ rule, index })).filter(({ rule }) =>
    (rule.id === editingRule || (
      (ruleFilter === 'All' || rule.enabled === (ruleFilter === 'Enabled')) &&
      [rule.name, rule.category, rule.value].some(value => value.toLowerCase().includes(search))
    ))
  )
  const savedDate = saved.updated_at ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(saved.updated_at)) : '—'
  const matchingCountry = countries.find(country => country.toLowerCase() === values.country.trim().toLowerCase())
  const regions = matchingCountry ? policyRegions[matchingCountry as keyof typeof policyRegions] : []
  const dirty = JSON.stringify(values) !== JSON.stringify(saved.settings)

  useEffect(() => {
    const section = submittedSection.current
    const snapshot = state.snapshot
    if (snapshot && section) {
      setSaved(snapshot)
      setValues(current => ({ ...current, ...sectionSettings(section, snapshot.settings) }))
      if (section === 'rules') setEditingRule(null)
    }
    submittedSection.current = null
    if (state.message) feedback.current?.focus()
  }, [state])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function update<K extends keyof CompanyPolicies>(key: K, value: CompanyPolicies[K]) { setValues(current => ({ ...current, [key]: value })) }
  function field(key: string, label: string, input: ReactNode) {
    const error = state.errors?.[key]
    return <div className="min-w-0"><label htmlFor={key} className="text-sm font-semibold">{label}</label>{input}{error && <p id={`${key}-error`} className="mt-2 text-sm text-[#9a3412]">{error}</p>}</div>
  }
  const attrs = (key: string) => ({ id: key, 'aria-invalid': Boolean(state.errors?.[key]), 'aria-describedby': state.errors?.[key] ? `${key}-error` : undefined })
  function remove(kind: 'rules' | 'holidays', id: string, name: string) {
    if (!window.confirm(`Remove ${name || (kind === 'rules' ? 'this rule' : 'this holiday')}? The removal takes effect when you save changes.`)) return
    if (kind === 'rules') update('rules', values.rules.filter(row => row.id !== id))
    else update('holidays', values.holidays.filter(row => row.id !== id))
    setAnnouncement('Entry removed from the draft. Save changes to confirm.')
  }
  function focusLast(kind: string, index: number) { requestAnimationFrame(() => document.getElementById(`${kind}.${index}.name`)?.focus()) }
  function focusError(key: string) {
    const match = /^rules\.(\d+)\./.exec(key)
    const rule = match && values.rules[Number(match[1])]
    if (rule) setEditingRule(rule.id)
    requestAnimationFrame(() => (document.getElementById(key) ?? form.current)?.focus())
  }

  function saveSection(section: PolicySection) {
    if (submittedSection.current || state.conflict || (!saved.revision && section !== 'calendar')) return
    submittedSection.current = section
    const data = new FormData()
    data.set('revision', String(saved.revision))
    data.set('settings', JSON.stringify({ ...saved.settings, ...sectionSettings(section, values) }))
    startTransition(() => action(data))
  }

  function sectionFooter(section: PolicySection) {
    const changed = JSON.stringify(sectionSettings(section, values)) !== JSON.stringify(sectionSettings(section, saved.settings))
    const needsCalendar = !saved.revision && section !== 'calendar'
    return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#111111]/15 p-4 @3xl:px-6">
      <p className="text-sm text-[#111111]/70">{needsCalendar ? 'Save the company calendar first.' : changed ? 'Unsaved changes' : ''}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={!changed || pending} className={button} onClick={() => {
          setValues(current => ({ ...current, ...sectionSettings(section, saved.settings) }))
          if (section === 'rules') setEditingRule(null)
          setAnnouncement(`Unsaved ${sectionLabels[section]} changes discarded.`)
        }}>Cancel changes</button>
        <button type="button" onClick={() => saveSection(section)} aria-label={`Save ${sectionLabels[section]}`}
          disabled={!changed || needsCalendar || pending || state.conflict}
          className={`${button} border-[#3159ff] bg-[#3159ff] text-white enabled:hover:bg-action-hover`}>
          {pending && submittedSection.current === section ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  }

  return <form ref={form} onSubmit={event => event.preventDefault()} className="flex min-w-0 flex-col gap-6">
    <p role="status" className="sr-only">{announcement}</p>
    {state.message && <div ref={feedback} tabIndex={-1} role={state.snapshot ? 'status' : 'alert'} className="rounded-lg border border-[#111111]/30 p-4 text-sm focus-visible:outline-2 focus-visible:outline-[#3159ff]">
      <p>{state.message}</p>
      {state.errors && <ul className="mt-2 list-inside list-disc">{Object.entries(state.errors).map(([key, error]) => <li key={key}><a className="underline" href={`#${key}`} onClick={event => { event.preventDefault(); focusError(key) }}>{error}</a></li>)}</ul>}
      {state.conflict && <button type="button" className={`${button} mt-3`} onClick={() => { if (!dirty || window.confirm('Discard your unsaved edits and load the latest company policies?')) window.location.reload() }}>Reload latest settings</button>}
    </div>}
    <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6 disabled:opacity-60">
      <legend className="sr-only">Company policies</legend>
      <Panel title="Policy rules" description="Review and manage your company’s written policies. Use Save changes to apply edits." action={
          <button type="button" disabled={values.rules.length >= 100} className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#3159ff] px-4 py-2.5 text-sm font-semibold text-white transition-colors enabled:hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-50" onClick={() => {
            const id = crypto.randomUUID()
            update('rules', [...values.rules, { id, name: '', category: 'Leave', value: '', enabled: true }])
            setEditingRule(id)
            focusLast('rules', values.rules.length)
          }}><Plus aria-hidden="true" className="size-4" />Add policy rule</button>
      }>
        <div className="flex min-w-0 flex-col gap-4 border-b border-[#111111]/15 p-4 @xl:flex-row @xl:items-center @xl:justify-between @3xl:p-6">
          <div role="group" aria-label="Filter policy rules by status" className="flex flex-wrap gap-2">
            {(['All', 'Enabled', 'Disabled'] as const).map((filter, index) => (
              <button key={filter} type="button" aria-pressed={ruleFilter === filter} onClick={() => { setRuleFilter(filter); setEditingRule(null) }}
                className={`inline-flex min-h-11 items-center gap-2 border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#3159ff] ${ruleFilter === filter ? 'border-[#111111] bg-[#111111] text-[#f6f6f3]' : 'border-[#111111]/15 text-[#111111]/70 hover:border-[#3159ff] hover:text-[#3159ff]'}`}>
                {filter} <span className={`font-mono text-[10px] ${ruleFilter === filter ? 'text-white/60' : 'text-[#111111]/40'}`}>{[values.rules.length, enabledCount, values.rules.length - enabledCount][index]}</span>
              </button>
            ))}
          </div>
          <label className="relative block w-full min-w-0 @xl:w-56">
            <span className="sr-only">Search policy rules</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#111111]/40" />
            <input type="search" value={ruleSearch} onChange={event => { setRuleSearch(event.target.value); setEditingRule(null) }} placeholder="Search…" className="min-h-11 w-full min-w-0 border border-[#111111]/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#3159ff]" />
          </label>
        </div>
        <ResponsiveTable label="Policy rules">
          <thead role="rowgroup" className="bg-[#111111]/[0.03] font-mono text-[10px] uppercase tracking-[0.12em] text-[#111111]/50">
            <tr role="row" className="border-b border-[#111111]/15">
              {['Setting', 'Category', 'Value', 'Last saved', 'Status', 'Actions'].map(label => (
                <th key={label} role="columnheader" scope="col" className={`px-3 py-3 font-bold ${label === 'Actions' ? 'w-40 text-right' : ''}`}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="@3xl:divide-y @3xl:divide-[#111111]/15">
            {!visibleRules.length && <tr role="row"><td role="cell" colSpan={6} className="px-6 py-12 text-center text-sm text-[#111111]/50">{values.rules.length ? 'No policy rules match your search or filter.' : 'No policy rules yet. Select Add policy rule to get started.'}</td></tr>}
            {visibleRules.map(({ rule, index }) => {
              const key = `rules.${index}`
              const [exampleName, exampleText] = ruleExamples[rule.category]
              const change = (patch: Partial<typeof rule>) => update('rules', values.rules.map(row => row.id === rule.id ? { ...row, ...patch } : row))
              const persisted = saved.settings.rules.find(item => item.id === rule.id)
              const editing = editingRule === rule.id
              const status = rule.enabled ? 'Enabled' : 'Disabled'
              return <Fragment key={rule.id}>
                <tr role="row" className="transition-colors hover:bg-white">
                  <th role="rowheader" scope="row" className="px-3 py-4 font-semibold">{rule.name || 'New policy rule'}</th>
                  <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Category</TableCellLabel>{rule.category}</td>
                  <td role="cell" data-wide data-preserve-lines className="whitespace-pre-wrap px-3 py-4 text-[#111111]/70"><TableCellLabel>Value</TableCellLabel>{rule.value || '—'}</td>
                  <td role="cell" className="px-3 py-4 text-[#111111]/70"><TableCellLabel>Last saved</TableCellLabel>{persisted ? savedDate : '—'}</td>
                  <td role="cell" className="px-3 py-4"><TableCellLabel>Status</TableCellLabel><StatusBadge tone={statusTone(status)}>{status}</StatusBadge></td>
                  <td role="cell" data-wide className="px-3 py-4"><div className="flex flex-wrap gap-2 @3xl:justify-end">
                    <button type="button" aria-expanded={editing} className={`${ruleAction} ${secondaryRuleAction}`} onClick={() => { setEditingRule(editing ? null : rule.id); if (!editing) focusLast('rules', index) }}>{editing ? 'Close' : 'Edit'}</button>
                    <button type="button" className={`${ruleAction} ${rule.enabled ? secondaryRuleAction : 'bg-[#3159ff] text-white hover:bg-action-hover'}`} onClick={() => { change({ enabled: !rule.enabled }); setAnnouncement(`Rule ${rule.enabled ? 'disabled' : 'enabled'} in the draft. Save changes to apply.`) }}>{rule.enabled ? 'Disable' : 'Enable'}</button>
                  </div></td>
                </tr>
                {editing && <tr role="row"><td role="cell" colSpan={6} className="p-4"><fieldset className="grid w-full min-w-0 gap-4 rounded-xl border border-[#111111]/20 p-3 @md:grid-cols-2 @3xl:p-4"><legend className="max-w-full break-words px-1 text-sm font-semibold">{persisted?.name ?? 'New policy rule'}</legend>
                {field(`${key}.name`, 'Rule name *', <input {...attrs(`${key}.name`)} required maxLength={100} placeholder={`e.g. ${exampleName}`} value={rule.name} onChange={event => change({ name: event.target.value })} className={control} />)}
                {field(`${key}.category`, 'Category *', <select {...attrs(`${key}.category`)} value={rule.category} onChange={event => change({ category: event.target.value as typeof rule.category })} className={control}>{policyCategories.map(category => <option key={category}>{category}</option>)}</select>)}
                <div className="@md:col-span-2">{field(`${key}.value`, 'What does this rule require? *', <><textarea {...attrs(`${key}.value`)} required maxLength={2000} rows={3} aria-describedby={[`${key}-example`, attrs(`${key}.value`)['aria-describedby']].filter(Boolean).join(' ')} value={rule.value} onChange={event => change({ value: event.target.value })} className={control} /><p id={`${key}-example`} className="mt-1 text-sm text-[#111111]/70">Example: {exampleText}</p></>)}</div>
                <button type="button" aria-label={`Remove ${rule.name.trim() || `policy rule ${index + 1}`}`} className={`${button} justify-self-start text-[#9a3412] @md:justify-self-end`} onClick={() => remove('rules', rule.id, rule.name)}><Trash2 aria-hidden="true" className="size-4" />Remove rule</button>
              </fieldset></td></tr>}
              </Fragment>
            })}
          </tbody>
        </ResponsiveTable>
        {sectionFooter('rules')}
      </Panel>
      <Panel title="Leave supporting documents" description="Set when an attachment becomes mandatory for each leave type, using your company leave-day calculation.">
        <div className="grid gap-3 p-4 @3xl:p-6">
          {leaveTypes.map(type => {
            const rule = leaveDocumentRule(values.leaveDocuments, type)
            const key = `leaveDocuments.${type}`
            const change = (patch: Partial<typeof rule>) => update('leaveDocuments', { ...values.leaveDocuments, [type]: { ...rule, ...patch } })
            return <fieldset key={type} className="grid min-w-0 items-center gap-3 rounded-lg border border-[#111111]/15 p-3 @md:grid-cols-2">
              <legend className="px-1 text-sm font-semibold">{type}</legend>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={rule.enabled} onChange={event => change({ enabled: event.target.checked, minimumDays: Number.isInteger(rule.minimumDays) && rule.minimumDays >= 1 && rule.minimumDays <= 3661 ? rule.minimumDays : 1 })} className="size-4 accent-[#3159ff]" />Require supporting documents</label>
              {field(key, 'Minimum leave days', <input {...attrs(key)} type="number" min={1} max={3661} step={1} disabled={!rule.enabled} value={Number.isFinite(rule.minimumDays) ? rule.minimumDays : ''} onChange={event => change({ minimumDays: event.target.valueAsNumber })} className={`${control} disabled:opacity-50`} />)}
            </fieldset>
          })}
          <p className="text-sm text-[#111111]/70">Other applies to custom leave types. If a custom label matches a listed type, that type's rule applies.</p>
        </div>
        {sectionFooter('leaveDocuments')}
      </Panel>
      <Panel title="Company calendar" description="Set the company location, time zone and usual working week.">
        <div className="grid min-w-0 gap-4 p-4 @md:grid-cols-2 @3xl:p-6">
          {field('country', 'Country *', <><input {...attrs('country')} required maxLength={100} list="company-countries" autoComplete="country-name" value={values.country} onChange={event => update('country', event.target.value)} className={control} /><datalist id="company-countries">{countries.map(country => <option key={country} value={country} />)}</datalist></>)}
          {field('region', 'State / province / region (optional)', <><input {...attrs('region')} maxLength={100} list="company-regions" autoComplete="address-level1" value={values.region} onChange={event => update('region', event.target.value)} className={control} /><datalist id="company-regions">{regions.map(region => <option key={region} value={region} />)}</datalist></>)}
          {field('timeZone', 'Time zone *', <><input {...attrs('timeZone')} required maxLength={100} list="company-time-zones" placeholder="e.g. Asia/Manila" value={values.timeZone} onChange={event => update('timeZone', event.target.value)} className={control} /><datalist id="company-time-zones">{timeZones.map(([zone, region]) => <option key={zone} value={zone} label={region} />)}</datalist></>)}
          {field('countingMethod', 'How to count leave *', <select {...attrs('countingMethod')} value={values.countingMethod} onChange={event => update('countingMethod', event.target.value as CompanyPolicies['countingMethod'])} className={control}><option value="working_days">Working days only</option><option value="calendar_days">All calendar days</option></select>)}
          <fieldset id="workingDays" tabIndex={-1} aria-describedby={state.errors?.workingDays ? 'workingDays-error' : undefined} className="@md:col-span-2">
            <legend className="text-sm font-semibold">Company working days *</legend>
            <div className="mt-2 flex flex-wrap gap-2">{weekdays.map((day, index) => <label key={day} className="flex min-h-11 items-center gap-2 rounded-lg border border-[#111111]/25 px-3 text-sm"><input type="checkbox" checked={values.workingDays.includes(index)} onChange={event => update('workingDays', event.target.checked ? [...values.workingDays, index].sort() : values.workingDays.filter(value => value !== index))} className="size-4 accent-[#3159ff]" />{day}</label>)}</div>
            {state.errors?.workingDays && <p id="workingDays-error" className="mt-2 text-sm text-[#9a3412]">{state.errors.workingDays}</p>}
          </fieldset>
          <label className="flex min-h-11 items-center gap-3 text-sm @md:col-span-2"><input type="checkbox" checked={values.excludeHolidays} onChange={event => update('excludeHolidays', event.target.checked)} className="size-4 accent-[#3159ff]" />Exclude company holidays from leave days</label>
          <p className="text-sm text-[#111111]/70 @md:col-span-2">Both start and end dates are included. Working-day counting uses each employee's assigned schedule when available, otherwise the company working days. Holiday exclusions use your company holiday list.</p>
        </div>
        {sectionFooter('calendar')}
      </Panel>
      <Panel title="Company holidays" description="Manage one-time and annual holidays." action={
        <button type="button" disabled={values.holidays.length >= 500} className={`${button} shrink-0`} onClick={() => {
          update('holidays', [...values.holidays, { id: crypto.randomUUID(), name: '', date: '' }])
          focusLast('holidays', values.holidays.length)
        }}><Plus aria-hidden="true" className="size-4" />Add holiday</button>
      }>
        <div className="flex flex-col gap-5 p-5">
          {!values.holidays.length && <p className="text-sm">No holidays added yet. Only dates you add here can be excluded from leave days.</p>}
          {values.holidays.map((holiday, index) => {
            const key = `holidays.${index}`
            const recurring = /^\d{2}-\d{2}$/.test(holiday.date)
            const [month, day] = recurring ? holiday.date.split('-') : ['00', '00']
            const maxDay = month === '00' ? 31 : new Date(Date.UTC(2000, Number(month), 0)).getUTCDate()
            const change = (patch: Partial<typeof holiday>) => update('holidays', values.holidays.map(row => row.id === holiday.id ? { ...row, ...patch } : row))
            return <fieldset key={holiday.id} className="grid min-w-0 items-start gap-4 rounded-xl border border-[#111111]/20 p-4 @md:grid-cols-2"><legend className="sr-only">Holiday {index + 1}</legend>
              {field(`${key}.name`, 'Holiday name *', <input {...attrs(`${key}.name`)} required maxLength={100} value={holiday.name} onChange={event => change({ name: event.target.value })} className={control} />)}
              {recurring ? <div className="grid min-w-0 gap-3 @lg:grid-cols-2">
                {field(`${key}.date`, 'Month *', <select {...attrs(`${key}.date`)} required value={month === '00' ? '' : month} className={control} onChange={event => {
                  const nextMonth = event.target.value
                  const lastDay = new Date(Date.UTC(2000, Number(nextMonth), 0)).getUTCDate()
                  change({ date: `${nextMonth}-${Number(day) > lastDay ? '00' : day}` })
                }}><option value="" disabled>Select month</option>{months.map((name, monthIndex) => <option key={name} value={twoDigits(monthIndex + 1)}>{name}</option>)}</select>)}
                {field(`${key}.day`, 'Day *', <select id={`${key}.day`} required value={day === '00' ? '' : day} className={control} onChange={event => change({ date: `${month}-${event.target.value}` })}>
                  <option value="" disabled>Select day</option>{Array.from({ length: maxDay }, (_, dayIndex) => <option key={dayIndex} value={twoDigits(dayIndex + 1)}>{dayIndex + 1}</option>)}
                </select>)}
              </div> : field(`${key}.date`, 'Holiday date *', <div className="relative mt-2">
                <input {...attrs(`${key}.date`)} type="date" required min="1900-01-01" max="9999-12-31" value={holiday.date} onChange={event => change({ date: event.target.value })} className={`${control.replace('mt-2 ', '')} pr-12 [&::-webkit-calendar-picker-indicator]:opacity-0`} />
                <button type="button" aria-label={`Open calendar for holiday ${index + 1}`} className="absolute inset-y-0 right-0 grid w-11 place-items-center border-l border-[#111111]/30 text-[#3159ff] hover:bg-[#3159ff]/10 focus-visible:outline-2 focus-visible:outline-[#3159ff]" onClick={() => {
                  const input = document.getElementById(`${key}.date`)
                  if (!(input instanceof HTMLInputElement)) return
                  input.focus()
                  try { input.showPicker?.() } catch { /* The date remains editable by keyboard. */ }
                }}><CalendarDays aria-hidden="true" className="size-5" /></button>
              </div>)}
              <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-[#111111]/15 pt-2 @md:col-span-2">
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={recurring} onChange={event => change({ date: event.target.checked ? holiday.date.slice(5) || '00-00' : '' })} className="size-4 accent-[#3159ff]" />
                  Repeats every year
                </label>
                <button type="button" aria-label={`Remove ${holiday.name.trim() || `holiday ${index + 1}`}`} className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-[#9a3412] hover:underline focus-visible:outline-2" onClick={() => remove('holidays', holiday.id, holiday.name)}><Trash2 aria-hidden="true" className="size-4" />Remove</button>
              </div>
            </fieldset>
          })}
        </div>
        {sectionFooter('holidays')}
      </Panel>
    </fieldset>
  </form>
}
