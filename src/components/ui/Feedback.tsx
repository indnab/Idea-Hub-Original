import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'

/* ---------- Spinner ---------- */
export function Spinner({ size = 16, className, label }: { size?: number; className?: string; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={cx('animate-spin', className)}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className, lines }: { className?: string; lines?: number }) {
  if (lines) {
    return (
      <div className="space-y-2" aria-hidden>
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className={cx('ih-skeleton h-3', i === lines - 1 && 'w-2/3', className)} />
        ))}
      </div>
    )
  }
  return <div className={cx('ih-skeleton', className)} aria-hidden />
}

/* ---------- Alert / inline message ---------- */
export type AlertTone = 'info' | 'success' | 'warning' | 'danger' | 'ai'

const ALERT: Record<AlertTone, { box: string; icon: IconName; iconCls: string }> = {
  info: { box: 'bg-info-50 border-info-100 text-info-700', icon: 'info', iconCls: 'text-info-600' },
  success: { box: 'bg-success-50 border-success-100 text-success-700', icon: 'checkCircle', iconCls: 'text-success-600' },
  warning: { box: 'bg-warning-50 border-warning-100 text-warning-700', icon: 'alertTriangle', iconCls: 'text-warning-600' },
  danger: { box: 'bg-danger-50 border-danger-100 text-danger-700', icon: 'alertCircle', iconCls: 'text-danger-600' },
  ai: { box: 'bg-ai-25 border-ai-200 text-ai-800', icon: 'sparkles', iconCls: 'text-ai-600' },
}

export function Alert({
  tone = 'info',
  title,
  children,
  action,
  onClose,
  className,
}: {
  tone?: AlertTone
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
  onClose?: () => void
  className?: string
}) {
  const t = ALERT[tone]
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cx('flex gap-3 rounded-lg border px-4 py-3 text-sm', t.box, className)}
    >
      <Icon name={t.icon} size={18} className={cx('mt-px', t.iconCls)} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(Boolean(title) && 'mt-0.5', 'opacity-90')}>{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="-m-1 self-start rounded p-1 opacity-70 hover:opacity-100">
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  )
}

/* ---------- Empty state ---------- */
export function EmptyState({
  icon = 'layers',
  title,
  description,
  action,
  className,
  compact,
}: {
  icon?: IconName
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
  compact?: boolean
}) {
  return (
    <div className={cx('flex flex-col items-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14', className)}>
      <span className="mb-4 inline-flex size-11 items-center justify-center rounded-xl border border-border bg-white text-fg-muted shadow-xs">
        <Icon name={icon} size={20} />
      </span>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-fg-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

/* ---------- Progress bar ---------- */
export type ProgressTone = 'primary' | 'success' | 'warning' | 'danger' | 'ai'
const BAR: Record<ProgressTone, string> = {
  primary: 'bg-primary-600',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  danger: 'bg-danger-500',
  ai: 'bg-ai-500',
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'primary',
  size = 'md',
  label,
  showValue,
  className,
}: {
  value: number
  max?: number
  tone?: ProgressTone
  size?: 'sm' | 'md'
  label?: string
  showValue?: boolean
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          {label && <span className="font-medium text-fg-secondary">{label}</span>}
          {showValue && <span className="tabular text-fg-muted">{Math.round(pct)}%</span>}
        </div>
      )}
      <div
        className={cx('w-full overflow-hidden rounded-full bg-gray-100', size === 'sm' ? 'h-1.5' : 'h-2')}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-label={label}
      >
        <div className={cx('h-full rounded-full transition-[width] duration-300', BAR[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
