import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/Feedback'
import { Field, Textarea } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { toast } from '../../components/ui/toastStore'
import { canManageHub, canSeeHub } from '../../domain/access'
import { formatCount } from '../../domain/format'
import { hubStatus } from '../../domain/ideahub'
import { FUNCTION_NAME, THEME_NAME } from '../../mock/catalog'
import { useCampaigns } from '../../store/campaignStore'
import { useSession } from '../../store/sessionStore'
import { ClosingText, HubStatusBadge } from '../ideahubs/hubUi'
import { IdeaHubDetail } from '../ideahubs/IdeaHubDetail'

export function IdeaHubDetailPage() {
  const { id = '' } = useParams()
  const hub = useCampaigns((s) => s.hubs.find((h) => h.id === id))
  const joined = useCampaigns((s) => s.joined)
  const toggleJoin = useCampaigns((s) => s.toggleJoin)
  const closeEarly = useCampaigns((s) => s.closeEarly)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [closing, setClosing] = useState(false)
  const [reason, setReason] = useState('')

  // Invite-only and draft IdeaHubs are not confirmed to people who can't see them (ERR-16).
  if (!hub || !canSeeHub(hub, role, user.name, joined)) {
    return (
      <Page>
        <div className="ih-card">
          <EmptyState
            icon="compass"
            title="IdeaHub not found"
            description="It may have been removed, or you may not have access."
            action={
              <Button variant="primary" onClick={() => navigate('/discover')}>
                Back to Discover
              </Button>
            }
          />
        </div>
      </Page>
    )
  }

  const status = hubStatus(hub)
  const isJoined = joined.includes(hub.id)
  const manage = canManageHub(hub, role, user.name)
  const open = status === 'Live'

  return (
    <Page
      header={{
        title: hub.title,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'Discover Opportunities', to: '/discover' }, { label: hub.id }],
        meta: <HubStatusBadge hub={hub} />,
        description: (
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {hub.theme && <Badge tone="primary">{THEME_NAME[hub.theme]}</Badge>}
            {hub.fn && <span>{FUNCTION_NAME[hub.fn]}</span>}
            <span className="tabular">{formatCount(hub.participants + (isJoined ? 1 : 0))} participants</span>
            <span className="tabular">{formatCount(hub.ideaCount)} ideas</span>
            <ClosingText hub={hub} />
          </span>
        ),
        actions: (
          <>
            {manage && (
              <Button variant="secondary" icon="lightbulb" onClick={() => navigate(`/ideahubs/${hub.id}/ideas`)}>
                View ideas
              </Button>
            )}
            {manage && status !== 'Closed' && (
              <>
                <Button variant="ghost" icon="x" onClick={() => setClosing(true)}>
                  Close early
                </Button>
                <Button variant="secondary" icon="pencil" onClick={() => navigate(`/ideahubs/${hub.id}/edit`)}>
                  Edit
                </Button>
              </>
            )}
            {status !== 'Closed' && hub.moderator !== user.name && (
              <Button
                variant={isJoined ? 'secondary' : 'primary'}
                icon={isJoined ? 'check' : 'plus'}
                onClick={() => {
                  toggleJoin(hub.id)
                  toast(isJoined ? `You left ${hub.title}.` : `You joined ${hub.title}.`, isJoined ? 'neutral' : 'success')
                }}
              >
                {isJoined ? 'Joined' : 'Join IdeaHub'}
              </Button>
            )}
            {open && (
              <Button variant="primary" icon="lightbulb" onClick={() => navigate(`/ideas/new?hub=${hub.id}`)}>
                Submit an idea
              </Button>
            )}
          </>
        ),
      }}
    >
      {hub.closedAt && (
        <p className="mb-4 rounded-lg border border-border bg-gray-50 px-4 py-3 text-sm text-fg-secondary">
          Closed early by the moderator: {hub.closedReason}
        </p>
      )}
      <IdeaHubDetail hub={hub} />

      <Modal
        open={closing}
        onClose={() => setClosing(false)}
        title="Close this IdeaHub early?"
        description="Submissions stop now. Ideas already submitted continue to voting and evaluation. Ideators with drafts are notified."
        footer={
          <>
            <Button variant="secondary" onClick={() => setClosing(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={reason.trim().length < 10}
              onClick={() => {
                closeEarly(hub.id, reason.trim())
                setClosing(false)
                toast(`${hub.title} is closed.`)
              }}
            >
              Close IdeaHub
            </Button>
          </>
        }
      >
        <Field label="Reason" required hint="At least 10 characters. Shown on the IdeaHub page (BR-HUB-06).">
          {(p) => <Textarea id={p.id} aria-describedby={p.describedBy} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Modal>
    </Page>
  )
}
