import { lazy, type ComponentType } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { NAV_ITEMS, type NavId } from './app/navigation'
import { AppShell } from './shell/AppShell'
import { RouteGuard } from './shell/RouteGuard'

// Pages use named exports, as in the QA Activity Tracker; this adapts them for React.lazy.
const page = <T extends Record<string, ComponentType>>(load: () => Promise<T>, name: keyof T) =>
  lazy(() => load().then((m) => ({ default: m[name] as ComponentType })))

const WorkspacePage = page(() => import('./features/workspace/WorkspacePage'), 'WorkspacePage')
const CopilotPage = page(() => import('./pages/CopilotPage'), 'CopilotPage')
const ProfilePage = page(() => import('./pages/AccountPages'), 'ProfilePage')
const NotificationsPage = page(() => import('./pages/AccountPages'), 'NotificationsPage')
const NotFoundPage = page(() => import('./pages/AccountPages'), 'NotFoundPage')
const DiscoverRoutes = page(() => import('./features/discover/DiscoverRoutes'), 'DiscoverRoutes')
const IdeasRoutes = page(() => import('./features/ideas/IdeasRoutes'), 'IdeasRoutes')
const VotingRoutes = page(() => import('./features/voting/VotingRoutes'), 'VotingRoutes')
const EvaluationsRoutes = page(() => import('./features/evaluations/EvaluationsRoutes'), 'EvaluationsRoutes')
const StudioRoutes = page(() => import('./features/studio/StudioRoutes'), 'StudioRoutes')
const IdeaHubsRoutes = page(() => import('./features/ideahubs/IdeaHubsRoutes'), 'IdeaHubsRoutes')
const DemandRoutes = page(() => import('./features/demand/DemandRoutes'), 'DemandRoutes')
const KnowledgeRoutes = page(() => import('./features/knowledge/KnowledgeRoutes'), 'KnowledgeRoutes')
const AdminRoutes = page(() => import('./features/admin/AdminRoutes'), 'AdminRoutes')
const PortfolioPage = page(() => import('./features/portfolio/PortfolioPage'), 'PortfolioPage')

/** Every navigation item has a working page. */
const PAGES: Record<NavId, ComponentType> = {
  overview: WorkspacePage,
  discover: DiscoverRoutes,
  ideahubs: IdeaHubsRoutes,
  ideas: IdeasRoutes,
  studio: StudioRoutes,
  evaluations: EvaluationsRoutes,
  voting: VotingRoutes,
  demand: DemandRoutes,
  portfolio: PortfolioPage,
  knowledge: KnowledgeRoutes,
  admin: AdminRoutes,
  copilot: CopilotPage,
}

export default function App() {
  return (
    // Hash routing works under any static-hosting base path (GitHub Pages), like the QA Tracker.
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          {NAV_ITEMS.map((item) => {
            const Module = PAGES[item.id]
            const element = <RouteGuard id={item.id}><Module /></RouteGuard>
            return item.path === '/' ? <Route key={item.id} index element={element} /> : <Route key={item.id} path={`${item.path.slice(1)}/*`} element={element} />
          })}
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
