import { Suspense, useEffect, useRef, type RefObject } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { NAV_ITEMS } from '../app/navigation'
import { Spinner } from '../components/ui/Feedback'
import { Toaster } from '../components/ui/Toast'
import { CopilotPanel } from './CopilotPanel'
import { useCopilotShortcut } from './hooks'
import { GlobalSearch } from './GlobalSearch'
import { NavDrawer, Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

/** Sets the document title and moves focus to the page on navigation (screen-reader friendly). */
function useRouteAnnouncements(main: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    const item = NAV_ITEMS.find((n) => (n.path === '/' ? pathname === '/' : pathname.startsWith(n.path)))
    document.title = item ? `${item.label} · Original Idea Hub` : 'Original Idea Hub'
    window.scrollTo(0, 0)
    if (first.current) {
      first.current = false
      return
    }
    main.current?.focus({ preventScroll: true })
  }, [pathname, main])
}

/**
 * The application shell, rendered once as the layout route. Pages render into <Outlet/>;
 * no page renders its own sidebar or top bar.
 */
export function AppShell() {
  const main = useRef<HTMLElement>(null)
  useRouteAnnouncements(main)
  useCopilotShortcut()

  return (
    <div className="flex min-h-dvh bg-bg">
      <a
        href="#main-content"
        className="sr-only z-[var(--z-toast)] rounded-md bg-primary-600 px-3 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main-content" ref={main} tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense
            fallback={
              <div className="flex h-64 items-center justify-center text-primary-600">
                <Spinner size={24} label="Loading page" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
      <NavDrawer />
      <GlobalSearch />
      <CopilotPanel />
      <Toaster />
    </div>
  )
}
