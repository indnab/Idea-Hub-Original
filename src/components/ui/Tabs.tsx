import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'
import { CountBadge } from './Badge'

export interface TabItem {
  id: string
  label: ReactNode
  icon?: IconName
  count?: number
  disabled?: boolean
}

export interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  /** underline: page-level sections. pill: in-card filters (My Voting / All Ideas). */
  variant?: 'underline' | 'pill'
  ariaLabel: string
  className?: string
  /** Id prefix used to link tabs to TabPanel. */
  idBase?: string
}

/**
 * Accessible tab list (WAI-ARIA tabs pattern): arrow keys move between tabs, Home/End jump.
 * Overflows horizontally on narrow screens instead of wrapping.
 */
export function Tabs({ items, value, onChange, variant = 'underline', ariaLabel, className, idBase }: TabsProps) {
  const auto = useId()
  const base = idBase ?? auto
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const onKey = (e: KeyboardEvent, index: number) => {
    const enabled = items.map((t, i) => (t.disabled ? -1 : i)).filter((i) => i >= 0)
    const pos = enabled.indexOf(index)
    let next: number | undefined
    if (e.key === 'ArrowRight') next = enabled[(pos + 1) % enabled.length]
    if (e.key === 'ArrowLeft') next = enabled[(pos - 1 + enabled.length) % enabled.length]
    if (e.key === 'Home') next = enabled[0]
    if (e.key === 'End') next = enabled[enabled.length - 1]
    if (next !== undefined) {
      e.preventDefault()
      refs.current[next]?.focus()
      onChange(items[next].id)
    }
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx(
        'ih-no-scrollbar flex overflow-x-auto',
        // Design language: segmented control, active segment solid blue.
        'inline-flex max-w-full rounded-lg border border-border bg-[var(--tabs-pill-bg)] p-0.5 shadow-xs',
        className,
      )}
    >
      {items.map((t, i) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            id={`${base}-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            disabled={t.disabled}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cx(
              'inline-flex shrink-0 items-center gap-2 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40',
              cx(variant === 'underline' ? 'h-9 px-3.5' : 'h-8 px-3', 'rounded-md', active ? 'bg-primary-600 text-white shadow-xs' : 'text-fg-secondary hover:bg-gray-50 hover:text-fg'),
            )}
          >
            {t.icon && <Icon name={t.icon} size={16} />}
            {t.label}
            {t.count !== undefined && <CountBadge count={t.count} tone={active ? 'dark' : 'neutral'} className={active ? 'bg-white/20! text-white!' : undefined} />}
          </button>
        )
      })}
    </div>
  )
}

export function TabPanel({ tabId, idBase, children, className }: { tabId: string; idBase: string; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={`${idBase}-panel-${tabId}`} aria-labelledby={`${idBase}-tab-${tabId}`} tabIndex={0} className={cx('focus-visible:outline-none', className)}>
      {children}
    </div>
  )
}
