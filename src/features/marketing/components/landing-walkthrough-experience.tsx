'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './landing-walkthrough-experience.module.css'

const steps = [
  {
    title: 'Set up an employee record',
    copy: "HR adds a new hire's profile and department, then checks which onboarding documents still need attention.",
  },
  {
    title: 'Review a leave request',
    copy: 'The employee checks their schedule and requests time off. HR reviews the dates and team coverage before recording a decision.',
  },
  {
    title: 'Review a payroll record',
    copy: 'HR checks the record for a pay period. Once a payslip is released, the employee can find it by pay period.',
  },
]

function Progress({ active }: { active: number }) {
  return (
    <div className={styles.progress} role="img" aria-label={'Step ' + (active + 1) + ' of 3'}>
      {steps.map((step, index) => <span key={step.title} data-current={index === active} aria-hidden="true" />)}
    </div>
  )
}

function RecordPanel({ index }: { index: number }) {
  return (
    <div className={styles.record}>
      <div className={styles.recordHeader}>
        <span>201 File / 0{index + 1}</span>
        <span>Sample preview</span>
      </div>
      <div className={styles.recordBody} key={index}>
        {index === 0 && (
          <>
            <p className={styles.recordLabel}>Onboarding / fictional employee</p>
            <h4>Alex Sample</h4>
            <p className={styles.recordSubline}>Employee ID: SAMPLE-001 · People team</p>
            <div className={styles.gridHeading}><span>Document checklist</span><span>Status</span></div>
            <div className={styles.gridRow}><span>Employee profile</span><span>On file</span></div>
            <div className={styles.gridRow}><span>Employment contract</span><span>On file</span></div>
            <div className={styles.gridRow}><span>Onboarding documents</span><span>For review</span></div>
          </>
        )}
        {index === 1 && (
          <>
            <p className={styles.recordLabel}>Leave request / fictional employee</p>
            <h4>Alex Sample</h4>
            <p className={styles.recordSubline}>Annual leave · 2 days · Pending HR review</p>
            <div className={styles.gridHeading}><span>Team coverage</span><span>Schedule</span></div>
            <div className={styles.gridRow}><span>Alex Sample</span><span>Leave requested</span></div>
            <div className={styles.gridRow}><span>Jamie Example</span><span>Scheduled</span></div>
          </>
        )}
        {index === 2 && (
          <>
            <p className={styles.recordLabel}>Pay period / fictional employee</p>
            <h4>Apr 1–15, 2026</h4>
            <p className={styles.recordSubline}>Alex Sample · SAMPLE-001</p>
            <div className={styles.gridHeading}><span>Record flow</span><span>State</span></div>
            <div className={styles.gridRow}><span>01 / Payroll record</span><span>Recorded</span></div>
            <div className={styles.gridRow}><span>02 / Payslip</span><span>Released</span></div>
          </>
        )}
      </div>
      <div className={styles.recordFooter}><span>JuanT / Example workflow</span><Progress active={index} /></div>
    </div>
  )
}

export function LandingWalkthroughExperience() {
  const [active, setActive] = useState(0)
  const stepNodes = useRef<Array<HTMLLIElement | null>>([])

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return

    const visible = new Set<number>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const index = Number((entry.target as HTMLElement).dataset.step)
        if (entry.isIntersecting) visible.add(index)
        else visible.delete(index)
      }

      const nearest = [...visible].sort((a, b) => {
        const topA = stepNodes.current[a]?.getBoundingClientRect().top ?? 0
        const topB = stepNodes.current[b]?.getBoundingClientRect().top ?? 0
        return Math.abs(topA - 105) - Math.abs(topB - 105)
      })[0]
      if (nearest !== undefined) setActive(nearest)
    }, { rootMargin: '-105px 0px -50% 0px', threshold: 0 })

    stepNodes.current.forEach((node) => { if (node) observer.observe(node) })
    return () => observer.disconnect()
  }, [])

  return (
    <div className={styles.layout}>
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li
            key={step.title}
            ref={(node) => { stepNodes.current[index] = node }}
            data-step={index}
            data-active={active === index}
            className={styles.step}
          >
            <div className={styles.stepHeading}>
              <span className={styles.stepNumber}>0{index + 1} / 03</span>
              <span className={styles.stepSquare} aria-hidden="true" />
            </div>
            <h3>{step.title}</h3>
            <p>{step.copy}</p>
            <div className={styles.mobilePanel}><RecordPanel index={index} /></div>
          </li>
        ))}
      </ol>
      <div className={styles.desktopPanel}><RecordPanel index={active} /></div>
    </div>
  )
}
