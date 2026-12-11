import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'

/* ---------- Card ---------- */
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Removes padding (tables, charts that bleed to the edge). */
  flush?: boolean
  /** Hover lift for clickable cards. */
  interactive?: boolean
  /** Muted variant for secondary panels. */
  muted?: boolean
}

export function Card({ flush, interactive, muted, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cx(
        'rounded-[var(--card-radius)] border border-[var(--card-border)] shadow-[var(--card-shadow)]',
        muted ? 'bg-surface-muted' : 'bg-[var(--card-bg)]',
        !flush && 'p-[var(--card-pad)]',
        interactive && 'transition-shadow duration-150 hover:shadow-[var(--card-shadow-hover)] focus-within:shadow-[var(--card-shadow-hover)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

/* ---------- Card header ---------- */
export function CardHeader({
  title,
  description,
  icon,
  actions,
  className,
  divider,
}: {
  title: ReactNode
  description?: ReactNode
  icon?: IconName
  actions?: ReactNode
  className?: string
  /** Bottom border, for flush cards with a table below. */
  divider?: boolean
}) {
  return (
    <div
      className={cx(
        'flex items-start justify-between gap-3',
        divider ? 'border-b border-border px-[var(--card-pad)] py-4' : 'mb-4',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
            <Icon name={icon} size={16} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mt-4 flex items-center justify-end gap-2 border-t border-border pt-4', className)}>{children}</div>
}

/* ---------- KPI / stat card ---------- */
export interface StatCardProps {
  label: ReactNode
  value: ReactNode
  icon?: IconName
  /** e.g. "+12%" with direction. */
  delta?: { value: string; direction: 'up' | 'down' | 'flat'; label?: string; positiveIsGood?: boolean }
  hint?: ReactNode
  onClick?: () => void
  className?: string
}

export function StatCard({ label, value, icon, delta, hint, onClick, className }: StatCardProps) {
  const good = delta && (delta.positiveIsGood ?? true) ? delta.direction === 'up' : delta?.direction === 'down'
  const deltaCls = !delta || delta.direction === 'flat' ? 'text-fg-muted bg-gray-100' : good ? 'text-success-700 bg-success-50' : 'text-danger-700 bg-danger-50'
  const Body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs leading-tight font-medium text-fg-muted sm:text-sm">{label}</span>
        {icon && (
          <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-gray-50 text-fg-muted">
            <Icon name={icon} size={15} />
          </span>
        )}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-fg tabular sm:text-3xl">{value}</div>
      {(delta || hint) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {delta && (
            <span className={cx('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium', deltaCls)}>
              {delta.direction !== 'flat' && <Icon name={delta.direction === 'up' ? 'arrowUpRight' : 'arrowDownRight'} size={12} />}
              {delta.value}
            </span>
          )}
          {(delta?.label || hint) && <span className="text-fg-muted">{delta?.label ?? hint}</span>}
        </div>
      )}
    </>
  )
  const base = cx('ih-card p-4 text-left sm:p-5', className)
  return onClick ? (
    <button type="button" onClick={onClick} className={cx(base, 'w-full transition-shadow hover:shadow-md')}>
      {Body}
    </button>
  ) : (
    <div className={base}>{Body}</div>
  )
}
