'use client'

import { useState, type ReactNode } from 'react'

export function SettingsTabs({ tabs, initialTab, label = 'Settings sections' }: {
  tabs: { id: string; label: string; content: ReactNode }[]
  initialTab?: string
  label?: string
}) {
  const [active, setActive] = useState(tabs.find((tab) => tab.id === initialTab)?.id ?? tabs[0]?.id)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div role="tablist" aria-label={label} className="grid min-w-0 grid-cols-2 gap-x-2 border-b border-[#111111]/15 @lg:flex @lg:flex-wrap">
        {tabs.map((tab) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActive(tab.id)}
              className={`min-h-11 min-w-0 border-b-2 px-2 py-2 text-left text-sm font-semibold [overflow-wrap:anywhere] @lg:px-4 @lg:py-3 transition-colors ${selected ? 'border-[#3159ff] text-[#3159ff]' : 'border-transparent text-[#111111]/60 hover:bg-surface-hover hover:text-[#111111]'}`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} id={`panel-${tab.id}`} role="tabpanel" aria-labelledby={`tab-${tab.id}`} hidden={tab.id !== active} className="flex min-w-0 flex-col gap-6">
          {tab.content}
        </div>
      ))}
    </div>
  )
}
