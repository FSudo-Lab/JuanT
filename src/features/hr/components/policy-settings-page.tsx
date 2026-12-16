import { PageIntro, Panel } from '@/components/dashboard/primitives'
import { getCompanyPolicies } from '@/lib/supabase/company-policies'
import { PolicySettingsForm } from './policy-settings-form'
import { SettingsTabs } from './settings-tabs'
import { HrAppearanceSettings } from './hr-appearance-settings'

export async function PolicySettingsPage({ organizationId, tab }: { organizationId: string; tab?: string }) {
  const result = await getCompanyPolicies(organizationId)
  return <>
    <PageIntro eyebrow="Insights & System / Settings" title="Settings" description="Company policies, team rules and preferences." />
    <SettingsTabs initialTab={tab} tabs={[
      { id: 'policies', label: 'Policies', content: result.error ? <Panel title="Policy rules"><div role="alert" className="space-y-3 p-5"><p>We could not load company policies. Your existing settings have not been changed.</p><a className="inline-flex min-h-11 items-center text-[#3159ff] underline" href={`/account/workspaces/${organizationId}/hr/hr-settings?tab=policies`}>Retry loading policies</a></div></Panel> : <PolicySettingsForm organizationId={organizationId} initial={result.snapshot} /> },
      { id: 'team-rules', label: 'Team rules', content: <Panel title="Team rules"><p className="p-5 text-sm text-[#111111]/70">Individual team settings are not available yet.</p></Panel> },
      { id: 'faqs', label: 'Employee FAQs', content: <Panel title="Employee FAQs"><p className="p-5 text-sm text-[#111111]/70">Company FAQ editing is not available yet.</p></Panel> },
      { id: 'appearance', label: 'Appearance', content: <HrAppearanceSettings /> },
    ]} />
  </>
}
