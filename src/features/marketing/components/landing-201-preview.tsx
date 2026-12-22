'use client'

import { useId, useRef, useState, type KeyboardEvent } from 'react'
import styles from './landing-hero.module.css'

const tabs = ['People', 'Work', 'Pay'] as const
type PreviewTab = (typeof tabs)[number]

const details: Record<PreviewTab, { label: string; value: string }> = {
  People: { label: 'Employee record', value: 'Alex Sample' },
  Work: { label: 'Weekly schedule', value: 'Mon · 09:00–18:00' },
  Pay: { label: 'Payslip status', value: 'Apr 1–15 · Released' },
}

export function Landing201Preview() {
  const [active, setActive] = useState<PreviewTab>('People')
  const id = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else return

    event.preventDefault()
    setActive(tabs[next])
    tabRefs.current[next]?.focus()
  }

  return (
    <div className={styles.preview} aria-label="Sample 201 File preview">
      <div className={styles.previewTop}><strong>201 File</strong><span>Sample preview</span></div>
      <div className={styles.tabList} role="tablist" aria-label="Sample 201 File views">
        {tabs.map((tab, index) => (
          <button
            key={tab}
            ref={(node) => { tabRefs.current[index] = node }}
            id={`${id}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={active === tab}
            aria-controls={`${id}-panel`}
            tabIndex={active === tab ? 0 : -1}
            className={styles.tab}
            onClick={() => setActive(tab)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            {tab}
          </button>
        ))}
      </div>
      <div
        key={active}
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${tabs.indexOf(active)}`}
        tabIndex={0}
        className={styles.panel}
      >
        <span>{details[active].label}</span>
        <strong>{details[active].value}</strong>
      </div>
    </div>
  )
}
