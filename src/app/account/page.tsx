import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { LegalLinks } from '@/features/legal/legal-links'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { signOut } from '@/features/auth/actions'

export const metadata: Metadata = { title: 'Your Account' }

export default async function AccountPage() {
  const { user, memberships, platformAdmin, unavailable } = await getAccountAccess()
  if (platformAdmin && memberships.length === 0) redirect('/account/system-admin')
  if (!platformAdmin && memberships.length === 1) {
    const [{ organizationId, role }] = memberships
    redirect(`/account/workspaces/${organizationId}/${role}`)
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-5 px-5 py-8 [overflow-wrap:anywhere]">
      <h1 className="text-4xl font-semibold">Your account</h1>
      <p>Signed in as {user.email}</p>
      {unavailable && <p>Workspace access could not be verified.</p>}
      {!unavailable && !platformAdmin && memberships.length === 0 && <p>No active role assignment.</p>}
      {platformAdmin && <Link className="text-[#3159ff] underline" href="/account/system-admin">System Admin workspace</Link>}
      {memberships.length > 0 && (
        <ul className="space-y-2">
          {memberships.map(({ organizationId, role }) => (
            <li key={organizationId}>
              <Link className="text-[#3159ff] underline" href={`/account/workspaces/${organizationId}/${role}`}>
                {role === 'hr' ? 'HR' : 'Employee'} · {organizationId}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={signOut}>
        <button className="bg-[#3159ff] px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-action-hover">Sign out</button>
      </form>
      <LegalLinks />
    </main>
  )
}
