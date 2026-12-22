import { ArrowUpRight } from 'lucide-react'
import type { FormEventHandler, ReactNode } from 'react'

type Props = {
  defaults?: { email: string; password: string }
  label?: string
  action?: (data: FormData) => void
  pending?: boolean
  onSubmit?: FormEventHandler<HTMLFormElement>
  verification?: ReactNode
}

export function SignInForm({ defaults, label = 'Sign in', action, pending, onSubmit, verification }: Props) {
  const inputClass = 'border border-[#111111]/20 bg-transparent px-4 py-3 font-normal outline-none focus:border-[#3159ff]'

  return (
    <form className="mt-6" method={action ? undefined : 'post'} action={action} onSubmit={onSubmit}>
      <fieldset disabled={pending || (!action && !onSubmit)} className="flex flex-col gap-5 disabled:opacity-60">
        <label className="flex flex-col gap-2 text-sm font-semibold">
          Work email
          <input name="email" type="email" defaultValue={defaults?.email} autoComplete={defaults ? 'off' : 'email'} required className={inputClass} />
        </label>
        <label className="flex flex-col gap-2 text-sm font-semibold">
          Password
          <input name="password" type="password" defaultValue={defaults?.password} autoComplete={defaults ? 'off' : 'current-password'} required className={inputClass} />
        </label>
        {verification}
        <button type="submit" className="mt-3 inline-flex items-center justify-center gap-2 bg-[#3159ff] px-5 py-3 text-sm font-semibold text-white enabled:hover:bg-action-hover">
          {label} <ArrowUpRight aria-hidden="true" />
        </button>
      </fieldset>
    </form>
  )
}
