import { useMemo, useState } from 'react'
import { Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { NAV_BY_ID } from '../../app/navigation'
import { can } from '../../app/permissions'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, StatCard } from '../../components/ui/Card'
import { Alert, EmptyState } from '../../components/ui/Feedback'
import { SearchInput, Select } from '../../components/ui/Input'
import { Tabs } from '../../components/ui/Tabs'
import { canSeeHub } from '../../domain/access'
import { formatDate } from '../../domain/dates'
import { DECISION_KINDS, DECISION_LABEL, EVALUATED_STATUSES, type DecisionKind, type Demand } from '../../domain/decision'
import { formatCr } from '../../domain/format'
import type { IdeaRecord, IdeaStatus } from '../../domain/idea'
import { cx } from '../../lib/cx'
import { useCampaigns } from '../../store/campaignStore'
import { useAllDecisions, useAllDemands, useDecisionAudit } from '../../store/decisionStore'
import { useEvaluationStore } from '../../store/evaluationStore'
import { useAllIdeas } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { useAgentAvailable } from '../../store/agentStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { scoreTone } from '../review/reviewUi'
import { DecisionPack } from './DecisionPack'
import { AiRecommendationBadge } from './DecisionParts'
import { BAND_TONE, DEMAND_STATUS_TONE, PRIORITY_TONE, RISK_TONE, paybackText, useAdvisor, valueRange } from './decisionUi'
import { DemandForm } from './DemandForm'

type Tab = 'decision' | 'info' | 'parked' | 'accepted' | 'closed' | 'demands' | 'audit'

const TAB_STATUSES: Record<Exclude<Tab, 'demands' | 'audit'>, IdeaStatus[]> = {
  decision: ['ForDecision'],
  info: ['MoreInfoRequested'],
  parked: ['Parked'],
  accepted: ['Accepted', 'InImplementation', 'Implemented'],
  closed: ['Rejected', 'Merged'],
}

const AUDIT_LABEL = { decision: 'Decision', 'merge-received': 'Merge', 'demand-created': 'Demand', 'demand-status': 'Delivery', 'benefit-recorded': 'Benefit', denied: 'Denied' } as const
const AUDIT_TONE = { decision: 'primary', 'merge-received': 'info', 'demand-created': 'success', 'demand-status': 'info', 'benefit-recorded': 'success', denied: 'danger' } as const

