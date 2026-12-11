import { useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAV_GROUPS, navForRole, type NavItem } from '../app/navigation'
import { ROLE_BY_ID } from '../app/roles'
import { Icon } from '../components/icons/Icon'
import { cx } from '../lib/cx'
import { useViewport } from '../lib/useMediaQuery'
import { useRole } from '../store/sessionStore'
import { useUi } from '../store/uiStore'
import { Logo } from './Logo'

/*
 * One sidebar implementation, rendered in two places by AppShell:
 *   - <Sidebar/>:        persistent column. Desktop (>= 1280px) expanded or collapsed; tablet (768-1279px) icon rail.
 *   - <NavDrawer/>:      off-canvas copy of the same <SidebarNav/> for phones, and the expanded overlay on tablets.
 */

function NavRow({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <li>
      <NavLink
        to={item.path}
        end={item.path === '/'}
        onClick={onNavigate}
        aria-label={collapsed ? item.label : undefined}
        // The rail scrolls vertically, so a CSS tooltip would be clipped; the native title shows the label.
        title={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          cx(
            'group relative flex h-[var(--nav-item-h)] items-center gap-3 rounded-[var(--nav-item-radius)] text-sm font-medium transition-colors',
            collapsed ? 'justify-center px-0' : 'px-4',
            isActive
              ? 'font-semibold text-[var(--nav-item-active-fg)] shadow-[0_6px_16px_-6px_rgb(10_14_80/0.6)] ring-2 ring-white/80 [background:var(--nav-item-active-bg)]'
              : 'text-[var(--nav-fg)] hover:bg-[var(--nav-item-hover-bg)] hover:text-white',
          )
        }
      >
        {({ isActive }) => (
          <>
            <Icon name={item.icon} size={18} className={cx(isActive ? 'text-white' : 'text-white/85 group-hover:text-white')} />
            {!collapsed && <span className="truncate">{item.label}</span>}
            {!collapsed && item.ai && <span className="ml-auto rounded-full bg-white/15 px-1.5 text-2xs font-semibold text-white">AI</span>}
            {!collapsed && isActive && !item.ai && <Icon name="chevronRight" size={16} className="ml-auto text-white" />}
          </>
        )}
      </NavLink>
    </li>
  )
}

export function SidebarNav({ collapsed, onNavigate, showCollapse }: { collapsed: boolean; onNavigate?: () => void; showCollapse?: boolean }) {
  const role = useRole()
  const items = navForRole(role)
  const toggle = useUi((s) => s.toggleSidebar)
  const roleMeta = ROLE_BY_ID[role]

  return (
    <div className="flex h-full flex-col [background:var(--nav-bg)]">
      <div className={cx('flex shrink-0 items-center border-b border-[var(--nav-border)]', collapsed ? 'h-[var(--layout-topbar-h)] justify-center' : 'px-5 py-4')}>
        <Logo collapsed={collapsed} />
      </div>

      <nav aria-label="Main" className="ih-scroll-dark flex-1 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const groupItems = items.filter((i) => i.group === group)
          if (!groupItems.length) return null
          return (
            <div key={group} className="mb-5 last:mb-0">
              {collapsed ? (
                <div className="mx-auto mb-2 h-px w-6 bg-[var(--nav-border)]" aria-hidden />
              ) : (
                <p className="ih-overline mb-1.5 px-3 text-[var(--nav-fg-muted)]">{group}</p>
              )}
              <ul className="space-y-0.5">
                {groupItems.map((item) => (
                  <NavRow key={item.id} item={item} collapsed={collapsed} onNavigate={onNavigate} />
                ))}
              </ul>
            </div>
          )
        })}
      </nav>

      <div className={cx('shrink-0 border-t border-[var(--nav-border)] p-3', collapsed && !showCollapse && 'hidden')}>
        {!collapsed && (
          <div className="mb-2 rounded-xl bg-white/[0.08] px-3 py-2.5">
            <p className="text-2xs text-[var(--nav-fg-muted)]">Viewing as</p>
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <span className="size-2 rounded-full" style={{ background: roleMeta.color }} aria-hidden />
              {roleMeta.label}
            </p>
            <p className="mt-1 text-2xs text-[var(--nav-fg-muted)]">Original Idea Hub · prototype</p>
          </div>
        )}
        {showCollapse && (
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cx(
              'flex h-9 w-full items-center gap-3 rounded-md text-sm text-[var(--nav-fg-muted)] transition-colors hover:bg-[var(--nav-item-hover-bg)] hover:text-white',
              collapsed ? 'justify-center' : 'px-3',
            )}
          >
            <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={16} />
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
      </div>
    </div>
  )
}

/** Persistent sidebar column (tablet and desktop). */
export function Sidebar() {
  const viewport = useViewport()
  const collapsedPref = useUi((s) => s.sidebarCollapsed)
  if (viewport === 'mobile') return null
  const collapsed = viewport === 'tablet' || collapsedPref
  return (
    <aside
      className="sticky top-0 z-[var(--z-sidebar)] h-dvh shrink-0 transition-[width] duration-200"
      style={{ width: collapsed ? 'var(--layout-sidebar-w-collapsed)' : 'var(--layout-sidebar-w)' }}
    >
      <SidebarNav collapsed={collapsed} showCollapse={viewport === 'desktop'} />
    </aside>
  )
}

/** Off-canvas navigation for phones, and the expanded overlay on tablets. */
export function NavDrawer() {
  const open = useUi((s) => s.navDrawerOpen)
  const setOpen = useUi((s) => s.setNavDrawer)
  const viewport = useViewport()
  const { pathname } = useLocation()

  useEffect(() => setOpen(false), [pathname, setOpen])
  useEffect(() => {
    if (viewport === 'desktop') setOpen(false)
  }, [viewport, setOpen])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[var(--z-overlay)]" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 animate-fade-in bg-[var(--overlay-bg)]" onClick={() => setOpen(false)} aria-hidden />
      <div className="absolute inset-y-0 left-0 w-[min(var(--layout-sidebar-w),85vw)] animate-slide-in-left shadow-xl">
        <SidebarNav collapsed={false} onNavigate={() => setOpen(false)} />
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
          className="absolute top-3.5 right-3 inline-flex size-8 items-center justify-center rounded-md text-[var(--nav-fg)] hover:bg-white/10"
        >
          <Icon name="x" size={18} />
        </button>
      </div>
    </div>
  )
}
