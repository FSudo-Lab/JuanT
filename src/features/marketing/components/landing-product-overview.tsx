import { LandingLabel } from './landing-primitives'
import designStyles from './landing-design.module.css'
import { LandingPlatformTabs } from './landing-platform-tabs'
import { LandingWalkthroughExperience } from './landing-walkthrough-experience'

const sectionClassName = 'mx-auto max-w-[1320px] border-x border-t border-[#111111]/10 px-5 py-20 sm:px-8 lg:px-10 lg:py-28'
const targetClassName = 'scroll-mt-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]'

export function LandingPlatform() {
  return (
    <section id="platform" tabIndex={-1} aria-labelledby="platform-heading" className={sectionClassName + ' ' + designStyles.system}>
      <div className="mb-14 grid gap-8 lg:grid-cols-[.7fr_1.3fr] lg:items-end">
        <LandingLabel>01 / The platform</LandingLabel>
        <div>
          <h2 id="platform-heading" className="max-w-3xl text-4xl font-semibold leading-[0.98] tracking-[-0.07em] sm:text-6xl">
            People, work, and pay in one workspace.
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#111111]/70">
            Explore the intended workflows for employee records, day-to-day work, and payslip access.
          </p>
        </div>
      </div>

      <LandingPlatformTabs />
    </section>
  )
}

export function LandingWalkthrough() {
  return (
    <section aria-labelledby="walkthrough" className={sectionClassName + ' ' + designStyles.system}>
      <h2 id="walkthrough" tabIndex={-1} className={`${targetClassName} max-w-3xl text-4xl font-semibold leading-[0.98] tracking-[-0.07em] sm:text-6xl`}>
        Product walkthrough
      </h2>
      <p className="mt-5 max-w-2xl leading-relaxed text-[#111111]/70">
        This example follows a planned workflow from onboarding to payslip review. Live workflow processing is pending.
      </p>
      <LandingWalkthroughExperience />
    </section>
  )
}