function DecisionWorkspace() {
  const item = NAV_BY_ID.demand
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const decisions = useAllDecisions()
  const demands = useAllDemands()
  const audit = useDecisionAudit()
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const advise = useAdvisor()
  const advisor = useAgentAvailable('decision-advisor')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'decision'
  const setTab = (t: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', t); return n }, { replace: true })
  const [q, setQ] = useState('')
  const [hubFilter, setHubFilter] = useState('')
  const [rec, setRec] = useState<DecisionKind | ''>('')
  const decider = can(role, 'decision.make')
  const demandManager = can(role, 'demand.manage')

  const hubOf = (id: string) => hubs.find((h) => h.id === id)
  const demandOf = (id: string) => demands.find((d) => d.ideaId === id)
  const lastDecision = (id: string) => decisions.filter((d) => d.ideaId === id).sort((a, b) => a.at.localeCompare(b.at)).at(-1)
  const evaluated = useMemo(() => {
    const ok = new Set(hubs.filter((h) => canSeeHub(h, role, user.name, joined)).map((h) => h.id))
    return all.filter((i) => ok.has(i.hubId) && EVALUATED_STATUSES.includes(i.status))
  }, [all, hubs, joined, role, user.name])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const matches = (i: IdeaRecord) => (!hubFilter || i.hubId === hubFilter) && words.every((w) => `${i.title} ${i.id} ${i.author}`.toLowerCase().includes(w))
  const inTab = (t: keyof typeof TAB_STATUSES) => evaluated.filter((i) => TAB_STATUSES[t].includes(i.status))
  const counts = Object.fromEntries((Object.keys(TAB_STATUSES) as (keyof typeof TAB_STATUSES)[]).map((t) => [t, inTab(t).length])) as Record<keyof typeof TAB_STATUSES, number>
  const readyForDemand = evaluated.filter((i) => i.status === 'Accepted' && !demandOf(i.id))
  const acceptedValue = inTab('accepted').reduce((s, i) => s + (i.potentialCr ?? 0), 0)
  const hubOptions = [{ value: '', label: 'All IdeaHubs' }, ...hubs.filter((h) => evaluated.some((i) => i.hubId === h.id)).map((h) => ({ value: h.id, label: h.title }))]

  const ideaRows = (t: keyof typeof TAB_STATUSES) => {
    let list = inTab(t).filter(matches)
    if (t === 'decision' && rec && advisor.ok) list = list.filter((i) => advise(i).recommendation === rec)
    return list.sort((a, b) => (t === 'decision' ? (b.netScore ?? 0) - (a.netScore ?? 0) : (b.statusSince ?? '').localeCompare(a.statusSince ?? '')))
  }

  const evaluationStatus = (i: IdeaRecord) => {
    const evs = evaluations.filter((e) => e.ideaId === i.id)
    const done = evs.length ? evs.filter((e) => e.status === 'Completed').length : (i.evaluationsDone ?? 0)
    return `${done} evaluation${done === 1 ? '' : 's'} · closed`
  }

  const ideaTable = (list: IdeaRecord[], t: keyof typeof TAB_STATUSES) =>
    list.length === 0 ? (
      <Card>
        <EmptyState icon="briefcase" title={t === 'decision' ? 'No ideas waiting for a decision' : 'Nothing here'} description={t === 'decision' ? 'Ideas appear here when a moderator closes their evaluation.' : 'Try another IdeaHub or search.'} />
      </Card>
    ) : (
      <Card flush className="overflow-hidden">
        <div className="ih-scroll overflow-x-auto">
          <table className="w-full min-w-[1080px] text-sm">
            <caption className="sr-only">Evaluated ideas</caption>
            <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left font-medium">Idea</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Net score</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">AI recommendation</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Potential impact</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Feasibility</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Risks</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">{t === 'accepted' ? 'Demand' : 'Evaluation status'}</th>
                <th scope="col" className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.slice(0, 80).map((i) => {
                const a = advise(i)
                const d = demandOf(i.id)
                const last = lastDecision(i.id)
                return (
                  <tr key={i.id} className="cursor-pointer align-top hover:bg-[var(--table-row-hover)]" onClick={() => navigate(`/demand/${i.id}`)}>
                    <td className="max-w-[300px] px-4 py-3">
                      <span className="block font-medium text-fg">{i.title}</span>
                      <span className="block text-xs text-fg-muted">
                        {i.id} · {hubOf(i.hubId)?.title}
                      </span>
                      {t !== 'decision' && last && <span className="mt-1 block text-xs text-fg-subtle">{DECISION_LABEL[last.kind]} by {last.by}, {formatDate(last.at)}</span>}
                    </td>
                    <td className={cx('px-3 py-3 text-right text-base font-semibold tabular', i.netScore !== undefined && scoreTone(i.netScore))}>{i.netScore?.toFixed(1) ?? '—'}</td>
                    <td className="px-3 py-3">{advisor.ok ? <AiRecommendationBadge kind={a.recommendation} confidence={a.confidence} /> : <span className="text-xs text-fg-subtle" title={advisor.reason}>AI off</span>}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="block tabular">{valueRange(a.financial)}</span>
                      <span className="text-xs text-fg-muted">
                        Payback {paybackText(a.financial.paybackMonths)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={BAND_TONE[a.feasibility.band]} size="sm">
                        {a.feasibility.band} · {a.feasibility.score.toFixed(1)}
                      </Badge>
                    </td>
                    <td className="max-w-[240px] px-3 py-3">
                      <Badge tone={RISK_TONE[a.riskLevel]} size="sm" dot>
                        {a.riskLevel} risk
                      </Badge>
                      {a.risks[0] && <span className="mt-1 line-clamp-2 text-xs text-fg-muted">{a.risks[0].text}</span>}
                    </td>
                    <td className="px-3 py-3">
                      {t === 'accepted' ? (
                        d ? (
                          <span className="flex flex-col items-start gap-1">
                            <span className="text-xs font-medium tabular">{d.id}</span>
                            <Badge tone={DEMAND_STATUS_TONE[d.status]} size="sm">
                              {d.status}
                            </Badge>
                          </span>
                        ) : (
                          <Badge tone="warning" size="sm" dot>
                            Ready for demand
                          </Badge>
                        )
                      ) : (
                        <span className="flex flex-col items-start gap-1">
                          <IdeaStatusBadge status={i.status} />
                          <span className="text-xs text-fg-muted">{evaluationStatus(i)}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {t === 'decision' && decider ? (
                        <Button size="sm" variant="primary" onClick={(e) => (e.stopPropagation(), navigate(`/demand/${i.id}`))}>
                          Decide
                        </Button>
                      ) : t === 'accepted' && !d && demandManager && i.status === 'Accepted' ? (
                        <Button size="sm" variant="primary" icon="plus" onClick={(e) => (e.stopPropagation(), navigate(`/demand/${i.id}/new`))}>
                          Create demand
                        </Button>
                      ) : (
                        <Icon name="chevronRight" size={16} className="text-fg-subtle" />
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {list.length > 80 && <p className="border-t border-border px-4 py-2 text-xs text-fg-muted">Showing 80 of {list.length}. Search or filter by IdeaHub to narrow the list.</p>}
      </Card>
    )

  const demandTable = (list: Demand[]) =>
    list.length === 0 ? (
      <Card>
        <EmptyState icon="briefcase" title="No demands yet" description="Accept an idea, then create its demand record." />
      </Card>
    ) : (
      <Card flush className="overflow-hidden">
        <div className="ih-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <caption className="sr-only">Demand records</caption>
            <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left font-medium">Demand</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Sponsor</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Priority</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Expected value</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Timeline</th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((d) => (
                <tr key={d.id} className="cursor-pointer hover:bg-[var(--table-row-hover)]" onClick={() => navigate(`/demand/${d.ideaId}`)}>
                  <td className="max-w-[360px] px-4 py-3">
                    <span className="block font-medium text-fg">{d.title}</span>
                    <span className="block text-xs text-fg-muted">
                      {d.id} · from {d.ideaId} · {hubOf(d.hubId)?.title}
                    </span>
                  </td>
                  <td className="px-3 py-3">{d.sponsor}</td>
                  <td className="px-3 py-3">
                    <Badge tone={PRIORITY_TONE[d.priority]} size="sm">
                      {d.priority}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 text-right tabular">{formatCr(d.expectedValueCr)} / yr</td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap text-fg-secondary">
                    {formatDate(d.phases[0].start)} – {formatDate(d.phases.at(-1)!.end)}
                    <span className="block text-fg-muted">{d.phases.length} phases</span>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={DEMAND_STATUS_TONE[d.status]} size="sm" dot>
                      {d.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    )

  const visibleIds = new Set(evaluated.map((i) => i.id))
  const demandList = demands.filter((d) => visibleIds.has(d.ideaId) && matches(all.find((i) => i.id === d.ideaId)!)).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
  const auditList = audit.filter((e) => visibleIds.has(e.ideaId) && (!words.length || words.every((w) => `${e.ideaId} ${e.detail} ${e.actor}`.toLowerCase().includes(w))))

  return (
    <Page
      header={{
        title: item.label,
        description: 'Decide on evaluated ideas, raise demand records for accepted ones and send them to the Innovation Portfolio.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: (
          <Button variant="secondary" icon="pieChart" onClick={() => navigate('/portfolio')}>
            Innovation Portfolio
          </Button>
        ),
      }}
    >
      {!decider && (
        <Alert tone="info" className="mb-[var(--layout-gap)]" title="View only">
          Only a Business Decision Maker can accept, reject, park, merge or request information. {demandManager ? 'You can still raise demand records for accepted ideas.' : ''}
        </Alert>
      )}

      <div className="mb-[var(--layout-gap)] grid grid-cols-2 gap-[var(--layout-gap)] lg:grid-cols-4">
        <StatCard label="Awaiting decision" value={counts.decision} icon="briefcase" onClick={() => setTab('decision')} hint={counts.info ? `${counts.info} waiting for information` : undefined} />
        <StatCard label="Ready for demand" value={readyForDemand.length} icon="flag" onClick={() => setTab('accepted')} hint="Accepted, no demand yet" />
        <StatCard label="Demands raised" value={demands.filter((d) => visibleIds.has(d.ideaId)).length} icon="layers" onClick={() => setTab('demands')} />
        <StatCard label="Accepted value" value={formatCr(acceptedValue)} icon="rupee" hint="a year, accepted and delivering" onClick={() => navigate('/portfolio')} />
      </div>

      <Tabs
        ariaLabel="Ideas for Demand"
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'decision', label: 'For decision', count: counts.decision },
          { id: 'info', label: 'Information requested', count: counts.info },
          { id: 'parked', label: 'Parked', count: counts.parked },
          { id: 'accepted', label: 'Accepted', count: counts.accepted },
          { id: 'closed', label: 'Rejected and merged', count: counts.closed },
          { id: 'demands', label: 'Demands', icon: 'layers' },
          { id: 'audit', label: 'Audit trail', icon: 'history' },
        ]}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SearchInput aria-label="Search ideas" placeholder={tab === 'audit' ? 'Search the audit trail' : 'Search by title, id or author'} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="IdeaHub" value={hubFilter} onChange={(e) => setHubFilter(e.target.value)} options={hubOptions} />
        {tab === 'decision' && advisor.ok && (
          <Select aria-label="AI recommendation" value={rec} onChange={(e) => setRec(e.target.value as DecisionKind | '')} options={[{ value: '', label: 'Any AI recommendation' }, ...DECISION_KINDS.map((k) => ({ value: k, label: `AI: ${DECISION_LABEL[k]}` }))]} />
        )}
      </div>

      {tab in TAB_STATUSES && ideaTable(ideaRows(tab as keyof typeof TAB_STATUSES), tab as keyof typeof TAB_STATUSES)}
      {tab === 'decision' && counts.decision > 0 && <p className="mt-2 text-2xs text-fg-subtle">AI recommendations are simulated and advisory. The Decision Maker decides; every decision needs a rationale and is recorded in the audit trail.</p>}
      {tab === 'demands' && demandTable(demandList)}
      {tab === 'audit' && (
        <Card flush>
          {auditList.length === 0 ? (
            <EmptyState icon="history" title="No audit entries" />
          ) : (
            <ol className="divide-y divide-border">
              {auditList.slice(0, 150).map((e) => (
                <li key={e.id} className="flex flex-col gap-1 px-[var(--card-pad)] py-3 sm:flex-row sm:items-start sm:gap-4">
                  <span className="w-40 shrink-0 text-xs text-fg-muted tabular">
                    {formatDate(e.at)} {e.at.slice(11, 16)}
                  </span>
                  <Badge tone={AUDIT_TONE[e.action]} size="sm" className="w-fit shrink-0">
                    {AUDIT_LABEL[e.action]}
                  </Badge>
                  <span className="min-w-0 flex-1 text-sm text-fg-secondary">
                    <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate(`/demand/${e.ideaId}`)}>
                      {e.ideaId}
                    </button>{' '}
                    {e.detail}
                  </span>
                  <span className="shrink-0 text-xs text-fg-muted">
                    {e.actor} · {e.role === 'DecisionMaker' ? 'Decision Maker' : e.role}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </Page>
  )
}

/** /demand/* */
export function DemandRoutes() {
  return (
    <Routes>
      <Route index element={<DecisionWorkspace />} />
      <Route path=":id" element={<DecisionPack />} />
      <Route path=":id/new" element={<DemandForm />} />
    </Routes>
  )
}
