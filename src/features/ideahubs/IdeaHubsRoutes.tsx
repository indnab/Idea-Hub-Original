import { IdeaHubIdeasPage } from './IdeaHubIdeasPage'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/Feedback'
import { Page } from '../../components/layout/Page'
import { canManageHub } from '../../domain/access'
import { emptyHub, hubStatus } from '../../domain/ideahub'
import { useCampaigns } from '../../store/campaignStore'
import { useSession } from '../../store/sessionStore'
import { MyIdeaHubsPage } from './MyIdeaHubsPage'
import { CampaignWizard } from './wizard/CampaignWizard'

/**
 * One element for both /ideahubs/new and /ideahubs/:id/edit. Saving a new draft moves the URL to
 * /:id/edit with state { wizardKey: 'new' }; because the element type and key stay the same, the
 * wizard keeps its step, AI notes and discard history instead of remounting.
 */
function WizardRoute() {
  const { id } = useParams()
  const location = useLocation()
  const hub = useCampaigns((s) => (id ? s.hubs.find((h) => h.id === id) : undefined))
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const key = (location.state as { wizardKey?: string } | null)?.wizardKey ?? id ?? 'new'

  if (!id) return <CampaignWizard key={key} initial={emptyHub(user.name)} />

  if (!hub || !canManageHub(hub, role, user.name)) {
    return (
      <Page>
        <div className="ih-card">
          <EmptyState icon="lock" title="You can't edit this IdeaHub" description="Only its moderator or an administrator can edit it, and drafts are only visible to their moderator." action={<Button onClick={() => history.back()}>Go back</Button>} />
        </div>
      </Page>
    )
  }
  if (hubStatus(hub) === 'Closed') return <Navigate to={`/discover/${hub.id}`} replace />
  return <CampaignWizard key={key} initial={hub} />
}

function RedirectToDiscover() {
  const { id = '' } = useParams()
  return <Navigate to={`/discover/${id}`} replace />
}

/** /ideahubs/* — moderator area. Public IdeaHub pages live under /discover/:id. */
export function IdeaHubsRoutes() {
  return (
    <Routes>
      <Route index element={<MyIdeaHubsPage />} />
      <Route path="new" element={<WizardRoute />} />
      <Route path=":id/edit" element={<WizardRoute />} />
      <Route path=":id/ideas" element={<IdeaHubIdeasPage />} />
      <Route path=":id" element={<RedirectToDiscover />} />
    </Routes>
  )
}
