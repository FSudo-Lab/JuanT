import type { ReactNode } from 'react'
import styles from './responsive-table.module.css'

export function ResponsiveTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <table role="table" className={`${styles.table} w-full table-fixed text-left text-sm`}>
      <caption className="sr-only">{label}</caption>
      {children}
    </table>
  )
}

export function TableCellLabel({ children }: { children: ReactNode }) {
  return <span aria-hidden="true" className={styles.cellLabel}>{children}</span>
}
