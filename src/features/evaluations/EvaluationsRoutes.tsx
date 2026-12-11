import { useMemo, useState } from 'react'
import { Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { NAV_BY_ID } from '../../app/navigation'
import { AiSparkle } from '../../components/ai/AiMark'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Alert, EmptyState, ProgressBar } from '../../components/ui/Feedback'
import { Input, Select } from '../../components/ui/Input'
import { Tabs } from '../../components/ui/Tabs'
import { toast } from '../../components/ui/toastStore'
import { canManageHub, canSeeHub } from '../../domain/access'
import { APP_TODAY, formatDate } from '../../domain/dates'
import { weighted } from '../../domain/evaluation'
import { criteriaTotal, rowId } from '../../domain/ideahub'
import { hasIdeaFilters } from '../../domain/metrics'
import type { Criterion, IdeaHub } from '../../domain/types'
import { cx } from '../../lib/cx'
import { FilteredIdeas } from '../../pages/FilteredIdeas'
import { weightedScore } from '../../services/ai/review/synthesis'
import { useCampaigns } from '../../store/campaignStore'
import { useEvaluationStore } from '../../store/evaluationStore'
import { useAllIdeas, useIdea } from '../../store/ideaStore'
import { useReviewStore } from '../../store/reviewStore'
import { useSession } from '../../store/sessionStore'
import { OverviewTab } from '../ideas/workspace/OverviewTab'
import { useIdeaWorkspace } from '../ideas/workspace/useIdeaWorkspace'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { ReviewBoard } from '../review/ReviewBoard'
import { REC_TONE, scoreTone } from '../review/reviewUi'
import { EvaluationForm } from './EvaluationForm'

type Tab = 'assigned' | 'progress' | 'completed' | 'all' | 'criteria'

