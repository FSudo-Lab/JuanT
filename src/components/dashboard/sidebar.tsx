'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bot, ChevronDown, LayoutDashboard, LogOut, Menu, Settings, UserRound, X } from 'lucide-react'
import { useConfirm } from '@/components/dashboard/confirm-dialog'
import { AskJuanChat } from '@/features/employee/components/ask-juan-chat'
import { ACCESS_EVENT, CARD_VIEW_EVENT, demoAccountByRole, navKey, powerAccessId, powerNavigationFor, readAccess, readCardViewPreference, readPowerUsers } from '@/lib/config/access'
import { DEMO_HR_ACCOUNT, SYSTEMS_EVENT, defaultSystemConfig, isSectionEnabled, systemConfigFor, type SystemConfig } from '@/lib/config/systems'
import { employeeNavigation, hrNavigation, systemAdminNavigation, type NavGroup, type Role } from '@/lib/config/navigation'
import { NOTIFICATIONS_READ_EVENT } from '@/features/employee/components/notifications-list'
import { teamRoster } from '@/lib/demo/team-roster'
import { getWorkspaceGuideSteps, WorkspaceGuide, type GuideStep } from './workspace-guide'

export function DashboardNavigation({ role }: { role: Role }) {
  const [cardView, setCardView] = useState(false)

  useEffect(() => {
    const sync = () => setCardView(readCardViewPreference(role))
    sync()
    window.addEventListener(CARD_VIEW_EVENT, sync)
    return () => window.removeEventListener(CARD_VIEW_EVENT, sync)
  }, [role])

  if (!cardView) return <Sidebar role={role} />
  return <CardViewNavigation role={role} />
}

function portalLabel(role: Role) {
  return role === 'hr' ? 'HR Portal' : role === 'system-admin' ? 'Admin Portal' : 'Employee Portal'
}

function CardViewNavigation({ role }: { role: Role }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const dashboardHref = `/demo/dashboard/${role}`

  if (pathname !== dashboardHref || searchParams.get('view') === 'overview') {
    return (
      <div data-card-header className="sticky top-0 z-30 w-full border-b border-[#111111]/10 bg-[#f6f6f3] px-5 py-5 text-[#111111] sm:px-10 lg:basis-full">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href={dashboardHref} className="group inline-flex items-center gap-2 text-sm font-semibold text-[#111111]/65 transition-colors hover:text-[#3159ff]">
            <span aria-hidden="true" className="text-base leading-none transition-transform group-hover:-translate-x-1">&larr;</span>
            <span>Back to dashboard</span>
          </Link>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#111111]/35">{portalLabel(role)}</span>
        </div>
      </div>
    )
  }

  return <CardViewHome role={role} dashboardHref={dashboardHref} />
}

