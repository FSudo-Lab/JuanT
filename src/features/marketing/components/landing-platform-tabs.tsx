'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import styles from './landing-platform-tabs.module.css'

const modules = [
  {
    id: 'people-details',
    label: 'People',
    title: 'Find employee records in one place.',
    summary: 'Preview how HR can organize profiles, reporting lines, and employee documents.',
    details: "For onboarding and employee record reviews, group a hire's profile, department, and required documents together. This helps HR spot missing paperwork and find the latest information.",
  },
  {
    id: 'work-details',
    label: 'Work',
    title: 'Keep schedules and approvals together.',
    summary: 'Preview how employees and HR can handle attendance, schedules, and leave.',
    details: 'An employee can check their shift and submit a leave request in the example workflow. HR can review the request alongside team coverage so scheduling and approval decisions stay in context.',
  },
  {
    id: 'pay-details',
    label: 'Pay',
    title: 'Give payslip records a clear home.',
    summary: 'Preview how HR could review payroll records and employees could find released payslips.',
    details: 'The Pay preview focuses on payroll records and payslip visibility. Employees could find a released payslip by pay period. Automated payroll calculations and statutory filing require separate implementation and validation.',
  },
] as const

function PlatformMockup({ index }: { index: number }) {
  if (index === 0) {
    return (
      <>
        <div className={styles.mockHeading}><strong>Employee directory</strong><span>Sample preview</span></div>
        <div className={styles.tableScroll}>
          <table className={styles.directory}>
            <thead><tr><th>Employee</th><th>Department</th><th>Status</th></tr></thead>
            <tbody>
              <tr><td>Alex Sample <small>SAMPLE-001</small></td><td>People</td><td>On file</td></tr>
              <tr><td>Jamie Example <small>SAMPLE-002</small></td><td>Operations</td><td>For review</td></tr>
            </tbody>
          </table>
        </div>
        <p className={styles.mockFooter}>Fictional employee records</p>
      </>
    )
  }

  if (index === 1) {
    return (
      <>
        <div className={styles.mockHeading}><strong>Weekly schedule</strong><span>Sample preview</span></div>
        <div className={styles.schedule}>
          <div><span>Mon</span><strong>09:00–18:00</strong></div>
          <div><span>Tue</span><strong>09:00–18:00</strong></div>
          <div><span>Wed</span><strong>09:00–18:00</strong></div>
        </div>
        <div className={styles.leaveRow}>
          <div><small>Leave approval</small><strong>Alex Sample · Annual leave</strong></div>
          <span>Pending HR review</span>
        </div>
        <p className={styles.mockFooter}>Fictional schedule and request</p>
      </>
    )
  }

  return (
    <>
      <div className={styles.mockHeading}><strong>Pay period</strong><span>Sample preview</span></div>
      <div className={styles.payFlow}>
        <div><small>01 / Payroll record</small><strong>Apr 1–15, 2026</strong><span>Alex Sample</span></div>
        <div className={styles.flowLine} aria-hidden="true" />
        <div><small>02 / Employee view</small><strong>Released payslip</strong><span>Apr 1–15, 2026</span></div>
      </div>
      <p className={styles.mockFooter}>Fictional payroll and payslip records</p>
    </>
  )
}

export function LandingPlatformTabs() {
  const [active, setActive] = useState(0)
  const panelId = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    function syncFromHash() {
      const index = modules.findIndex((module) => '#' + module.id === window.location.hash)
      if (index !== -1) setActive(index)
    }
    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  function selectTab(index: number) {
    setActive(index)
    window.history.replaceState(null, '', '#' + modules[index].id)
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    if (event.key === 'ArrowRight') next = (index + 1) % modules.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + modules.length) % modules.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = modules.length - 1
    else return
    event.preventDefault()
    selectTab(next)
    tabRefs.current[next]?.focus()
  }

  const module = modules[active]

  return (
    <div>
      <div className={styles.tabs} role="tablist" aria-label="Explore JuanT modules">
        {modules.map((item, index) => (
          <button
            key={item.id}
            id={item.id}
            ref={(node) => { tabRefs.current[index] = node }}
            className={styles.tab}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={panelId}
            tabIndex={active === index ? 0 : -1}
            onClick={() => selectTab(index)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            <span>0{index + 1} /</span>{item.label}
          </button>
        ))}
      </div>
      <div id={panelId} className={styles.panel} role="tabpanel" aria-labelledby={module.id} tabIndex={0}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>{module.label} / Module details</p>
          <h3>{module.title}</h3>
          <p>{module.summary}</p>
          <p>{module.details}</p>
        </div>
        <div className={styles.mockup} key={module.id}>
          <PlatformMockup index={active} />
        </div>
      </div>
      <p className={styles.note}>These are planned workflows. Live module data is pending.</p>
    </div>
  )
}
