import { useMemo, useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { NAV_BY_ID } from '../../app/navigation'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { Segmented } from '../../components/ui/Choice'
import { formatRelative } from '../../domain/dates'
import { canEditIdea, versionsOf, type IdeaRecord } from '../../domain/idea'
import { useCampaigns } from '../../store/campaignStore'
import { useAllIdeas } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { IdeaWorkspace } from '../ideas/workspace/IdeaWorkspace'

function lastActivity(i: IdeaRecord): string {
  return [...(i.activity ?? [])].map((a) => a.at).sort().at(-1) ?? i.updatedAt
}

/** Collaboration Studio home: every idea the user authors or contributes to. */
function StudioPage() {
  const item = NAV_BY_ID.studio
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [view, setView] = useState<'attention' | 'all'>('attention')

  const mine = useMemo(
    () => all.filter((i) => i.status !== 'Withdrawn' && (i.author === user.name || i.contributors.some((c) => c.name === user.name))).sort((a, b) => lastActivity(b).localeCompare(lastActivity(a))),
    [all, user.name],
  )
  const needsMe = (i: IdeaRecord) =>
    (i.actionItems ?? []).some((a) => !a.done && a.owner === user.name) || (i.comments ?? []).some((c) => !c.resolved && c.author !== user.name && c.text.includes(`@${user.name}`)) || (i.author === user.name && i.status === 'MoreInfoRequested')
  const list = view === 'attention' ? mine.filter(needsMe) : mine

  return (
    <Page
      header={{
        title: item.label,
        description: 'Enrich ideas with AI, brainstorm and challenge them, and work on them with your contributors.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: (
          <>
            <Button variant="ai" onClick={() => navigate('/ideas/new')}>
              Create idea with AI
            </Button>
          </>
        ),
      }}
    >
      <div className="mb-4">
        <Segmented ariaLabel="Show" value={view} onChange={setView} options={[{ value: 'attention', label: `Needs my attention (${mine.filter(needsMe).length})` }, { value: 'all', label: `All my ideas (${mine.length})` }]} />
      </div>
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="users" title={view === 'attention' ? 'Nothing needs your attention' : 'No ideas yet'} description="Ideas you author or are invited to appear here." action={view === 'attention' ? <Button onClick={() => setView('all')}>Show all my ideas</Button> : undefined} />
        </Card>
      ) : (
        <ul className="grid gap-[var(--layout-gap)] lg:grid-cols-2">
          {list.map((i) => {
            const myActions = (i.actionItems ?? []).filter((a) => !a.done && a.owner === user.name)
            const open = (i.comments ?? []).filter((c) => !c.parentId && !c.resolved).length
            return (
              <li key={i.id}>
                <button type="button" onClick={() => navigate(`/studio/${i.id}${myActions.length || open ? '?tab=collaboration' : ''}`)} className="ih-card ih-idea-card flex h-full w-full flex-col p-4 text-left transition-shadow hover:shadow-md sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <IdeaStatusBadge status={i.status} />
                    {i.author === user.name ? <Badge size="sm">Author</Badge> : <Badge size="sm" tone="primary">Contributor</Badge>}
                    {canEditIdea(i, user.name) && <Badge size="sm" tone="success">Editable</Badge>}
                  </div>
                  <p className="mt-2 text-base font-semibold text-fg">{i.title || 'Untitled idea'}</p>
                  <p className="text-xs text-fg-muted">
                    {i.id} · {hubs.find((h) => h.id === i.hubId)?.title ?? '—'} · active {formatRelative(lastActivity(i))}
                  </p>
                  {myActions[0] && (
                    <p className="mt-2 flex items-center gap-1.5 rounded-md bg-warning-50 px-2 py-1 text-xs text-warning-700">
                      <Icon name="clipboardCheck" size={12} /> Your action: {myActions[0].title}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-4 pt-3 text-xs text-fg-muted">
                    <span className="inline-flex items-center gap-1"><Icon name="message" size={12} /> {open} open</span>
                    <span className="inline-flex items-center gap-1"><Icon name="users" size={12} /> {i.contributors.length + 1} people</span>
                    <span className="inline-flex items-center gap-1"><Icon name="paperclip" size={12} /> {i.attachments?.length ?? 0}</span>
                    <span className="inline-flex items-center gap-1"><Icon name="history" size={12} /> v{versionsOf(i).at(-1)!.no}</span>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Page>
  )
}

function StudioIndex() {
  const [params] = useSearchParams()
  const ref = params.get('ref')
  return ref ? <Navigate to={`/studio/${ref}?tab=collaboration`} replace /> : <StudioPage />
}

/** /studio/* */
export function StudioRoutes() {
  return (
    <Routes>
      <Route index element={<StudioIndex />} />
      <Route path=":id" element={<IdeaWorkspace />} />
    </Routes>
  )
}
