import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

export function BackToUserAccess({ demo = false, className }: { demo?: boolean; className?: string }) {
  const href = demo ? '/demo/dashboard/system-admin/users' : '/account/system-admin/users'

  return (
    <Link
      href={href}
      className={cn('inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-lg border border-[#111111]/20 bg-white px-3 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#f6f6f3] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3159ff]', className)}
    >
      <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
      Back to User Access
    </Link>
  )
}
