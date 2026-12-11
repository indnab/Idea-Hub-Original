import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'ai' | 'navy'

const TONE: Record<BadgeTone, { cls: string; dot: string }> = {
  neutral: { cls: 'bg-gray-50 text-fg-secondary border-gray-200', dot: 'bg-gray-400' },
  primary: { cls: 'bg-primary-50 text-primary-700 border-primary-100', dot: 'bg-primary-500' },
  success: { cls: 'bg-success-50 text-success-700 border-success-100', dot: 'bg-success-500' },
  warning: { cls: 'bg-warning-50 text-warning-700 border-warning-100', dot: 'bg-warning-500' },
  danger: { cls: 'bg-danger-50 text-danger-700 border-danger-100', dot: 'bg-danger-500' },
  info: { cls: 'bg-info-50 text-info-700 border-info-100', dot: 'bg-info-500' },
  ai: { cls: 'bg-ai-50 text-ai-700 border-ai-200', dot: 'bg-ai-500' },
  navy: { cls: 'bg-navy-900 text-white border-navy-900', dot: 'bg-primary-300' },
}

export interface BadgeProps {
  tone?: BadgeTone
  /** Leading status dot. */
  dot?: boolean
  icon?: IconName
  size?: 'sm' | 'md'
  children: ReactNode
  className?: string
}

export function Badge({ tone = 'neutral', dot, icon, size = 'md', children, className }: BadgeProps) {
  const t = TONE[tone]
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-[var(--badge-radius)] border font-medium whitespace-nowrap',
        size === 'sm' ? 'h-5 px-1.5 text-2xs' : 'h-[var(--badge-h)] px-[var(--badge-px)] text-xs',
        t.cls,
        className,
      )}
    >
      {dot && <span className={cx('size-1.5 rounded-full', t.dot)} aria-hidden />}
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  )
}

/* ---------- Status badge: one mapping for every lifecycle status in the spec ---------- */
export type LifecycleStatus =
  | 'Draft'
  | 'Scheduled'
  | 'Live'
  | 'ClosingSoon'
  | 'Closed'
  | 'Archived'
  | 'Submitted'
  | 'Shortlisted'
  | 'NotShortlisted'
  | 'InEvaluation'
  | 'ForDecision'
  | 'MoreInfoRequested'
  | 'Accepted'
  | 'Rejected'
  | 'Parked'
  | 'InImplementation'
  | 'Implemented'
  | 'Withdrawn'
  | 'Done'
  | 'InReview'
  | 'Queued'
  | 'Failed'

const STATUS: Record<LifecycleStatus, { tone: BadgeTone; label: string }> = {
  Draft: { tone: 'neutral', label: 'Draft' },
  Scheduled: { tone: 'info', label: 'Scheduled' },
  Live: { tone: 'success', label: 'Live' },
  ClosingSoon: { tone: 'warning', label: 'Closing soon' },
  Closed: { tone: 'neutral', label: 'Closed' },
  Archived: { tone: 'neutral', label: 'Archived' },
  Submitted: { tone: 'info', label: 'Submitted' },
  Shortlisted: { tone: 'primary', label: 'Shortlisted' },
  NotShortlisted: { tone: 'neutral', label: 'Not shortlisted' },
  InEvaluation: { tone: 'warning', label: 'In evaluation' },
  ForDecision: { tone: 'primary', label: 'For decision' },
  MoreInfoRequested: { tone: 'warning', label: 'More info requested' },
  Accepted: { tone: 'success', label: 'Accepted' },
  Rejected: { tone: 'danger', label: 'Rejected' },
  Parked: { tone: 'neutral', label: 'Parked' },
  InImplementation: { tone: 'info', label: 'In implementation' },
  Implemented: { tone: 'success', label: 'Implemented' },
  Withdrawn: { tone: 'neutral', label: 'Withdrawn' },
  Done: { tone: 'success', label: 'Done' },
  InReview: { tone: 'ai', label: 'In review' },
  Queued: { tone: 'neutral', label: 'Queued' },
  Failed: { tone: 'danger', label: 'Failed' },
}

export function StatusBadge({ status, size }: { status: LifecycleStatus; size?: 'sm' | 'md' }) {
  const s = STATUS[status]
  return (
    <Badge tone={s.tone} dot size={size}>
      {s.label}
    </Badge>
  )
}

/* ---------- Count badge (tabs, nav) ---------- */
export function CountBadge({ count, tone = 'neutral', className }: { count: number; tone?: 'neutral' | 'primary' | 'danger' | 'dark'; className?: string }) {
  const cls = {
    neutral: 'bg-gray-100 text-fg-secondary',
    primary: 'bg-primary-100 text-primary-700',
    danger: 'bg-danger-500 text-white',
    dark: 'bg-white/10 text-[var(--nav-fg)]',
  }[tone]
  return (
    <span className={cx('inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-2xs font-semibold tabular', cls, className)}>
      {count > 999 ? '999+' : count}
    </span>
  )
}

/* ---------- Tag (removable chip) ---------- */
export function Tag({ children, onRemove, className }: { children: ReactNode; onRemove?: () => void; className?: string }) {
  return (
    <span className={cx('inline-flex h-7 items-center gap-1 rounded-md border border-border bg-white px-2 text-xs font-medium text-fg-secondary', className)}>
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="Remove" className="-mr-1 rounded p-0.5 text-fg-subtle hover:bg-gray-100 hover:text-fg">
          <Icon name="x" size={12} />
        </button>
      )}
    </span>
  )
}
