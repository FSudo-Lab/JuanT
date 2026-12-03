import type { ReactNode } from 'react'

export function DashboardFrame({ navigation, children }: { navigation: ReactNode; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-[#f6f6f3] text-[#111111]">
      <div className="flex min-h-dvh flex-col lg:flex-row lg:flex-wrap has-[>[data-card-header]]:content-start">
        {navigation}
        <div className="w-full min-w-0 flex-1 px-4 pb-6 pt-[calc(4.5rem+env(safe-area-inset-top))] sm:px-6 lg:w-auto lg:px-10 lg:py-7">
          <div className="@container mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-5 sm:gap-7">{children}</div>
        </div>
      </div>
    </main>
  )
}
