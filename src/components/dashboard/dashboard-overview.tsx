import Link from 'next/link'
import { ArrowUpRight, type LucideIcon } from 'lucide-react'

export function DashboardMetrics({ stats }: { stats: readonly (readonly [string, string])[] }) {
  return (
    <section className="grid border-l border-t border-[#111111]/15 @xl:grid-cols-3" aria-label="Summary metrics">
      {stats.map(([label, value]) => (
        <div key={label} className="min-w-0 border-b border-r border-[#111111]/15 p-4 @xl:p-6 @3xl:p-7">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#111111]/50">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-[-0.05em] [overflow-wrap:anywhere] @xl:mt-5 @xl:text-3xl">{value}</p>
        </div>
      ))}
    </section>
  )
}

type DashboardCard = { icon: LucideIcon; title: string; detail: string; action?: string; href?: string }

export function DashboardCards({ cards }: { cards: readonly DashboardCard[] }) {
  return (
    <section className="grid gap-px border border-[#111111]/15 bg-[#111111]/15 @md:grid-cols-2" aria-label="Workspace actions">
      {cards.map(({ icon: Icon, title, detail, action, href }) => (
        <article key={title} className="flex min-h-44 min-w-0 flex-col justify-between gap-4 bg-[#f6f6f3] p-5 @md:min-h-56 @md:p-8">
          <Icon aria-hidden="true" className="text-[#3159ff]" />
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.04em]">{title}</h2>
            <p className="mt-2 text-sm text-[#111111]/60">{detail}</p>
            {href && action && <Link href={href} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#3159ff]">
              {action}<ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>}
          </div>
        </article>
      ))}
    </section>
  )
}
