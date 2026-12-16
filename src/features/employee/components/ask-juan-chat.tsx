'use client'

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Bot, Send } from 'lucide-react'
import { demoVacationRequest, myRequests } from '@/lib/demo/employee-data'
import { demoCalendar, demoCutoffLabel, demoPayDateLabel, formatDemoDate } from '@/lib/demo/scenario'
import { useDemoSchedules } from '@/lib/demo/schedule-overrides'
import { demoEmployee, hoursLabel, workingDaysLabel, type Schedule } from '@/lib/demo/team-roster'

type Message = { role: 'user' | 'juan'; text: string }

const nextHoliday = demoCalendar.upcomingHolidays[0]
const overtime = myRequests.find(({ type }) => type === 'Overtime')
type Answer = string | ((schedule: Schedule) => string)

const knowledge: { keywords: string[]; answer: Answer }[] = [
  { keywords: ['leave', 'vacation', 'sick'], answer: 'You have 14 vacation, 8 sick, and 3 emergency leave days left. File a leave from Leave Management at least 3 working days ahead.' },
  { keywords: ['pay', 'salary', 'payslip', 'payroll'], answer: demoCutoffLabel
    ? 'Your next pay date is ' + demoPayDateLabel + ' for the ' + demoCutoffLabel + ' cutoff. Your latest payslip is available under Payroll & Payslips.'
    : 'No upcoming pay date is scheduled in this demo.' },
  { keywords: ['attendance', 'late', 'time in', 'time-in', 'clock'], answer: 'Open Time In for the demo clock and historical attendance records.' },
  { keywords: ['schedule', 'shift', 'holiday'], answer: (schedule) => 'Your schedule is ' + workingDaysLabel(schedule) + ' · ' + hoursLabel(schedule) + '. '
    + (nextHoliday ? 'The next holiday is ' + nextHoliday.name + ' on ' + formatDemoDate(nextHoliday.date) + '.' : 'There are no upcoming holidays in this demo.') },
  { keywords: ['coe', 'certificate', 'document'], answer: 'Your Certificate of Employment was uploaded on Oct 2. You can download it from My Documents.' },
  { keywords: ['overtime', 'ot'], answer: overtime ? overtime.summary + ' is pending with ' + overtime.approver + '. Open My Requests for details.' : 'Open My Requests to review overtime.' },
]

const hrKnowledge: { keywords: string[]; answer: string }[] = [
  { keywords: ['approval', 'pending', 'request'], answer: 'Open Approval Center to review pending requests, including vacation leave from ' + demoEmployee.name + ' filed ' + formatDemoDate(demoVacationRequest.filed) + '.' },
  { keywords: ['attendance', 'late', 'absent', 'today'], answer: '42 of 48 employees checked in today. 3 are late, 1 is absent (Carlo Dizon), and 2 are on approved leave.' },
  { keywords: ['payroll', 'pay', 'cutoff'], answer: demoCutoffLabel
    ? 'The ' + demoCutoffLabel + ' payroll run is in Draft and is due to release on ' + demoPayDateLabel + '.'
    : 'No upcoming payroll run is scheduled in this demo.' },
  { keywords: ['sss', 'philhealth', 'pag-ibig', 'pagibig', 'bir', 'tax', 'contribution'], answer: 'PhilHealth and Pag-IBIG remittances for September are due Oct 15. SSS is due Oct 31. BIR 1601-C is scheduled for Oct 10.' },
  { keywords: ['headcount', 'turnover', 'employees'], answer: 'Headcount is 48 (+6 since May). YTD turnover is 6.2%, and Engineering is the largest team with 18 people.' },
  { keywords: ['hiring', 'recruit', 'candidate', 'onboard'], answer: '32 active candidates across 6 open roles. Jasmine Ong has a pending offer and starts onboarding Oct 20 if accepted.' },
]

