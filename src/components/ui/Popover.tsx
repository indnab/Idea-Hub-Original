import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cx } from '../../lib/cx'

export interface PopoverTriggerProps {
  onClick: () => void
  'aria-expanded': boolean
  'aria-haspopup': 'menu' | 'dialog'
  'aria-controls': string
}

export interface PopoverProps {
  trigger: (props: PopoverTriggerProps) => ReactNode
  children: (close: () => void) => ReactNode
  /** Panel width on tablet/desktop. On phones the panel spans the screen under the top bar. */
  width?: number
  align?: 'start' | 'end'
  role?: 'menu' | 'dialog'
  label: string
  className?: string
}

/**
 * Anchored panel used by the notification, profile and role menus.
 * Closes on outside click, Escape (returning focus to the trigger) and route changes by the caller.
 */
export function Popover({ trigger, children, width = 320, align = 'end', role = 'dialog', label, className }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        root.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div ref={root} className={cx('relative', className)}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': role, 'aria-controls': id })}
      {open && (
        <div
          id={id}
          role={role}
          aria-label={label}
          style={{ ['--pw' as string]: `${width}px` }}
          className={cx(
            'z-[var(--z-overlay)] animate-fade-in overflow-hidden rounded-xl border border-border bg-white shadow-lg',
            'fixed inset-x-2 top-[calc(var(--layout-topbar-h)+4px)]',
            'sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:w-[var(--pw)]',
            align === 'end' ? 'sm:right-0' : 'sm:left-0',
          )}
        >
          {children(close)}
        </div>
      )}
    </div>
  )
}

/* ---------- Menu items for role="menu" popovers ---------- */
export function MenuItem({
  children,
  onSelect,
  selected,
  description,
  leading,
  danger,
}: {
  children: ReactNode
  onSelect: () => void
  selected?: boolean
  description?: ReactNode
  leading?: ReactNode
  danger?: boolean
}) {
  return (
    <button
      type="button"
      role={selected === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={selected}
      onClick={onSelect}
      className={cx(
        'flex w-full items-start gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none',
        selected && 'bg-primary-25',
        danger ? 'text-danger-700' : 'text-fg-secondary',
      )}
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className={cx('block font-medium', selected ? 'text-primary-700' : 'text-fg')}>{children}</span>
        {description && <span className="block text-xs text-fg-muted">{description}</span>}
      </span>
    </button>
  )
}

export function MenuDivider() {
  return <div role="separator" className="my-1 h-px bg-border" />
}
