'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { HelpCircle, X } from 'lucide-react'
import type { Role } from '@/lib/config/navigation'

const roleGuideDescriptions = {
  employee: {
    attendance: 'Find the time clock, daily attendance records, and manual requests for missing or incorrect time entries.',
    schedule: 'Check your assigned workdays and hours, next week’s schedule, and upcoming holidays.',
    leave: 'Find your remaining leave credits and leave history. Use My Requests to follow up on a submitted request.',
    requests: 'Find new requests and request history here. Check the history to see the status of a submitted request.',
    payroll: 'Find your latest released payslip and past pay periods. Payslips show pay, deductions, and take-home pay.',
    documents: 'Find employment documents, government forms, and company policies.',
    profile: 'Check which email is associated with your JuanT account.',
    performance: 'Find your goals, peer feedback you’ve received, and recent feedback on your work.',
    'peer-evaluation': 'Find the survey for giving feedback to coworkers during a peer review.',
    notifications: 'Find workspace updates and reminders, such as changes to a request you submitted.',
    'ask-juan': 'Find the assistant for questions about company policies and workspace tasks. Use Help & HR Support to reach HR.',
    help: 'Find answers to common questions and follow up on your HR support tickets.',
    settings: 'Find your account preferences here.',
  },
  hr: {
    attendance: 'Find the time clock and daily time records. Use Approval Center to review submitted attendance corrections.',
    'approval-center': 'Find the review queue for attendance corrections, leave requests, and overtime or holiday work.',
    recruitment: 'Find applicants and see how they are grouped by hiring stage, from screening to offer.',
    onboarding: 'Find new-hire checklists and see where each employee is in the onboarding process.',
    'employee-management': 'Find the employee roster, employment status, individual schedules, and permissions.',
    offboarding: 'Find exit checklists, asset returns, and department sign-offs for employees going through clearance.',
    'organization-structure': 'See how departments are organized, who reports to whom, and where open roles are assigned.',
    '201-files': 'Find employee 201 files and see which employment or government requirements are still outstanding.',
    'company-documents': 'Find the library of company policies, forms, and templates for employees.',
    'payroll-runs': 'Find payroll runs by cutoff and check their status, including which runs have been released.',
    'loans-reimbursements': 'Find employee loan applications, payroll deductions for loans, and expense reimbursement requests.',
    'government-contributions': 'Find records for SSS, PhilHealth, Pag-IBIG, and BIR withholding and remittances.',
    'final-pay': 'Find final-pay records after separation, including clearance status and release details.',
    evaluations: 'Find review cycles, employee ratings, and peer feedback for performance evaluations.',
    'eval-surveys': 'Find employee surveys, question settings, participating departments, and feedback.',
    'reports-analytics': 'Find workforce metrics and reports, such as headcount trends across the organization.',
    'ask-juan': 'Find the assistant for questions about company policies and HR workflows.',
    'hr-settings': 'Find company policies, team rules, employee FAQs, and workspace appearance settings.',
  },
  'system-admin': {
    users: 'User access is where you’ll find HR users and platform access information.',
    'audit-log': 'Review and filter recorded platform admin access changes in the audit log.',
    settings: 'See what System Admin manages and where HR manages company settings.',
  },
} satisfies Record<Role, Record<string, string>>

export type GuideStep = { href: string; title: string; description: string }

export function getWorkspaceGuideSteps(role: Role, dashboardHref: string, items: { href: string; label: string }[]): GuideStep[] {
  const features = Object.entries(roleGuideDescriptions[role]).flatMap(([section, description]) => {
    const item = items.find(({ href }) => href === `${dashboardHref}/${section}`)
    return item ? [{ href: item.href, title: item.label, description }] : []
  })

  return [
    {
      href: dashboardHref,
      title: 'Workspace navigation',
      description: 'Use the sidebar to find your workspace tools and return to the Dashboard. On mobile, open the sidebar with the menu button.',
    },
    ...features,
  ]
}

const dismissedGuides = new Set<string>()
const guideButton = 'min-h-10 px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] lg:min-h-11 lg:px-3 lg:text-sm'

