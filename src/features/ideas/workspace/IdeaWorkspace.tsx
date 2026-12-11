import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AiSparkle } from '../../../components/ai/AiMark'
import { Page } from '../../../components/layout/Page'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/Feedback'
import { Tabs } from '../../../components/ui/Tabs'
import { toast } from '../../../components/ui/toastStore'
import { canManageHub } from '../../../domain/access'
import { formatDate } from '../../../domain/dates'
import { versionsOf } from '../../../domain/idea'
import { useIdeaStore } from '../../../store/ideaStore'
import { useReviewStore } from '../../../store/reviewStore'
import { useEvaluationStore } from '../../../store/evaluationStore'
import { canOpen } from '../../../app/navigation'
import { EVALUATED_STATUSES } from '../../../domain/decision'
import { DecisionNotice } from '../../demand/DecisionNotice'
import { ReviewBoard } from '../../review/ReviewBoard'
import { IdeaStatusBadge } from '../ideaUi'
import { AttachmentsTab } from './AttachmentsTab'
import { CollaborationTab } from './CollaborationTab'
import { EnrichTab } from './EnrichTab'
import { HistoryTab } from './HistoryTab'
import { JourneyTab } from './JourneyTab'
import { OverviewTab } from './OverviewTab'
import { useIdeaWorkspace } from './useIdeaWorkspace'

type TabId = 'overview' | 'journey' | 'enrichment' | 'collaboration' | 'attachments' | 'history' | 'review'
const TABS: TabId[] = ['overview', 'journey', 'enrichment', 'collaboration', 'attachments', 'history', 'review']

/**
 * Idea Workspace (S-08). One component for /ideas/:id and /studio/:id; every tab reads and writes
 * the same idea record through useIdeaWorkspace.
 */
