import { Children, isValidElement, useEffect, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import { cx } from '../../lib/cx'

export interface RevealProps {
  /** The item has a valid answer. Drives which items are open when the form first appears. */
  complete: boolean
  /** The person may continue without filling this item. Shows "Skip" while it is empty. */
  optional?: boolean
  /** Only the Continue / Skip button moves on. Use for items with several inputs or tables. */
  manual?: boolean
  /** Spans the full row when the container is a grid. */
  wide?: boolean
  children: ReactNode
}

/** One step of a progressive form. Render it inside <Progressive>. */
export function Reveal(props: RevealProps): ReactElement {
  return <>{props.children}</>
}

const CONTROL = 'input:not([type=hidden]):not([type=file]):not([disabled]), textarea:not([disabled]), select:not([disabled])'
const isoDate = /^(\d{4})-\d{2}-\d{2}$/

/**
 * Shows a form one item at a time. When the person finishes an item (Enter, tabbing away, picking from a list,
 * or "Continue"), the next item appears, scrolls into view and takes the cursor, so nothing needs scrolling.
 * Items already filled in (an edited draft, AI-drafted content) open straight away, and revealed items stay open.
 */
export function Progressive({
  children,
  revealAll = false,
  className,
  autoFocus = true,
  showAll = false,
}: {
  children: ReactNode
  /** Open every item at once, e.g. when content was drafted by AI. */
  revealAll?: boolean
  className?: string
  autoFocus?: boolean
  /** Keep every item on screen from the start; only the cursor moves from item to item. */
  showAll?: boolean
}) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<RevealProps>[]
  const total = items.length
  const completes = items.map((i) => i.props.complete)
  const [shown, setShown] = useState(() => {
    if (showAll) {
      const firstOpen = completes.indexOf(false)
      return firstOpen === -1 ? total : firstOpen + 1
    }
    if (revealAll) return total
    // Open everything up to the last answered item, plus the next one, so earlier answers are never hidden.
    const lastDone = completes.lastIndexOf(true)
    return lastDone === -1 ? Math.min(1, total) : Math.min(total, lastDone + 2)
  })
  const root = useRef<HTMLDivElement>(null)
  const wanted = useRef(false)
  const focusIndex = useRef<number | null>(null)
  const [tick, setTick] = useState(0)

  // Content drafted by AI after the form opened shows everything.
  // Optional items, and finished tables or pickers, open the next item by themselves without moving the cursor.
  let open = shown
  while (open < total && (items[open - 1].props.optional || (items[open - 1].props.manual && items[open - 1].props.complete))) open += 1
  const count = revealAll ? total : open
  // The item the cursor is on, and how many are drawn.
  const cur = showAll ? open : count
  const visible = showAll || revealAll ? total : open

  const focusItem = (index: number, scroll: boolean) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-progressive-item="${index}"]`)
    if (!el) return
    const target = el.querySelector<HTMLElement>(CONTROL) ?? el.querySelector<HTMLElement>('button:not([disabled])')
    if (scroll) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    target?.focus({ preventScroll: true })
  }

  // First visit with something still to fill in: put the cursor there.
  useEffect(() => {
    const firstOpen = items.slice(0, cur).findIndex((i) => !i.props.complete && !i.props.optional)
    if (autoFocus && (showAll || !revealAll) && firstOpen !== -1) focusItem(firstOpen, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Moves on when the open item is answered. Runs after render so it sees the value just typed.
  useEffect(() => {
    if (!wanted.current) return
    wanted.current = false
    if (cur >= total) return
    // Tabbing away or pressing Enter only moves on once the open item has an answer.
    if (!items[cur - 1].props.complete) return
    // Items already answered, and optional ones, never hold the form back.
    let n = cur + 1
    while (n < total && (items[n - 1].props.complete || items[n - 1].props.optional)) n += 1
    let target = cur
    for (let i = cur; i < n; i += 1) {
      if (!items[i].props.optional && !items[i].props.complete) {
        target = i
        break
      }
    }
    focusIndex.current = target
    setShown(n)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])

  useEffect(() => {
    if (focusIndex.current === null) return
    const idx = focusIndex.current
    focusIndex.current = null
    focusItem(idx, true)
  }, [shown])

  const request = () => {
    wanted.current = true
    setTick((t) => t + 1)
  }

  const handlers = (index: number) => ({
    onBlur: (e: React.FocusEvent<HTMLDivElement>) => {
      if (index !== cur - 1 || items[index].props.manual) return
      if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
      request()
    },
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
      if (index !== cur - 1 || items[index].props.manual || e.key !== 'Enter' || e.defaultPrevented) return
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'checkbox') request()
      else if (t.tagName === 'TEXTAREA' && (e.ctrlKey || e.metaKey)) request()
    },
    onChange: (e: React.ChangeEvent<HTMLDivElement>) => {
      if (index !== cur - 1 || items[index].props.manual) return
      const t = e.target as HTMLInputElement | HTMLSelectElement
      if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'radio')) request()
      else if (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'date') {
        const m = isoDate.exec(t.value)
        if (m && Number(m[1]) >= 2000) request()
      }
    },
  })

  return (
    <div ref={root} className={className}>
      {items.slice(0, visible).map((item, i) => (
        <div key={item.key ?? i} data-progressive-item={i} className={cx('min-w-0 scroll-mt-24', item.props.wide && 'sm:col-span-2', !showAll && i === cur - 1 && i > 0 && 'ih-reveal')} {...handlers(i)}>
          {item.props.children}
        </div>
      ))}
    </div>
  )
}
