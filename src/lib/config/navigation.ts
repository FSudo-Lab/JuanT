import {
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileText,
  FolderOpen,
  HandCoins,
  Handshake,
  HelpCircle,
  Inbox,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Network,
  Receipt,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  Timer,
  UserPlus,
  UserCog,
  UserPen,
  WandSparkles,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export type Role = 'employee' | 'hr' | 'system-admin'
export type NavItem = { label: string; href: string; icon: LucideIcon; badge?: string }
export type NavGroup = { heading: string; items: NavItem[] }
export type HrAccessKey = 'approval-center' | 'employee-management' | 'organization-structure' | '201-files' | 'company-documents' | 'recruitment' | 'onboarding' | 'attendance-management' | 'schedules-shifts' | 'leave-management' | 'overtime' | 'payroll-runs' | 'loans-reimbursements' | 'government-contributions' | 'evaluations' | 'eval-surveys' | 'offboarding' | 'final-pay' | 'reports-analytics' | 'ask-juan' | 'hr-settings'

export const hrAccessItems: { key: HrAccessKey; label: string }[] = [
  { key: 'approval-center', label: 'Approval Center (attendance, leave, overtime)' },
  { key: 'recruitment', label: 'Recruitment' },
  { key: 'onboarding', label: 'Onboarding' },
  { key: 'employee-management', label: 'Employee Management' },
  { key: 'offboarding', label: 'Offboarding & Clearance' },
  { key: 'organization-structure', label: 'Organization Structure' },
  { key: '201-files', label: 'Employee 201 Files' },
  { key: 'company-documents', label: 'Company Documents' },
  { key: 'payroll-runs', label: 'Payroll' },
  { key: 'loans-reimbursements', label: 'Loans & Reimbursements' },
  { key: 'government-contributions', label: 'Government Contributions & Tax' },
  { key: 'final-pay', label: 'Final Pay' },
  { key: 'evaluations', label: 'Evaluations' },
  { key: 'eval-surveys', label: 'Eval Surveys' },
  { key: 'reports-analytics', label: 'Reports & Analytics' },
  { key: 'ask-juan', label: 'Ask Juan AI' },
  { key: 'hr-settings', label: 'HR Settings' },
]

const employeeBase = '/demo/dashboard/employee'

export const employeeNavigation: NavGroup[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Dashboard', href: employeeBase, icon: LayoutDashboard },
      { label: 'Time In', href: `${employeeBase}/attendance`, icon: Clock3 },
      { label: 'My Schedule', href: `${employeeBase}/schedule`, icon: CalendarDays },
      { label: 'Leave Management', href: `${employeeBase}/leave`, icon: ShieldCheck },
      { label: 'My Requests', href: `${employeeBase}/requests`, icon: Inbox },
    ],
  },
  {
    heading: 'My Employment',
    items: [
      { label: 'Payroll & Payslips', href: `${employeeBase}/payroll`, icon: Wallet },
      { label: 'My Documents', href: `${employeeBase}/documents`, icon: FolderOpen },
      { label: 'My Profile', href: `${employeeBase}/profile`, icon: UserRound },
      { label: 'My Performance', href: `${employeeBase}/performance`, icon: BarChart3 },
      { label: 'Peer Evaluation', href: `${employeeBase}/peer-evaluation`, icon: ClipboardCheck },
    ],
  },
  {
    heading: 'Support',
    items: [
      { label: 'Notifications', href: `${employeeBase}/notifications`, icon: Bell, badge: '3' },
      { label: 'Ask Juan', href: `${employeeBase}/ask-juan`, icon: Bot },
      { label: 'Help & HR Support', href: `${employeeBase}/help`, icon: HelpCircle },
      { label: 'Settings', href: `${employeeBase}/settings`, icon: Settings },
    ],
  },
]

const hrBase = '/demo/dashboard/hr'
const hrItem = (label: string, slug: string, icon: LucideIcon, badge?: string): NavItem => ({ label, href: `${hrBase}/${slug}`, icon, badge })

export const hrNavigation: NavGroup[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Dashboard', href: hrBase, icon: LayoutDashboard },
      hrItem('Time In', 'attendance', Timer),
      hrItem('Approval Center', 'approval-center', CheckCircle2, '8'),
    ],
  },
  {
    heading: 'Employee Lifecycle',
    items: [
      hrItem('Recruitment', 'recruitment', UserPlus),
      hrItem('Onboarding', 'onboarding', Handshake),
      hrItem('Employee Management', 'employee-management', Users),
      hrItem('Offboarding & Clearance', 'offboarding', LogOut),
    ],
  },
  {
    heading: 'Records',
    items: [
      hrItem('Organization Structure', 'organization-structure', Network),
      hrItem('Employee 201 Files', '201-files', FolderOpen),
      hrItem('Company Documents', 'company-documents', FileText),
    ],
  },
  {
    heading: 'Compensation',
    items: [
      hrItem('Payroll', 'payroll-runs', Wallet),
      hrItem('Loans & Reimbursements', 'loans-reimbursements', HandCoins),
      hrItem('Government Contributions & Tax', 'government-contributions', Landmark),
      hrItem('Final Pay', 'final-pay', Receipt),
    ],
  },
  {
    heading: 'Employee Development',
    items: [
      hrItem('Evaluations', 'evaluations', Target),
      hrItem('Eval Surveys', 'eval-surveys', MessageCircle),
    ],
  },
  {
    heading: 'Insights & System',
    items: [
      hrItem('Reports & Analytics', 'reports-analytics', BarChart3),
      hrItem('Ask Juan AI', 'ask-juan', Bot),
      hrItem('Settings', 'hr-settings', Settings),
    ],
  },
]

const systemAdminBase = '/demo/dashboard/system-admin'

export const platformSettingsOverviewTitle = 'Platform settings overview'

export const systemAdminNavigation: NavGroup[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Dashboard', href: systemAdminBase, icon: LayoutDashboard },
      { label: 'User access', href: `${systemAdminBase}/users`, icon: UserCog },
      { label: 'Sample new account', href: `${systemAdminBase}/sample-new-account`, icon: WandSparkles },
    ],
  },
  {
    heading: 'System',
    items: [
      { label: 'Demo requests', href: systemAdminBase + '/demo-requests', icon: CalendarDays },
      { label: 'Audit log', href: `${systemAdminBase}/audit-log`, icon: FileText },
      { label: platformSettingsOverviewTitle, href: `${systemAdminBase}/settings`, icon: Settings },
    ],
  },
]
