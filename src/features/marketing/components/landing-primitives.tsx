import Link from 'next/link'
import type { ComponentProps, HTMLAttributes } from 'react'
import styles from './landing-design.module.css'

type LandingButtonProps = ComponentProps<typeof Link> & {
  variant?: 'primary' | 'secondary'
}

export function LandingButton({ variant = 'primary', className = '', ...props }: LandingButtonProps) {
  return <Link className={[styles.button, styles[variant], className].filter(Boolean).join(' ')} {...props} />
}

export function LandingLabel({ className = '', ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={[styles.label, className].filter(Boolean).join(' ')} {...props} />
}

export function LandingSection({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={[styles.system, styles.section, className].filter(Boolean).join(' ')} {...props} />
}