export function IdeaWorkspace() {
  const { id } = useParams()
  const w = useIdeaWorkspace(id)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const setStatus = useIdeaStore((s) => s.setStatus)
  const withdraw = useIdeaStore((s) => s.withdraw)
  const assign = useEvaluationStore((s) => s.assign)
  const closeEvaluation = useEvaluationStore((s) => s.closeEvaluation)
  const submittedEvals = useEvaluationStore((s) => s.evaluations.filter((e) => e.ideaId === id && e.status === 'Completed').length)
  const reviews = useReviewStore((s) => s.runs).filter((r) => r.ideaId === id).length
  const inStudio = pathname.startsWith('/studio')
  const raw = params.get('tab') as TabId | null
  const tab: TabId = raw && TABS.includes(raw) ? raw : 'overview'
  const goTab = (t: string) => setParams((p) => {
    const n = new URLSearchParams(p)
    if (t === 'overview') n.delete('tab')
    else n.set('tab', t)
    return n
  }, { replace: true })

  if (!w.idea || !w.visible) {
    return (
      <Page>
        <div className="ih-card">
          <EmptyState icon="lightbulb" title="Idea not found" description="It may be a draft, or in an IdeaHub you can't access." action={<Button onClick={() => navigate(inStudio ? '/studio' : '/ideas')}>Back</Button>} />
        </div>
      </Page>
    )
  }

  const idea = w.idea
  const manage = w.hub ? canManageHub(w.hub, w.role, w.user.name) : false
  const aiAssisted = Object.values(idea.origin).some(Boolean) || versionsOf(idea).some((v) => v.aiAssisted)
  const threads = (idea.comments ?? []).filter((c) => !c.parentId && !c.resolved).length
  const actions = (idea.actionItems ?? []).filter((a) => !a.done).length

  return (
    <Page
      header={{
        title: idea.title || 'Untitled idea',
        breadcrumbs: inStudio
          ? [{ label: 'Original Idea Hub', to: '/' }, { label: 'Collaboration Studio', to: '/studio' }, { label: idea.id }]
          : [{ label: 'Original Idea Hub', to: '/' }, { label: w.isAuthor || w.isContributor ? 'My Ideas' : 'Ideas', to: '/ideas' }, { label: idea.id }],
        meta: (
          <>
            <IdeaStatusBadge status={idea.status} />
            {aiAssisted && (
              <Badge tone="ai">
                <AiSparkle size={11} /> AI-assisted
              </Badge>
            )}
            {w.isContributor && !w.isAuthor && <Badge>Contributor{w.canEdit ? ' · can edit' : ''}</Badge>}
          </>
        ),
        description: (
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span>{idea.id}</span>
            <span>By {idea.author}</span>
            {w.hub && (
              <button type="button" className="text-link hover:underline" onClick={() => navigate(`/discover/${w.hub!.id}`)}>
                {w.hub.title}
              </button>
            )}
            {idea.submittedAt && <span>Submitted {formatDate(idea.submittedAt)}</span>}
            <span>v{versionsOf(idea).at(-1)!.no}</span>
          </span>
        ),
        actions: (
          <>
            {canOpen(w.role, 'demand') && EVALUATED_STATUSES.includes(idea.status) && (
              <Button variant={idea.status === 'ForDecision' ? 'primary' : 'secondary'} icon="briefcase" onClick={() => navigate(`/demand/${idea.id}`)}>
                Decision pack
              </Button>
            )}
            {w.isAuthor && (idea.status === 'Draft' || idea.status === 'Submitted') && (
              <Button
                variant="ghost"
                onClick={() => {
                  withdraw(idea.id, w.user.name)
                  toast(`${idea.id} withdrawn.`)
                }}
              >
                Withdraw
              </Button>
            )}
            {w.isAuthor && (idea.status === 'Draft' || idea.status === 'MoreInfoRequested') && (
              <Button variant="primary" icon="pencil" onClick={() => navigate(`/ideas/${idea.id}/build`)}>
                {idea.status === 'Draft' ? 'Continue in builder' : 'Respond'}
              </Button>
            )}
            {manage && idea.status === 'Submitted' && (
              <Button
                variant="primary"
                icon="checkCircle"
                onClick={() => {
                  setStatus(idea.id, 'Shortlisted', w.user.name)
                  toast(`${idea.id} shortlisted.`, 'success')
                }}
              >
                Shortlist
              </Button>
            )}
            {manage && idea.status === 'Shortlisted' && (
              <Button
                variant="primary"
                icon="clipboardCheck"
                onClick={() => {
                  setStatus(idea.id, 'InEvaluation', w.user.name)
                  const n = w.hub ? assign({ ...idea, status: 'InEvaluation' }, w.hub) : 0
                  toast(`${idea.id} sent to ${n} evaluators. They see it under Assigned in the Evaluation Studio.`, 'success')
                }}
              >
                Start evaluation
              </Button>
            )}
            {manage && idea.status === 'InEvaluation' && (
              <Button
                variant="primary"
                icon="briefcase"
                disabled={!submittedEvals}
                title={submittedEvals ? undefined : 'At least one evaluation must be submitted'}
                onClick={() => {
                  const r = closeEvaluation(idea.id, w.user.name)
                  toast(r.ok ? `Evaluation closed. Net score ${r.net?.toFixed(1)}; sent to the Decision Maker.` : (r.reason ?? ''), r.ok ? 'success' : 'danger')
                }}
              >
                Close evaluation{submittedEvals ? ` (${submittedEvals} submitted)` : ''}
              </Button>
            )}
          </>
        ),
      }}
    >
      <DecisionNotice idea={idea} />
      <Tabs
        ariaLabel="Idea workspace"
        idBase="idea-ws"
        className="mb-[var(--layout-gap)]"
        value={tab}
        onChange={goTab}
        items={[
          { id: 'overview', label: 'Overview', icon: 'fileText' },
          { id: 'journey', label: 'Journey', icon: 'trendingUp' },
          { id: 'enrichment', label: 'AI Enrichment', icon: 'sparkles' },
          { id: 'collaboration', label: 'Collaboration', icon: 'users', count: threads + actions || undefined },
          { id: 'attachments', label: 'Attachments', icon: 'paperclip', count: idea.attachments?.length || undefined },
          { id: 'history', label: 'Version History', icon: 'history', count: versionsOf(idea).length },
          { id: 'review', label: 'AI Review Board', icon: 'bot', count: reviews || undefined },
        ]}
      />
      <div role="tabpanel" id={`idea-ws-panel-${tab}`} aria-labelledby={`idea-ws-tab-${tab}`}>
        {tab === 'overview' && <OverviewTab w={w} goTab={goTab} />}
        {tab === 'journey' && <JourneyTab w={w} />}
        {tab === 'enrichment' && <EnrichTab w={w} />}
        {tab === 'collaboration' && <CollaborationTab w={w} />}
        {tab === 'attachments' && <AttachmentsTab w={w} />}
        {tab === 'history' && <HistoryTab w={w} />}
        {tab === 'review' && <ReviewBoard idea={idea} hub={w.hub} all={w.all} role={w.role} actor={w.user.name} />}
      </div>
    </Page>
  )
}