function CardViewHome({ role, dashboardHref }: { role: Role; dashboardHref: string }) {
  const navigation = role === 'hr' ? hrNavigation : role === 'system-admin' ? systemAdminNavigation : employeeNavigation
  const items = navigation.flatMap((group) => group.items).filter(({ href }) => href !== dashboardHref)
  const confirm = useConfirm()
  const router = useRouter()
  const [profileOpen, setProfileOpen] = useState(false)
  const [askJuanOpen, setAskJuanOpen] = useState(false)
  const hrName = teamRoster.find(({ id }) => id === DEMO_HR_ACCOUNT)?.name ?? 'HR'
  const firstName = role === 'employee' ? 'Alex' : role === 'hr' ? hrName : 'Admin'
  const settingsHref = role === 'hr' ? `${dashboardHref}/hr-settings` : `${dashboardHref}/settings`

  async function handleCardLogout() {
    const ok = await confirm({ title: 'Would you really like to logout?', description: 'You will need to sign in again to return to your workspace.', confirmLabel: 'Yes, logout', tone: 'danger' })
    if (ok) router.replace('/demo')
  }

  function openDashboard() {
    router.push(`${dashboardHref}?view=overview`)
  }

  return (
    <nav className="fixed inset-0 z-10 h-dvh max-h-dvh w-full overflow-hidden overscroll-none bg-[#f6f6f3] px-5 py-5 text-[#111111] max-lg:overflow-y-auto sm:px-10 sm:py-7 lg:basis-full" aria-label={`${role} card navigation`}>
      <div className="mx-auto flex h-full min-h-0 max-w-6xl flex-col gap-6 overflow-hidden max-lg:h-auto max-lg:min-h-full max-lg:overflow-visible">
        <header className="flex items-center justify-between border-b border-[#111111]/15 pb-5">
          <div className="flex items-center gap-5">
            <Link href="/" className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-[#3159ff] font-mono text-sm font-bold text-white">JT</span>
              <span>
                <strong className="block text-lg tracking-[-0.04em]">JuanT</strong>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#111111]/45">{portalLabel(role)}</span>
              </span>
            </Link>
          </div>
          <div className="relative">
            <button
              type="button"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              onClick={() => setProfileOpen((open) => !open)}
              className="inline-flex items-center gap-2 border-2 border-[#3159ff]/35 bg-white px-4 py-2.5 text-sm font-semibold text-[#3159ff] shadow-sm transition-colors hover:border-[#3159ff] hover:bg-[#3159ff] hover:text-white"
            >
              <span>{firstName}</span>
              <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
            </button>
            {profileOpen && (
              <div role="menu" aria-label="Profile menu" className="absolute right-0 top-[calc(100%+0.5rem)] z-20 min-w-40 border border-[#111111]/15 bg-white p-1.5 shadow-lg">
                <Link href={`${dashboardHref}/profile`} role="menuitem" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-[#111111]/75 transition-colors hover:bg-surface-hover hover:text-[#111111]">
                  <UserRound aria-hidden="true" className="size-4" />
                  Profile
                </Link>
                <Link href={settingsHref} role="menuitem" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-[#111111]/75 transition-colors hover:bg-surface-hover hover:text-[#111111]">
                  <Settings aria-hidden="true" className="size-4" />
                  Settings
                </Link>
                <button type="button" role="menuitem" onClick={handleCardLogout} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-[#111111]/75 transition-colors hover:bg-surface-hover hover:text-[#111111]">
                  <LogOut aria-hidden="true" className="size-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </header>
        <section>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#7c9aff]">JuanT / {portalLabel(role)}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] sm:text-6xl">What would you like to do?</h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#111111]/55">Choose an area to continue.</p>
        </section>
        <div className="mx-auto flex w-full max-w-[1095px] flex-wrap content-start justify-center gap-2 sm:gap-3">
        <button type="button" onClick={openDashboard} className="group flex aspect-square w-[calc((100%-1rem)/3)] min-w-0 flex-col sm:w-36 items-center justify-center gap-1 overflow-hidden rounded-xl border border-[#111111]/15 bg-white/70 px-1.5 py-1.5 text-center transition-colors hover:border-[#3159ff] hover:bg-[#3159ff] sm:gap-1.5 sm:px-2 sm:py-2">
          <LayoutDashboard aria-hidden="true" className="size-5 shrink-0 text-[#7c9aff] group-hover:text-white sm:size-6" />
          <span className="text-[11px] font-semibold leading-tight group-hover:text-white sm:text-xs">Dashboard</span>
        </button>
        {items.filter(({ href }) => href !== dashboardHref && href !== `${dashboardHref}/ask-juan`).map(({ label, href, icon: Icon, badge }) => {
          return <Link key={label} href={href} className="group flex aspect-square w-[calc((100%-1rem)/3)] min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border border-[#111111]/15 bg-white/70 px-1.5 py-1.5 text-center transition-colors hover:border-[#3159ff] hover:bg-[#3159ff] sm:w-36 sm:gap-1.5 sm:px-2 sm:py-2">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-[#7c9aff] group-hover:text-white sm:size-6" />
            <span className="text-[11px] font-semibold leading-tight group-hover:text-white sm:text-xs">{label}</span>
            {badge && <span className="font-mono text-[9px] text-[#111111]/45 group-hover:text-white/70 sm:text-[10px]">{badge}</span>}
          </Link>
        })}
        </div>
        {askJuanOpen && (
          <div id="ask-juan-popover" className="fixed bottom-20 right-5 z-40 w-[calc(100vw-2.5rem)] max-w-[28rem] overflow-hidden rounded-xl bg-[#f6f6f3] shadow-[0_14px_40px_rgba(17,17,17,0.2)] sm:bottom-24 sm:right-7 [&>section]:rounded-t-none">
            <div className="flex items-center justify-between rounded-t-xl border border-b-0 border-[#111111]/15 bg-[#3159ff] px-4 py-3 text-white">
              <div className="flex items-center gap-2 text-sm font-bold"><Bot aria-hidden="true" className="size-4" /> Ask Juan AI</div>
              <button type="button" onClick={() => setAskJuanOpen(false)} className="flex size-7 items-center justify-center hover:bg-white/15" aria-label="Close Ask Juan AI">
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            <AskJuanChat />
          </div>
        )}
        <button type="button" onClick={() => setAskJuanOpen((open) => !open)} className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 border-2 border-[#3159ff] bg-[#3159ff] px-4 py-3 text-sm font-bold text-white shadow-[0_10px_25px_rgba(49,89,255,0.25)] transition-colors hover:bg-action-hover sm:bottom-7 sm:right-7" aria-expanded={askJuanOpen} aria-controls="ask-juan-popover">
          <Bot aria-hidden="true" className="size-5" />
          <span>Ask Juan AI</span>
        </button>
      </div>
    </nav>
  )
}

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname()
  const router = useRouter()
  const confirm = useConfirm()
  const [access, setAccess] = useState<Record<string, boolean>>({})
  const [powerNav, setPowerNav] = useState<NavGroup[]>([])
  const [systems, setSystems] = useState<SystemConfig>(defaultSystemConfig)
  const baseNavigation = role === 'hr' ? hrNavigation : role === 'system-admin' ? systemAdminNavigation : employeeNavigation
  const navigation = [...baseNavigation, ...powerNav].map((group) => {
    const groupRole = group.heading.startsWith('Power · ') ? 'hr' : role
    return { ...group, items: group.items.filter(({ href }) => access[navKey(href)] !== false && isSectionEnabled(groupRole, navKey(href), systems)) }
  })
  const isSampleAccount = pathname === '/demo/dashboard/system-admin/sample-new-account'

  useEffect(() => {
    const accountId = demoAccountByRole[role]
    if (!accountId) return
    const sync = () => {
      const map = readAccess()
      setAccess(map[accountId] ?? {})
      setSystems(systemConfigFor(DEMO_HR_ACCOUNT))
      setPowerNav(role === 'employee' && readPowerUsers()[accountId] ? powerNavigationFor(map[powerAccessId(accountId)] ?? {}) : [])
    }
    sync()
    window.addEventListener(ACCESS_EVENT, sync)
    window.addEventListener(SYSTEMS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(ACCESS_EVENT, sync)
      window.removeEventListener(SYSTEMS_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [role])

  async function handleLogout() {
    const ok = await confirm({ title: 'Would you really like to logout?', description: 'You will need to sign in again to return to your workspace.', confirmLabel: 'Yes, logout', tone: 'danger' })
    if (ok) router.replace('/demo')
  }

  if (isSampleAccount) return null

  const accountLabel = role === 'hr' ? 'HR Admin' : role === 'system-admin' ? 'System Admin' : 'Alex'
  return <WorkspaceSidebar role={role} navigation={navigation} accountLabel={accountLabel} onLogout={handleLogout} />
}

export function AccountDashboardSidebar({ role, dashboardHref, accountId, accountLabel, organizationId, unreadNotifications, canSwitch, logoutAction }: {
  role: Role
  dashboardHref: string
  accountId: string
  accountLabel: string
  organizationId?: string
  unreadNotifications?: number
  canSwitch: boolean
  logoutAction: () => Promise<void>
}) {
  const [unreadOverride, setUnreadOverride] = useState<{ orgId: string; count: number } | null>(null)
  useEffect(() => {
    setUnreadOverride(null)
  }, [organizationId, unreadNotifications])

  useEffect(() => {
    if (role !== 'employee' || !organizationId) return
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<{ organizationId?: string; delta?: number; all?: boolean }>).detail
      if (detail?.organizationId && detail.organizationId !== organizationId) return
      setUnreadOverride((current) => {
        const baseCount = current?.orgId === organizationId ? current.count : (unreadNotifications ?? 0)
        if (detail?.all || typeof detail?.delta !== 'number') {
          return { orgId: organizationId, count: 0 }
        }
        return { orgId: organizationId, count: Math.max(0, baseCount - detail.delta) }
      })
    }
    window.addEventListener(NOTIFICATIONS_READ_EVENT, onRead)
    return () => window.removeEventListener(NOTIFICATIONS_READ_EVENT, onRead)
  }, [role, organizationId, unreadNotifications])

  const activeUnread = organizationId && unreadOverride?.orgId === organizationId ? unreadOverride.count : (unreadNotifications ?? 0)
  const notificationsBadge = role === 'employee' && activeUnread > 0
    ? (activeUnread > 99 ? '99+' : String(activeUnread))
    : undefined

  const baseNavigation = role === 'hr' ? hrNavigation : role === 'system-admin' ? systemAdminNavigation : employeeNavigation
  const navigation = baseNavigation.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      const href = item.href.replace(`/demo/dashboard/${role}`, dashboardHref)
      return {
        ...item,
        href,
        badge: role === 'employee' && item.href.endsWith('/notifications') ? notificationsBadge : undefined,
      }
    }),
  }))
  if (canSwitch) navigation.push({ heading: 'Account', items: [{ label: 'Switch workspace', href: '/account', icon: UserRound, badge: undefined }] })
  const steps = getWorkspaceGuideSteps(role, dashboardHref, navigation.flatMap(({ items }) => items))
  return (
    <WorkspaceSidebar
      key={`${accountId}:${role}`}
      role={role}
      navigation={navigation}
      accountLabel={accountLabel}
      logoutAction={logoutAction}
      guide={{ accountId, steps }}
    />
  )
}

const guideHighlight = 'outline-2 -outline-offset-2 outline-[#facc15]'

function WorkspaceSidebar({ role, navigation, accountLabel, onLogout, logoutAction, guide }: {
  role: Role
  navigation: { heading: string; items: (Omit<NavGroup['items'][number], 'href'> & { href: string | null })[] }[]
  accountLabel: string
  onLogout?: () => Promise<void>
  logoutAction?: () => Promise<void>
  guide?: { accountId: string; steps: GuideStep[] }
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [guideStepIndex, setGuideStepIndex] = useState<number | null>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const navigationRef = useRef<HTMLElement>(null)
  const inlineGuideRef = useRef<HTMLDivElement>(null)
  const dismissGuideRef = useRef<(() => void) | null>(null)
  const setWorkspaceGuideStep = useCallback((step: number | null) => {
    if (step === 0) setMobileOpen(false)
    if (step === 0 || step === null) sidebarRef.current?.scrollTo({ top: 0 })
    setGuideStepIndex(step)
  }, [])
  const guideTarget = guideStepIndex === null ? undefined : guide?.steps[guideStepIndex]?.href
  const guideShowsSidebar = Boolean(guideTarget && guideStepIndex !== 0)
  const drawerOpen = (mobileOpen && guideStepIndex === null) || guideShowsSidebar

  function closeNavigation() {
    if (guideShowsSidebar) dismissGuideRef.current?.()
    setMobileOpen(false)
  }

  function toggleNavigation() {
    if (drawerOpen) {
      closeNavigation()
    } else if (guideStepIndex === 0 && guide?.steps[1]) {
      setWorkspaceGuideStep(1)
    } else {
      setMobileOpen(true)
    }
  }
  const workspaceLabel = role === 'hr' ? 'HR Dashboard' : role === 'system-admin' ? 'System Admin' : 'Employee Portal'

  useEffect(() => {
    if (!guideShowsSidebar) return
    const sidebar = sidebarRef.current
    const nav = navigationRef.current
    const target = nav?.querySelector('[data-guide-highlight]')
    if (!sidebar || !nav || !target) return

    const targetRow = target.closest('li')
    const revealTarget = () => {
      const scroller = getComputedStyle(nav).overflowY === 'visible' ? sidebar : nav
      const { top, bottom } = scroller.getBoundingClientRect()
      const targetBounds = target.getBoundingClientRect()
      const rowBounds = targetRow?.getBoundingClientRect() ?? targetBounds
      if (targetBounds.top < top || rowBounds.height > bottom - top) {
        scroller.scrollTop += targetBounds.top - top
      } else if (rowBounds.bottom > bottom) {
        scroller.scrollTop += rowBounds.bottom - bottom
      }
    }
    revealTarget()
    const observer = new ResizeObserver(revealTarget)
    observer.observe(sidebar)
    observer.observe(nav)
    if (targetRow) observer.observe(targetRow)
    return () => observer.disconnect()
  }, [guideTarget, guideShowsSidebar])

  return (
    <>
      <button
        type="button"
        aria-expanded={drawerOpen}
        aria-controls="dashboard-sidebar-navigation"
        aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
        onClick={toggleNavigation}
        className={`fixed right-[max(1rem,env(safe-area-inset-right))] top-[calc(1rem+env(safe-area-inset-top))] z-50 inline-flex size-11 items-center justify-center border border-[#111111]/15 bg-[#111111] text-[#f6f6f3] shadow-lg transition-colors hover:bg-[#3159ff] lg:hidden ${guideStepIndex === 0 ? guideHighlight : ''}`}
      >
        {drawerOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      {guideStepIndex === 0 && (
        <div ref={inlineGuideRef} className="fixed right-[max(1rem,env(safe-area-inset-right))] top-[calc(4.125rem+env(safe-area-inset-top))] z-50 w-[min(16rem,calc(100%-2rem))] lg:hidden" />
      )}
      {drawerOpen && !guideShowsSidebar && <button type="button" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 rounded-none bg-[#111111]/35 lg:hidden" />}
      <aside ref={sidebarRef} className={`fixed inset-y-0 right-0 z-40 flex w-[min(21rem,calc(100%-1rem))] min-w-0 flex-col bg-[#111111] text-[#f6f6f3] shadow-2xl transition-transform duration-300 ease-out max-lg:[@media(max-height:30rem)]:overflow-y-auto max-lg:[@media(max-height:30rem)]:overscroll-y-contain lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:w-72 lg:shrink-0 lg:translate-x-0 lg:shadow-none ${drawerOpen ? 'translate-x-0' : 'translate-x-full max-lg:invisible'} lg:border-r lg:border-[#111111]/15`}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))] max-lg:pt-[calc(1rem+env(safe-area-inset-top))] max-lg:[@media(max-height:30rem)]:min-h-full max-lg:[@media(max-height:30rem)]:flex-none lg:p-7">
          <Link href="/" className="mb-4 flex shrink-0 items-center gap-3 border-b border-white/15 pb-4 max-lg:pr-12 lg:mb-8 lg:pb-6">
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#3159ff] font-mono text-sm font-bold text-white">JT</span>
            <span>
              <strong className="block text-lg tracking-[-0.04em]">JuanT</strong>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">{workspaceLabel}</span>
            </span>
          </Link>
        <nav ref={navigationRef} id="dashboard-sidebar-navigation" className="scrollbar-hidden min-h-0 min-w-0 flex-1 flex-wrap gap-x-8 gap-y-6 overflow-y-auto overscroll-y-contain max-lg:[@media(max-height:30rem)]:flex-none max-lg:[@media(max-height:30rem)]:overflow-visible lg:flex" aria-label={`${role} navigation`}>
          {navigation.map((group) => {
            if (group.items.length === 0) return null

            return <div key={group.heading} className="min-w-0 lg:mb-7 lg:min-w-[180px]">
              <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">{group.heading}</p>
              <ul className="flex flex-col gap-1">
                {group.items.map(({ label, href, icon: Icon, badge }) => {
                  if (href === null) return (
                    <li key={label} className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-white/50" aria-disabled="true">
                      <Icon aria-hidden="true" className="size-4" /> {label}<span className="sr-only"> (unavailable)</span>
                    </li>
                  )
                  const isActive = href !== '#' && pathname === href
                  return (
                    <li key={label}>
                      <Link
                        href={href}
                        onClick={closeNavigation}
                        aria-current={isActive ? 'page' : undefined}
                        data-guide-highlight={href === guideTarget ? '' : undefined}
                        className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-[#3159ff] text-white hover:bg-action-hover' : 'text-white/65 hover:bg-white/10 hover:text-white'} ${href === guideTarget ? guideHighlight : ''}`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5 [overflow-wrap:anywhere]">
                          <Icon aria-hidden="true" className="size-4 shrink-0" />
                          {label}
                        </span>
                        {badge && <span className="bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111111]">{badge}</span>}
                      </Link>
                      {guideShowsSidebar && href === guideTarget && (
                        <div ref={inlineGuideRef} className="mt-1 mb-3 px-1 lg:hidden" />
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          })}
        </nav>
        {guide && (
          <WorkspaceGuide
            accountId={guide.accountId}
            role={role}
            steps={guide.steps}
            stepIndex={guideStepIndex}
            setStepIndex={setWorkspaceGuideStep}
            inlineGuideRef={inlineGuideRef}
            dismissRef={dismissGuideRef}
          />
        )}
        <div className={`flex shrink-0 items-start justify-between gap-3 border-t border-white/15 pt-3 lg:items-center lg:pt-5 ${guide ? 'mt-2' : 'mt-6'}`}>
          <p className="min-w-0 text-sm font-semibold text-white [overflow-wrap:anywhere] lg:truncate" title={accountLabel}>{accountLabel}</p>
          <form action={logoutAction} className="shrink-0">
            <button type={logoutAction ? 'submit' : 'button'} onClick={onLogout} className="inline-flex items-center gap-2 text-left text-sm font-semibold text-white/60 hover:text-white">
              <LogOut aria-hidden="true" className="size-4" /> Logout
            </button>
          </form>
        </div>
      </div>
    </aside>
    </>
  )
}
