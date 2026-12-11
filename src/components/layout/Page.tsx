import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../../lib/cx'
import { Icon } from '../icons/Icon'

export interface Crumb {
  label: string
  to?: string
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-fg-muted">
        {items.map((c, i) => (
          <li key={`${c.label}-${i}`} className="inline-flex items-center gap-1">
            {i > 0 && <Icon name="chevronRight" size={12} className="text-fg-subtle" />}
            {c.to && i < items.length - 1 ? (
              <Link to={c.to} className="hover:text-fg hover:underline">
                {c.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined} className={i === items.length - 1 ? 'text-fg-secondary' : undefined}>
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  breadcrumbs?: Crumb[]
  /** Element beside the title, e.g. a status badge. */
  meta?: ReactNode
  actions?: ReactNode
  /** Tabs or filters under the header. */
  children?: ReactNode
}

export function PageHeader({ title, description, breadcrumbs, meta, actions, children }: PageHeaderProps) {
  return (
    <header className="mb-6">
      {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
            {meta}
          </div>
          {description && <p className="mt-1 max-w-3xl text-sm text-fg-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">{actions}</div>}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </header>
  )
}

/**
 * Standard page frame: max width, responsive padding (--layout-page-*), optional header.
 * Every routed page renders inside one of these so spacing stays consistent.
 */
export function Page({
  header,
  children,
  width = 'default',
  className,
}: {
  header?: PageHeaderProps
  children: ReactNode
  /** default: 1440px max. narrow: 960px (forms, settings). full: no max. */
  width?: 'default' | 'narrow' | 'full'
  className?: string
}) {
  return (
    <div
      className={cx(
        'mx-auto w-full px-[var(--layout-page-px)] py-[var(--layout-page-py)]',
        width === 'default' && 'max-w-[var(--layout-content-max)]',
        width === 'narrow' && 'max-w-[960px]',
        className,
      )}
    >
      {header && <PageHeader {...header} />}
      {children}
    </div>
  )
}

/** Titled block inside a page. */
export function PageSection({ title, description, actions, children, className }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-8 last:mb-0', className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

/** Main column + side column; stacks below 1024px. */
export function SplitLayout({ main, aside, asideWidth = 360, className }: { main: ReactNode; aside: ReactNode; asideWidth?: number; className?: string }) {
  return (
    <div className={cx('grid gap-[var(--layout-gap)] lg:grid-cols-[minmax(0,1fr)_var(--aside-w)]', className)} style={{ ['--aside-w' as string]: `${asideWidth}px` }}>
      <div className="min-w-0">{main}</div>
      <aside className="min-w-0">{aside}</aside>
    </div>
  )
}

/** Responsive card grid: 1 column on phones, then 2, 3 or 4 columns. */
export function CardGrid({ cols = 3, children, className }: { cols?: 2 | 3 | 4 | 6; children: ReactNode; className?: string }) {
  const map = {
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-2 xl:grid-cols-3',
    4: 'sm:grid-cols-2 xl:grid-cols-4',
    6: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6',
  }
  return <div className={cx('grid gap-[var(--layout-gap)]', map[cols], className)}>{children}</div>
}
