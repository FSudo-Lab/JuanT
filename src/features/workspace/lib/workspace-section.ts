import { employeeNavigation, hrNavigation, systemAdminNavigation, type Role } from '@/lib/config/navigation'
import { getHrModule } from '@/lib/demo/hr-modules'

const navigationByRole = { employee: employeeNavigation, hr: hrNavigation, 'system-admin': systemAdminNavigation }
const directSections: Partial<Record<Role, Record<string, { title: string; group: string }>>> = {
  hr: { profile: { title: 'My Profile', group: 'Workspace' }, settings: { title: 'Settings', group: 'Support' } },
  'system-admin': {
    attendance: { title: 'Time In', group: 'Workspace' },
    'ask-juan': { title: 'Ask Juan', group: 'Support' },
  },
}

export function getWorkspaceSection(role: Role, section: string) {
  const path = `/demo/dashboard/${role}/${section}`
  const group = navigationByRole[role].find((item) => item.items.some(({ href }) => href === path))
  const navItem = group?.items.find(({ href }) => href === path)
  const hrModule = role === 'hr' ? getHrModule(section) : undefined
  const directSection = Object.hasOwn(directSections[role] ?? {}, section)
    ? directSections[role]?.[section]
    : undefined
  const title = hrModule?.title ?? navItem?.label ?? directSection?.title
  if (!title) return undefined

  return {
    title,
    area: hrModule?.group ?? group?.heading ?? directSection?.group ?? 'Workspace',
    navLabel: navItem?.label ?? title,
    hrModule,
  }
}
