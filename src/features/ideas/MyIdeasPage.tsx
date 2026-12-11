import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AiSparkle } from '../../components/ai/AiMark'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { SearchInput } from '../../components/ui/Input'
import { Tabs } from '../../components/ui/Tabs'
import { formatDate, formatRelative } from '../../domain/dates'
import { ideaChecks, readinessScore, type IdeaRecord, type IdeaStatus } from '../../domain/idea'
import { hubStatus } from '../../domain/ideahub'
import { THEME_NAME } from '../../mock/catalog'
import { topSimilarity } from '../../services/ai/similarity'
import { useCampaigns } from '../../store/campaignStore'
import { useAllIdeas } from '../../store/ideaStore'
import { useCan, useSession } from '../../store/sessionStore'
import { IdeaStatusBadge } from './ideaUi'

type Tab = 'drafts' | 'submitted' | 'evaluation' | 'decided'
const TAB_STATUSES: Record<Tab, IdeaStatus[]> = {
  drafts: ['Draft'],
  submitted: ['Submitted', 'Shortlisted'],
  evaluation: ['InEvaluation', 'ForDecision', 'MoreInfoRequested'],
  decided: ['Accepted', 'InImplementation', 'Implemented', 'Rejected', 'Parked', 'NotShortlisted', 'Withdrawn'],
}

function nextStep(i: IdeaRecord): string {
  switch (i.status) {
    case 'Draft':
      return 'Finish and submit'
    case 'Submitted':
      return 'Voting and shortlisting by the moderator'
    case 'Shortlisted':
      return 'Waiting for evaluation to start'
    case 'InEvaluation':
      return `Evaluators scoring (${i.evaluationsDone ?? 0} of ${Math.max(i.evaluators?.length ?? 0, 3)} done)`
    case 'ForDecision':
      return 'Waiting for a business decision'
    case 'MoreInfoRequested':
      return 'Respond to the Decision Maker'
    case 'Accepted':
      return 'Demand record being set up'
    case 'InImplementation':
      return 'Being implemented'
    case 'Implemented':
      return i.realizedCr ? `Delivering ₹${i.realizedCr.toFixed(2)} Cr validated value` : 'Implemented'
    default:
      return '—'
  }
}

export function MyIdeasPage() {
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const user = useSession((s) => s.user)
  const canSubmit = useCan('idea.submit')
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const mine = useMemo(() => all.filter((i) => i.author === user.name || i.contributors.some((c) => c.name === user.name)), [all, user.name])
  const by = (t: Tab) => mine.filter((i) => TAB_STATUSES[t].includes(i.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const action = mine.filter((i) => i.status === 'MoreInfoRequested')
  const [tab, setTab] = useState<Tab>(by('drafts').length ? 'drafts' : action.length ? 'evaluation' : 'submitted')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = by(tab).filter((i) => words.every((w) => `${i.title} ${i.id}`.toLowerCase().includes(w)))
  const hubTitle = (id: string) => hubs.find((h) => h.id === id)?.title ?? '—'

  return (
    <Page
      header={{
        title: 'My Ideas',
        description: 'Ideas you authored or contribute to.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'My Ideas' }],
        actions: canSubmit ? (
          <Button variant="ai" onClick={() => navigate('/ideas/new')}>
            Create idea with AI
          </Button>
        ) : undefined,
      }}
    >
      {action.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-warning-100 bg-warning-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-warning-700">
            <span className="font-semibold">Action needed:</span> a Decision Maker asked for more information on “{action[0].title}”.
          </p>
          <Button size="sm" variant="secondary" onClick={() => navigate(`/ideas/${action[0].id}/build`)}>
            Respond
          </Button>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <Tabs
          ariaLabel="Idea status"
          value={tab}
          onChange={(t) => setTab(t as Tab)}
          items={[
            { id: 'drafts', label: 'Drafts', count: by('drafts').length },
            { id: 'submitted', label: 'Submitted', count: by('submitted').length },
            { id: 'evaluation', label: 'In evaluation', count: by('evaluation').length },
            { id: 'decided', label: 'Decided', count: by('decided').length },
          ]}
        />
        <SearchInput aria-label="Search my ideas" placeholder="Search my ideas" value={q} onChange={(e) => setQ(e.target.value)} className="md:w-64" />
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon="lightbulb"
            title={q ? 'No ideas match your search' : tab === 'drafts' ? 'No drafts' : 'Nothing here yet'}
            description="The AI Idea Builder turns a one-line problem into a complete, structured idea in a few minutes."
            action={
              canSubmit ? (
                <Button variant="ai" onClick={() => navigate('/ideas/new')}>
                  Create idea with AI
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {list.map((i) => {
            const hub = hubs.find((h) => h.id === i.hubId)
            const score = i.status === 'Draft' ? readinessScore(ideaChecks(i, { hubOpen: Boolean(hub && hubStatus(hub) === 'Live'), topSimilarity: topSimilarity(i, all) })) : null
            const aiAssisted = Object.values(i.origin).some(Boolean)
            const to = i.status === 'Draft' || i.status === 'MoreInfoRequested' ? `/ideas/${i.id}/build` : `/ideas/${i.id}`
            return (
              <li key={i.id} className="ih-card ih-idea-card flex flex-col gap-3 p-4 sm:p-5 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={to} className="text-base font-semibold text-fg hover:text-primary-700 hover:underline">
                      {i.title || 'Untitled idea'}
                    </Link>
                    <IdeaStatusBadge status={i.status} />
                    {aiAssisted && (
                      <Badge tone="ai" size="sm">
                        <AiSparkle size={10} /> AI-assisted
                      </Badge>
                    )}
                    {i.author !== user.name && <Badge size="sm">Contributor</Badge>}
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
                    <span>{i.id}</span>
                    <span>{hubTitle(i.hubId)}</span>
                    {i.theme && <span>{THEME_NAME[i.theme]}</span>}
                    <span>{i.status === 'Draft' ? `Saved ${formatRelative(i.updatedAt)}` : `Submitted ${formatDate(i.submittedAt ?? i.updatedAt)}`}</span>
                  </p>
                </div>
                <div className="text-sm md:w-64">
                  <p className="text-xs text-fg-muted">{score !== null ? 'Readiness' : 'Next'}</p>
                  <p className="font-medium text-fg-secondary">{score !== null ? `${score}%` : nextStep(i)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {i.netScore !== undefined && (
                    <span className="inline-flex items-center rounded-md bg-gray-50 px-2 text-sm font-semibold tabular" title="Net evaluation score">
                      {i.netScore.toFixed(1)}
                    </span>
                  )}
                  <Button size="sm" variant={i.status === 'Draft' || i.status === 'MoreInfoRequested' ? 'primary' : 'secondary'} onClick={() => navigate(to)}>
                    {i.status === 'Draft' ? 'Continue' : i.status === 'MoreInfoRequested' ? 'Respond' : 'View'}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Page>
  )
}