export function WorkspaceGuide({ accountId, role, steps, stepIndex, setStepIndex, inlineGuideRef, dismissRef }: {
  accountId: string
  role: Role
  steps: GuideStep[]
  stepIndex: number | null
  setStepIndex: (index: number | null) => void
  inlineGuideRef: RefObject<HTMLDivElement | null>
  dismissRef: RefObject<(() => void) | null>
}) {
  const storageKey = ['juant', 'workspace-guide', accountId, role].join(':')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [useInlineGuide, setUseInlineGuide] = useState(false)
  const [inlineTarget, setInlineTarget] = useState<HTMLDivElement | null>(null)
  const titleId = useId()
  const descriptionId = useId()
  const step = stepIndex === null ? undefined : steps[stepIndex]
  const isLast = stepIndex === steps.length - 1

  useEffect(() => {
    if (dismissedGuides.has(storageKey)) return
    try {
      if (localStorage.getItem(storageKey) === 'dismissed') return
    } catch {
      // The guide can still run when the browser blocks storage.
    }
    setStepIndex(0)
  }, [storageKey, setStepIndex])

  useLayoutEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)')
    const updateLayout = () => setUseInlineGuide(!desktop.matches)
    updateLayout()
    desktop.addEventListener('change', updateLayout)
    return () => desktop.removeEventListener('change', updateLayout)
  }, [])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!useInlineGuide) {
      if (stepIndex !== null && dialog && !dialog.open) dialog.showModal()
      return
    }

    if (dialog?.open) dialog.close()
    setInlineTarget(stepIndex === null ? null : inlineGuideRef.current)
  }, [stepIndex, useInlineGuide, inlineGuideRef])

  useLayoutEffect(() => {
    if (stepIndex === null || (useInlineGuide && !inlineTarget)) return
    headingRef.current?.focus({ preventScroll: true })
  }, [stepIndex, useInlineGuide, inlineTarget])

  const dismiss = useCallback(() => {
    dismissedGuides.add(storageKey)
    try {
      localStorage.setItem(storageKey, 'dismissed')
    } catch {
      // Keep dismissal in memory when the browser blocks storage.
    }
    dialogRef.current?.close()
    setStepIndex(null)
  }, [setStepIndex, storageKey])

  useEffect(() => {
    dismissRef.current = dismiss
    return () => {
      dismissRef.current = null
    }
  }, [dismiss, dismissRef])

  useEffect(() => {
    if (!useInlineGuide || stepIndex === null) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) dismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dismiss, stepIndex, useInlineGuide])

  const card = step && stepIndex !== null ? (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-[#111111]/65">Step {stepIndex + 1} of {steps.length}</p>
        <button
          type="button"
          aria-label="Close workspace guide"
          onClick={dismiss}
          className="flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-[#111111]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] lg:size-11"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <h2 ref={headingRef} id={titleId} tabIndex={-1} className="text-base font-semibold tracking-tight outline-none lg:text-xl">{step.title}</h2>
      <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-[#111111]/75 lg:mt-2 lg:text-sm">{step.description}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 lg:mt-4 lg:gap-2">
        <button type="button" onClick={dismiss} className={guideButton + ' text-[#111111]/65 hover:text-[#111111]'}>Skip guide</button>
        <div className="flex gap-1 lg:gap-2">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex(stepIndex - 1)}
            className={guideButton + ' border border-[#111111]/20 enabled:hover:bg-surface-hover disabled:opacity-40'}
          >
            Back
          </button>
          <button
            type="button"
            onClick={isLast ? dismiss : () => setStepIndex(stepIndex + 1)}
            className={guideButton + ' bg-[#3159ff] text-white hover:bg-action-hover'}
          >
            {isLast ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </>
  ) : null

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setStepIndex(0)}
        className="flex min-h-11 w-full shrink-0 items-center gap-2.5 px-3 py-2.5 text-left text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
      >
        <HelpCircle aria-hidden="true" className="size-4 shrink-0" />
        Workspace guide
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          event.preventDefault()
          dismiss()
        }}
        className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] max-w-96 overflow-y-auto overscroll-y-contain rounded-xl border border-[#111111]/15 bg-[#f6f6f3] p-5 text-[#111111] shadow-xl backdrop:bg-[#111111]/30"
      >
        {!useInlineGuide && card}
      </dialog>
      {useInlineGuide && inlineTarget && card && createPortal(
        <section
          role="dialog"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="w-full max-w-64 rounded-lg border border-[#111111]/15 bg-[#f6f6f3] p-2.5 text-[#111111] shadow-md"
        >
          {card}
        </section>,
        inlineTarget,
      )}
    </>
  )
}
