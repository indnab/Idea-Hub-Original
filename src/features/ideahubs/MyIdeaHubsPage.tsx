import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NAV_BY_ID } from '../../app/navigation'
import { useModuleActions } from '../../app/useModuleActions'
import { AiSparkle } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button, IconButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { Modal } from '../../components/ui/Modal'
import { Tabs } from '../../components/ui/Tabs'
import { toast } from '../../components/ui/toastStore'
import { formatDate } from '../../domain/dates'
import { formatCount } from '../../domain/format'
import { hubPhase, hubStatus } from '../../domain/ideahub'
import { assessReadiness, pendingAiSections } from '../../domain/readiness'
import type { IdeaHub } from '../../domain/types'
import { THEME_NAME } from '../../mock/catalog'
import { ActionButtons } from '../../components/layout/ActionButtons'
import { useCampaigns } from '../../store/campaignStore'
import { useSession } from '../../store/sessionStore'
import { ClosingText, HubStatusBadge } from './hubUi'

type Tab = 'drafts' | 'active' | 'closed'

export function MyIdeaHubsPage() {
  const item = NAV_BY_ID.ideahubs
  const actions = useModuleActions(item.actions)
  const hubs = useCampaigns((s) => s.hubs)
  const deleteDraft = useCampaigns((s) => s.deleteDraft)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState<IdeaHub | null>(null)

  // Moderators see their own IdeaHubs; administrators see everyone's.
  const mine = useMemo(() => hubs.filter((h) => role === 'Administrator' || h.moderator === user.name), [hubs, role, user.name])
  const groups: Record<Tab, IdeaHub[]> = {
    drafts: mine.filter((h) => hubStatus(h) === 'Draft').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    active: mine.filter((h) => ['Live', 'Scheduled'].includes(hubStatus(h))).sort((a, b) => a.schedule.submissionEnd.localeCompare(b.schedule.submissionEnd)),
    closed: mine.filter((h) => hubStatus(h) === 'Closed').sort((a, b) => b.schedule.submissionEnd.localeCompare(a.schedule.submissionEnd)),
  }
  const [tab, setTab] = useState<Tab>(groups.drafts.length ? 'drafts' : 'active')
  const list = groups[tab]

  return (
    <Page
      header={{
        title: item.label,
        description: role === 'Administrator' ? 'All IdeaHubs across the organisation.' : 'IdeaHubs you moderate.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: <ActionButtons actions={actions} />,
      }}
    >
      <Tabs
        ariaLabel="IdeaHub status"
        className="mb-4"
        value={tab}
        onChange={(t) => setTab(t as Tab)}
        items={[
          { id: 'drafts', label: 'Drafts', count: groups.drafts.length },
          { id: 'active', label: 'Live and scheduled', count: groups.active.length },
          { id: 'closed', label: 'Closed', count: groups.closed.length },
        ]}
      />

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon="layers"
            title={tab === 'drafts' ? 'No drafts' : tab === 'active' ? 'No live or scheduled IdeaHubs' : 'No closed IdeaHubs'}
            description="Start a new IdeaHub. The AI Campaign Designer can draft it from a one-line brief."
            action={
              <>
                <Button variant="ai-soft" onClick={() => navigate('/ideahubs/new?ai=1')}>
                  Draft with AI
                </Button>
                <Button variant="primary" icon="plus" onClick={() => navigate('/ideahubs/new')}>
                  New IdeaHub
                </Button>
              </>
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {list.map((h) => {
            const status = hubStatus(h)
            const r = status === 'Draft' ? assessReadiness(h, hubs) : null
            const pending = pendingAiSections(h).length
            return (
              <li key={h.id} className="ih-card flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={status === 'Draft' ? `/ideahubs/${h.id}/edit` : `/discover/${h.id}`} className="text-base font-semibold text-fg hover:text-primary-700 hover:underline">
                      {h.title || 'Untitled IdeaHub'}
                    </Link>
                    <HubStatusBadge hub={h} />
                    {pending > 0 && (
                      <Badge tone="ai">
                        <AiSparkle size={11} /> {pending} to approve
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
                    <span>{h.id}</span>
                    {h.theme && <span>{THEME_NAME[h.theme]}</span>}
                    {role === 'Administrator' && <span>Moderator: {h.moderator}</span>}
                    {status === 'Draft' ? <span>Last saved {formatDate(h.updatedAt)}</span> : <span>{hubPhase(h)}</span>}
                  </p>
                </div>
                {r ? (
                  <div className="w-full md:w-44">
                    <p className="text-xs text-fg-muted">Readiness</p>
                    <p className="text-sm font-semibold tabular">
                      {r.score}% <span className="font-normal text-fg-muted">· {r.blocking.length} blocking</span>
                    </p>
                  </div>
                ) : (
                  <dl className="grid grid-cols-3 gap-4 text-sm md:w-[340px]">
                    <div>
                      <dt className="text-xs text-fg-muted">Participants</dt>
                      <dd className="font-semibold tabular">{formatCount(h.participants)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-fg-muted">Ideas</dt>
                      <dd className="font-semibold tabular">{formatCount(h.ideaCount)}</dd>
                    </div>
                    <div className="text-xs">
                      <dt className="text-fg-muted">Schedule</dt>
                      <dd className="text-fg-secondary">
                        <ClosingText hub={h} />
                      </dd>
                    </div>
                  </dl>
                )}
                <div className="flex shrink-0 items-center gap-1">
                  {status !== 'Closed' && (
                    <Button size="sm" variant={status === 'Draft' ? 'primary' : 'secondary'} icon="pencil" onClick={() => navigate(`/ideahubs/${h.id}/edit`)}>
                      {status === 'Draft' ? 'Continue' : 'Edit'}
                    </Button>
                  )}
                  {status !== 'Draft' && (
                    <Button size="sm" variant="secondary" icon="lightbulb" onClick={() => navigate(`/ideahubs/${h.id}/ideas`)}>
                      Ideas
                    </Button>
                  )}
                  {status !== 'Draft' && (
                    <Button size="sm" variant="ghost" icon="eye" onClick={() => navigate(`/discover/${h.id}`)}>
                      View
                    </Button>
                  )}
                  {status === 'Draft' && <IconButton icon="trash" label={`Delete draft ${h.title || h.id}`} onClick={() => setConfirmDelete(h)} />}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-6 flex items-center gap-1.5 text-xs text-fg-muted">
        <Icon name="info" size={14} /> Drafts are only visible to you. Launched IdeaHubs appear in Discover Opportunities.
      </p>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Delete this draft?"
        description={`“${confirmDelete?.title || confirmDelete?.id}” will be removed. This can't be undone.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              icon="trash"
              onClick={() => {
                if (confirmDelete) {
                  deleteDraft(confirmDelete.id)
                  toast('Draft deleted.')
                }
                setConfirmDelete(null)
              }}
            >
              Delete draft
            </Button>
          </>
        }
      />
    </Page>
  )
}
