import { Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/Feedback'
import { Page } from '../../components/layout/Page'
import { emptyIdea } from '../../domain/idea'
import { openingMessage } from '../../services/ai/ideaAssistant'
import { useCampaigns } from '../../store/campaignStore'
import { useIdea } from '../../store/ideaStore'
import { useCan, useSession } from '../../store/sessionStore'
import { IdeaBuilderPage } from './builder/IdeaBuilderPage'
import { IdeaWorkspace } from './workspace/IdeaWorkspace'
import { MyIdeasPage } from './MyIdeasPage'

/**
 * One element for /ideas/new and /ideas/:id/build, so saving a new draft (which changes the URL)
 * keeps the same builder instance and conversation.
 */
function BuilderRoute() {
  const { id } = useParams()
  const location = useLocation()
  const [params] = useSearchParams()
  const user = useSession((s) => s.user)
  const canSubmit = useCan('idea.submit')
  const idea = useIdea(id)
  const hub = useCampaigns((s) => s.hubs.find((h) => h.id === params.get('hub')))
  const key = (location.state as { builderKey?: string } | null)?.builderKey ?? id ?? 'new'

  if (!canSubmit) {
    return (
      <Page>
        <div className="ih-card">
          <EmptyState icon="lock" title="Your role can't submit ideas" description="Switch to Ideator, Moderator or another role that submits ideas." />
        </div>
      </Page>
    )
  }
  if (!id) {
    const fresh = { ...emptyIdea(user.name, hub?.id ?? ''), theme: hub?.theme ?? '', conversation: [openingMessage(hub)] }
    return <IdeaBuilderPage key={key} initial={fresh} />
  }
  if (!idea || idea.author !== user.name || !['Draft', 'MoreInfoRequested'].includes(idea.status)) {
    return (
      <Page>
        <div className="ih-card">
          <EmptyState icon="lightbulb" title="This idea can't be edited" description="Only the author can edit an idea, and only while it is a draft or when more information is requested." action={<Button onClick={() => history.back()}>Go back</Button>} />
        </div>
      </Page>
    )
  }
  const withOpening = idea.conversation.length ? idea : { ...idea, conversation: [openingMessage(hub)] }
  return <IdeaBuilderPage key={key} initial={withOpening} />
}

export function IdeasRoutes() {
  return (
    <Routes>
      <Route index element={<MyIdeasPage />} />
      <Route path="new" element={<BuilderRoute />} />
      <Route path=":id/build" element={<BuilderRoute />} />
      <Route path=":id" element={<IdeaWorkspace />} />
    </Routes>
  )
}
