import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../../lib/cx'
import { IconButton } from './Button'

/** Locks body scroll, closes on Escape, keeps focus inside, restores focus on close. */
function useDialog(open: boolean, onCloseProp: () => void, panel: RefObject<HTMLElement | null>) {
  // Keep the latest onClose without re-running the effect (which would steal focus on every render).
  const closeRef = useRef(onCloseProp)
  useEffect(() => {
    closeRef.current = onCloseProp
  })
  useEffect(() => {
    const onClose = () => closeRef.current()
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const focusables = () =>
      Array.from(
        panel.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [],
      )
    requestAnimationFrame(() => (focusables()[0] ?? panel.current)?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
      if (e.key === 'Tab') {
        const els = focusables()
        if (!els.length) return
        const first = els[0]
        const last = els[els.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open, panel])
}

/* ---------- Modal ---------- */
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl'
const W: Record<ModalSize, string> = {
  sm: 'sm:max-w-[var(--modal-w-sm)]',
  md: 'sm:max-w-[var(--modal-w-md)]',
  lg: 'sm:max-w-[var(--modal-w-lg)]',
  xl: 'sm:max-w-[var(--modal-w-xl)]',
}

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** Small element before the title (e.g. <AiBadge/>). */
  eyebrow?: ReactNode
  size?: ModalSize
  footer?: ReactNode
  children?: ReactNode
  /** Prevent closing on backdrop click (forms with unsaved data). */
  dismissible?: boolean
}

/**
 * Centred dialog on tablet and desktop; bottom sheet on phones (< 640px).
 */
export function Modal({ open, onClose, title, description, eyebrow, size = 'md', footer, children, dismissible = true }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descId = useId()
  useDialog(open, onClose, panel)
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[var(--z-modal)] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-[var(--overlay-bg)]" onClick={dismissible ? onClose : undefined} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cx(
          'relative flex max-h-[92dvh] w-full animate-slide-up flex-col bg-white shadow-[var(--modal-shadow)] focus:outline-none',
          'rounded-t-[var(--modal-radius)] sm:rounded-[var(--modal-radius)]',
          W[size],
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-gray-200 sm:hidden" aria-hidden />
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-2 sm:px-[var(--modal-pad)] sm:pt-[var(--modal-pad)]">
          <div className="min-w-0">
            {eyebrow && <div className="mb-2">{eyebrow}</div>}
            <h2 id={titleId} className="text-lg font-semibold sm:text-xl">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-sm text-fg-muted">
                {description}
              </p>
            )}
          </div>
          <IconButton icon="x" label="Close" onClick={onClose} size="sm" className="-mt-1 -mr-2" />
        </div>
        <div className="ih-scroll flex-1 overflow-y-auto px-5 py-3 sm:px-[var(--modal-pad)]">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end sm:px-[var(--modal-pad)] [&>*]:w-full sm:[&>*]:w-auto">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Drawer (side panel) ---------- */
export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  eyebrow?: ReactNode
  side?: 'right' | 'left'
  /** CSS width on tablet/desktop. Phones always get full width. */
  width?: string
  footer?: ReactNode
  children?: ReactNode
  /** Header area tint, e.g. AI drawers. */
  tone?: 'default' | 'ai'
}

export function Drawer({ open, onClose, title, eyebrow, side = 'right', width = 'var(--drawer-w)', footer, children, tone = 'default' }: DrawerProps) {
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useDialog(open, onClose, panel)
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[var(--z-modal)]">
      <div className="absolute inset-0 animate-fade-in bg-[var(--overlay-bg)]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ ['--w' as string]: width }}
        className={cx(
          'absolute inset-y-0 flex w-full flex-col bg-white shadow-[var(--modal-shadow)] focus:outline-none sm:w-[var(--w)] sm:max-w-[92vw]',
          side === 'right' ? 'right-0 animate-slide-in-right' : 'left-0 animate-slide-in-left',
        )}
      >
        <div className={cx('flex items-start justify-between gap-3 border-b px-5 py-4', tone === 'ai' ? 'border-ai-100 bg-ai-25' : 'border-border')}>
          <div className="min-w-0">
            {eyebrow && <div className="mb-1.5">{eyebrow}</div>}
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
          </div>
          <IconButton icon="x" label="Close" onClick={onClose} size="sm" className="-mr-2" />
        </div>
        <div className="ih-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