const variants = {
  employee: {
    knowledge,
    greeting: 'Hi ' + demoEmployee.name.split(' ')[0] + ', I’m Juan. Ask me about your leave, pay, attendance, or documents.',
    suggestions: ['How many leave days do I have?', 'When is my next pay day?', 'How was my attendance this week?', 'Where is my COE?'],
    fallback: 'I can help with leave, payroll, attendance, schedules, overtime, and documents. For anything else, reach out through Help & HR Support.',
    placeholder: 'Ask about leave, pay, attendance…',
  },
  hr: {
    knowledge: hrKnowledge,
    greeting: 'Hi Maria, I’m Juan. Ask me about approvals, attendance, payroll, contributions, or headcount.',
    suggestions: ['What approvals are pending?', 'Who is late today?', 'When is the next payroll run?', 'When are contributions due?'],
    fallback: 'I can help with approvals, attendance, payroll, government contributions, recruitment, and headcount.',
    placeholder: 'Ask about approvals, payroll, headcount…',
  },
}

export function AskJuanChat({ variant = 'employee' }: { variant?: keyof typeof variants }) {
  const config = variants[variant]
  const schedules = useDemoSchedules()
  const schedule = schedules[demoEmployee.id] ?? demoEmployee.schedule
  const { suggestions } = config
  const [messages, setMessages] = useState<Message[]>([{ role: 'juan', text: config.greeting }])
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const answerFor = (question: string) => {
    const lower = question.toLowerCase()
    const match = config.knowledge.find((entry) => entry.keywords.some((keyword) => lower.includes(keyword)))
    return typeof match?.answer === 'function' ? match.answer(schedule) : match?.answer ?? config.fallback
  }

  const ask = (question: string) => {
    const trimmed = question.trim()
    if (!trimmed) return
    setMessages((current) => [...current, { role: 'user', text: trimmed }, { role: 'juan', text: answerFor(trimmed) }])
    setInput('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    ask(input)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    ask(input)
  }

  return (
    <section className="flex flex-col rounded-xl border border-[#111111]/15" aria-label="Chat with Juan">
      <ol ref={listRef} className="flex h-[min(28rem,55vh)] flex-col gap-4 overflow-y-auto p-5 sm:p-6" aria-live="polite">
        {messages.map((message, index) => (
          <li key={index} className={`flex max-w-[85%] gap-3 ${message.role === 'user' ? 'self-end' : 'self-start'}`}>
            {message.role === 'juan' && (
              <span className="flex size-8 shrink-0 items-center justify-center bg-[#3159ff] text-white">
                <Bot aria-hidden="true" className="size-4" />
              </span>
            )}
            <p className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${message.role === 'user' ? 'bg-[#111111] text-[#f6f6f3]' : 'border border-[#111111]/15 bg-white'}`}>
              <span className="sr-only">{message.role === 'user' ? 'You: ' : 'Juan: '}</span>
              {message.text}
            </p>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2 border-t border-[#111111]/15 px-5 pt-4 sm:px-6">
        {suggestions.map((suggestion) => (
          <button key={suggestion} type="button" onClick={() => ask(suggestion)} className="border border-[#111111]/15 px-3 py-1.5 text-xs font-medium hover:border-[#3159ff] hover:text-[#3159ff]">
            {suggestion}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="flex items-end gap-3 p-5 sm:p-6">
        <label htmlFor="ask-juan-input" className="sr-only">Ask Juan a question</label>
        <textarea
          id="ask-juan-input"
          rows={1}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={config.placeholder}
          className="min-h-11 flex-1 resize-none border border-[#111111]/15 bg-white px-4 py-3 text-sm outline-none focus:border-[#3159ff]"
        />
        <button type="submit" className="flex size-11 items-center justify-center bg-[#3159ff] text-white hover:bg-action-hover">
          <Send aria-hidden="true" className="size-4" />
          <span className="sr-only">Send</span>
        </button>
      </form>
    </section>
  )
}
