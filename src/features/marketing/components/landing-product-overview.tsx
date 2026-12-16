import { ChevronRight, Clock3, FileCheck2, UsersRound } from 'lucide-react'

const modules = [
  {
    id: 'people-details',
    label: 'People',
    title: 'Find employee records in one place.',
    summary: 'Preview how HR can organize profiles, reporting lines, and employee documents.',
    details: 'For onboarding and employee record reviews, group a hire\'s profile, department, and required documents together. This helps HR spot missing paperwork and find the latest information.',
    icon: UsersRound,
    iconClassName: 'bg-[#3159ff] text-white',
  },
  {
    id: 'work-details',
    label: 'Work',
    title: 'Keep schedules and approvals together.',
    summary: 'Preview how employees and HR can handle attendance, schedules, and leave.',
    details: 'An employee can check their shift and submit a leave request in the example workflow. HR can review the request alongside team coverage so scheduling and approval decisions stay in context.',
    icon: Clock3,
    iconClassName: 'bg-[#d8f06a]',
  },
  {
    id: 'pay-details',
    label: 'Pay',
    title: 'Give payslip records a clear home.',
    summary: 'Preview how HR could review payroll records and employees could find released payslips.',
    details: 'The Pay preview focuses on payroll records and payslip visibility. Employees could find a released payslip by pay period. Automated payroll calculations and statutory filing require separate implementation and validation.',
    icon: FileCheck2,
    iconClassName: 'bg-[#ffb497]',
  },
]

const walkthrough = [
  {
    title: 'Set up an employee record',
    copy: 'HR adds a new hire\'s profile and department, then checks which onboarding documents still need attention.',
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

const sectionClassName = 'mx-auto max-w-[1320px] border-x border-t border-[#111111]/10 px-5 py-20 sm:px-8 lg:px-10 lg:py-28'
const targetClassName = 'scroll-mt-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]'

export function LandingPlatform() {
  return (
    <section id="platform" tabIndex={-1} aria-labelledby="platform-heading" className={sectionClassName}>
      <div className="mb-14 grid gap-8 lg:grid-cols-[.7fr_1.3fr] lg:items-end">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#3159ff]">01 / The platform</p>
        <div>
          <h2 id="platform-heading" className="max-w-3xl text-4xl font-semibold leading-[0.98] tracking-[-0.07em] sm:text-6xl">
            People, work, and pay in one workspace.
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#111111]/70">
            Explore the intended workflows for employee records, day-to-day work, and payslip access.
          </p>
        </div>
      </div>

      <div className="grid border-t border-[#111111]/15 md:grid-cols-3">
        {modules.map(({ id, label, title, summary, icon: Icon, iconClassName }) => (
          <article key={id} className="border-b border-[#111111]/15 py-8 md:border-b-0 md:border-l md:px-7 md:first:border-l-0 md:first:pl-0 md:last:pr-0">
            <div className={`mb-8 grid size-12 place-items-center rounded-lg ${iconClassName}`}>
              <Icon aria-hidden="true" />
            </div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#111111]/70">{label}</p>
            <h3 className="mt-3 max-w-xs text-2xl font-semibold leading-tight tracking-[-0.05em]">{title}</h3>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#111111]/70">{summary}</p>
            <a
              href={`#${id}`}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]"
            >
              Explore {label}<ChevronRight className="size-4" aria-hidden="true" />
            </a>
          </article>
        ))}
      </div>

      <div className="mt-12 border-t border-[#111111]/15 pt-8">
        <p className="max-w-2xl text-sm leading-relaxed text-[#111111]/70">
          These module previews describe planned workflows. Live module data is pending.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {modules.map(({ id, label, details }) => (
            <article key={id} className="rounded-xl border border-[#111111]/15 bg-white p-5 sm:p-6">
              <h3 id={id} tabIndex={-1} className={`${targetClassName} text-2xl font-semibold tracking-[-0.04em]`}>
                {label} module details
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#111111]/75">{details}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function LandingWalkthrough() {
  return (
    <section aria-labelledby="walkthrough" className={sectionClassName}>
      <h2 id="walkthrough" tabIndex={-1} className={`${targetClassName} max-w-3xl text-4xl font-semibold leading-[0.98] tracking-[-0.07em] sm:text-6xl`}>
        Product walkthrough
      </h2>
      <p className="mt-5 max-w-2xl leading-relaxed text-[#111111]/70">
        This example follows a planned workflow from onboarding to payslip review. Live workflow processing is pending.
      </p>
      <ol className="mt-8 grid list-decimal gap-4 pl-6 marker:font-bold marker:text-[#3159ff] md:grid-cols-3 md:gap-9">
        {walkthrough.map(({ title, copy }) => (
          <li key={title} className="border-t border-[#111111]/15 pt-4">
            <h3 className="text-xl font-semibold tracking-[-0.03em]">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#111111]/75">{copy}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