/** Configurable weighted criteria per IdeaHub; locked once any evaluation is submitted (BR-HUB-05). */
function CriteriaConfig({ hubs }: { hubs: IdeaHub[] }) {
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const [hubId, setHubId] = useState(hubs[0]?.id ?? '')
  const hub = hubs.find((h) => h.id === hubId)
  const [draft, setDraft] = useState<Criterion[]>(hub?.criteria ?? [])
  const update = useCampaigns.setState
  if (!hub) return <Card><EmptyState icon="settings" title="You don't moderate any launched IdeaHubs" /></Card>
  const locked = evaluations.some((e) => e.hubId === hub.id && e.status === 'Completed')
  const total = criteriaTotal(draft)
  const valid = total === 100 && draft.every((c) => c.name.trim() && Number.isInteger(c.weight) && c.weight >= 5 && c.weight <= 50)
  const changed = JSON.stringify(draft) !== JSON.stringify(hub.criteria)
  const save = () => {
    update((s) => ({ hubs: s.hubs.map((h) => (h.id === hub.id ? { ...h, criteria: draft, updatedAt: APP_TODAY } : h)) }))
    useEvaluationStore.setState((s) => ({ evaluations: s.evaluations.map((e) => (e.hubId === hub.id && e.status !== 'Completed' ? { ...e, criteria: draft.map((c) => ({ ...c })) } : e)) }))
    toast(`Criteria for ${hub.title} saved. Open evaluations use the new weights.`, 'success')
  }
  return (
    <Card>
      <CardHeader title="Evaluation criteria" icon="settings" description="Weights must be whole numbers from 5% to 50% and total 100%." actions={<Select size="sm" aria-label="IdeaHub" value={hubId} className="w-72" onChange={(e) => { setHubId(e.target.value); setDraft(hubs.find((h) => h.id === e.target.value)?.criteria ?? []) }} options={hubs.map((h) => ({ value: h.id, label: h.title }))} />} />
      {locked && <Alert tone="info" className="mb-4" title="Locked">At least one evaluation has been submitted for this IdeaHub, so the criteria can no longer change (BR-HUB-05).</Alert>}
      <ul className="space-y-2">
        {draft.map((c, i) => (
          <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_110px_36px] items-center gap-2">
            <Input aria-label={`Criterion ${i + 1} name`} value={c.name} disabled={locked} onChange={(e) => setDraft(draft.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))} />
            <Input aria-label={`${c.name} weight`} type="number" min={5} max={50} value={Number.isFinite(c.weight) ? String(c.weight) : ''} disabled={locked} invalid={!Number.isInteger(c.weight) || c.weight < 5 || c.weight > 50} onChange={(e) => setDraft(draft.map((x) => (x.id === c.id ? { ...x, weight: e.target.value === '' ? NaN : Number(e.target.value) } : x)))} trailing={<span className="pr-1 text-xs text-fg-muted">%</span>} />
            {!locked && <IconButton icon="trash" size="sm" label={`Remove ${c.name}`} onClick={() => setDraft(draft.filter((x) => x.id !== c.id))} />}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {!locked && <Button size="sm" variant="ghost" icon="plus" onClick={() => setDraft([...draft, { id: rowId('c'), name: 'Scalability', weight: 5 }])}>Add criterion</Button>}
          <span className={cx('text-sm font-semibold tabular', total === 100 ? 'text-success-700' : 'text-danger-700')} aria-live="polite">Total {Number.isFinite(total) ? total : 0}%</span>
        </div>
        {!locked && <Button variant="primary" disabled={!valid || !changed} onClick={save}>Save criteria</Button>}
      </div>
    </Card>
  )
}

function StudioPage() {
  const item = NAV_BY_ID.evaluations
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const runs = useReviewStore((s) => s.runs)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const mine = evaluations.filter((e) => e.evaluator === user.name)
  const manages = role === 'Moderator' || role === 'Administrator'
  const fallback: Tab = mine.length ? 'assigned' : 'all'
  const tab = (params.get('tab') as Tab) || fallback
  const setTab = (t: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', t); return n }, { replace: true })
  const ideaOf = (id: string) => all.find((i) => i.id === id)
  const hubOf = (id: string) => hubs.find((h) => h.id === id)
  const byStatus = (s: 'Assigned' | 'InProgress' | 'Completed') => mine.filter((e) => e.status === s && ideaOf(e.ideaId)).sort((a, b) => a.due.localeCompare(b.due))

  const visible = useMemo(() => {
    const ok = new Set(hubs.filter((h) => canSeeHub(h, role, user.name, joined)).map((h) => h.id))
    return all.filter((i) => ok.has(i.hubId) && ['Shortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested'].includes(i.status))
  }, [all, hubs, joined, role, user.name])
  const managedHubs = hubs.filter((h) => h.lifecycle === 'Launched' && canManageHub(h, role, user.name))
  const latestRun = (id: string) => runs.filter((r) => r.ideaId === id).at(-1)

  const evalList = (list: typeof mine) =>
    list.length === 0 ? (
      <Card><EmptyState icon="clipboardCheck" title="Nothing here" description="Evaluations assigned to you appear here when an idea moves to evaluation." /></Card>
    ) : (
      <ul className="space-y-3">
        {list.map((e) => {
          const idea = ideaOf(e.ideaId)!
          const scored = e.criteria.filter((c) => e.entries[c.id]?.score !== undefined).length
          const w = e.weightedScore ?? weighted(e.criteria, e.entries)
          const overdue = e.status !== 'Completed' && e.due < APP_TODAY
          return (
            <li key={e.id} className="ih-card flex flex-col gap-3 p-4 sm:p-5 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => navigate(`/evaluations/${idea.id}`)} className="text-left text-base font-semibold text-fg hover:text-primary-700 hover:underline">{idea.title}</button>
                  <IdeaStatusBadge status={idea.status} />
                  {latestRun(idea.id) && <Badge tone="ai" size="sm"><AiSparkle size={10} /> AI reviewed</Badge>}
                </div>
                <p className="mt-1 text-xs text-fg-muted">{idea.id} · {hubOf(idea.hubId)?.title} · by {idea.author}</p>
              </div>
              <div className="w-full md:w-56">
                {e.status === 'Completed' ? (
                  <p className="text-sm">Submitted {formatDate(e.submittedAt ?? '')} · <span className={cx('font-semibold tabular', scoreTone(w ?? 0))}>{w?.toFixed(2)}</span></p>
                ) : (
                  <>
                    <ProgressBar value={scored} max={e.criteria.length} size="sm" label={`${scored} of ${e.criteria.length} scored`} />
                    <p className={cx('mt-1 text-xs', overdue ? 'font-medium text-danger-700' : 'text-fg-muted')}>Due {formatDate(e.due)}</p>
                  </>
                )}
              </div>
              <Button size="sm" variant={e.status === 'Completed' ? 'secondary' : 'primary'} onClick={() => navigate(`/evaluations/${idea.id}`)}>
                {e.status === 'Completed' ? 'View' : e.status === 'InProgress' ? 'Continue' : 'Start evaluation'}
              </Button>
            </li>
          )
        })}
      </ul>
    )

  return (
    <Page header={{ title: 'Evaluation Studio', description: 'Score shortlisted ideas against weighted criteria, informed by the AI Evaluation Brief and the Multi-Agent Review Board.', breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }] }}>
      {hasIdeaFilters(params) && <FilteredIdeas />}
      <Tabs
        ariaLabel="Evaluations"
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'assigned', label: 'Assigned', count: byStatus('Assigned').length },
          { id: 'progress', label: 'In progress', count: byStatus('InProgress').length },
          { id: 'completed', label: 'Completed', count: byStatus('Completed').length },
          { id: 'all', label: 'All ideas in evaluation', count: visible.length },
          ...(manages ? [{ id: 'criteria', label: 'Criteria', icon: 'settings' as const }] : []),
        ]}
      />
      {tab === 'assigned' && evalList(byStatus('Assigned'))}
      {tab === 'progress' && evalList(byStatus('InProgress'))}
      {tab === 'completed' && evalList(byStatus('Completed'))}
      {tab === 'criteria' && manages && <CriteriaConfig hubs={managedHubs} />}
      {tab === 'all' &&
        (visible.length === 0 ? (
          <Card><EmptyState icon="clipboardCheck" title="No ideas in evaluation" /></Card>
        ) : (
          <Card flush className="overflow-hidden">
            <div className="ih-scroll overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <caption className="sr-only">Ideas in evaluation</caption>
                <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left font-medium">Idea</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-medium">Status</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-medium">Human evaluations</th>
                    <th scope="col" className="px-4 py-2.5 text-left font-medium">AI review</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Net score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible
                    .sort((a, b) => Number(Boolean(latestRun(b.id))) - Number(Boolean(latestRun(a.id))) || (b.netScore ?? 0) - (a.netScore ?? 0))
                    .slice(0, 60)
                    .map((i) => {
                      const evs = evaluations.filter((e) => e.ideaId === i.id)
                      const r = latestRun(i.id)
                      const rec = r?.recommendationOverride?.recommendation ?? r?.synthesis?.recommendation
                      return (
                        <tr key={i.id} className="cursor-pointer hover:bg-[var(--table-row-hover)]" onClick={() => navigate(`/evaluations/${i.id}`)}>
                          <td className="px-4 py-2.5"><span className="font-medium text-fg">{i.title}</span><span className="block text-xs text-fg-muted">{i.id} · {hubOf(i.hubId)?.title}</span></td>
                          <td className="px-4 py-2.5"><IdeaStatusBadge status={i.status} /></td>
                          <td className="px-4 py-2.5 text-xs text-fg-secondary tabular">{evs.length ? `${evs.filter((e) => e.status === 'Completed').length} of ${evs.length} submitted` : `${i.evaluationsDone ?? 0} recorded`}</td>
                          <td className="px-4 py-2.5">{r ? <span className="flex flex-wrap items-center gap-1.5"><span className="text-xs tabular">{weightedScore(r.scorecard, r.overrides).toFixed(2)}</span>{rec && <Badge tone={REC_TONE[rec]} size="sm" dot>{rec}</Badge>}</span> : <span className="text-xs text-fg-subtle">Not run</span>}</td>
                          <td className={cx('px-4 py-2.5 text-right font-semibold tabular', i.netScore !== undefined && scoreTone(i.netScore))}>{i.netScore?.toFixed(1) ?? '—'}</td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
    </Page>
  )
}

/** One idea in the Evaluation Studio: my evaluation, the Review Board, and the idea itself. */
function EvaluationWorkspace() {
  const { id } = useParams()
  const idea = useIdea(id)
  const w = useIdeaWorkspace(id)
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const mine = useEvaluationStore((s) => s.evaluations.find((e) => e.ideaId === id && e.evaluator === user.name))
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const hub = hubs.find((h) => h.id === idea?.hubId)
  const tab = params.get('tab') ?? (mine ? 'evaluate' : 'review')
  const setTab = (t: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', t); return n }, { replace: true })

  if (!idea || !w.visible) {
    return <Page><div className="ih-card"><EmptyState icon="clipboardCheck" title="Idea not found" action={<Button onClick={() => navigate('/evaluations')}>Back to the Evaluation Studio</Button>} /></div></Page>
  }
  return (
    <Page
      header={{
        title: idea.title,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'Evaluation Studio', to: '/evaluations' }, { label: idea.id }],
        meta: <IdeaStatusBadge status={idea.status} />,
        description: `${idea.id} · ${hub?.title ?? ''} · by ${idea.author}${idea.netScore !== undefined ? ` · net score ${idea.netScore.toFixed(1)}` : ''}`,
        actions: <Button variant="secondary" icon="fileText" onClick={() => navigate(`/ideas/${idea.id}`)}>Open idea workspace</Button>,
      }}
    >
      <Tabs
        ariaLabel="Evaluation"
        className="mb-[var(--layout-gap)]"
        value={tab}
        onChange={setTab}
        items={[
          ...(mine ? [{ id: 'evaluate', label: 'My evaluation', icon: 'clipboardCheck' as const }] : []),
          { id: 'review', label: 'AI Review Board', icon: 'bot' },
          { id: 'idea', label: 'Idea details', icon: 'fileText' },
        ]}
      />
      {tab === 'evaluate' && mine && <EvaluationForm key={mine.id} evaluation={mine} idea={idea} hub={hub} all={all} actor={user.name} onOpenReview={() => setTab('review')} />}
      {tab === 'review' && <ReviewBoard idea={idea} hub={hub} all={all} role={role} actor={user.name} />}
      {tab === 'idea' && <OverviewTab w={w} goTab={(t) => navigate(`/ideas/${idea.id}?tab=${t}`)} />}
    </Page>
  )
}

/** /evaluations/* */
export function EvaluationsRoutes() {
  return (
    <Routes>
      <Route index element={<StudioPage />} />
      <Route path=":id" element={<EvaluationWorkspace />} />
    </Routes>
  )
}
