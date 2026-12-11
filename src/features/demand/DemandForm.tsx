import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AiBadge, AiSparkle } from '../../components/ai/AiMark'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Alert, EmptyState } from '../../components/ui/Feedback'
import { Field, Input, Select, Textarea } from '../../components/ui/Input'
import { toast } from '../../components/ui/toastStore'
import { daysAgo } from '../../domain/dates'
import { DEMAND_PRIORITIES, demandBlock, validateDemand, type DemandDraft, type DemandPriority } from '../../domain/decision'
import { formatCr } from '../../domain/format'
import type { IdeaHub } from '../../domain/types'
import type { IdeaRecord } from '../../domain/idea'
import { draftDemand, objectivesFor, SPONSORS, type DecisionAdvice } from '../../services/ai/decisionAdvisor'
import { useCampaigns } from '../../store/campaignStore'
import { useAllDemands, useDecisionStore } from '../../store/decisionStore'
import { useIdea } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { PhaseTimeline } from './DecisionParts'
import { PRIORITY_TONE, useAdvisor } from './decisionUi'

let rowSeq = 0
const rowId = () => `ph-new-${++rowSeq}`

function Form({ idea, hub, advice }: { idea: IdeaRecord; hub?: IdeaHub; advice: DecisionAdvice }) {
  const navigate = useNavigate()
  const createDemand = useDecisionStore((s) => s.createDemand)
  const [ai] = useState<DemandDraft>(() => draftDemand(idea, hub, advice))
  const [d, setD] = useState<DemandDraft>(ai)
  const [tried, setTried] = useState(false)
  const problems = validateDemand(d)
  const objectives = objectivesFor(hub)
  const set = <K extends keyof DemandDraft>(k: K, v: DemandDraft[K]) => setD((x) => ({ ...x, [k]: v }))
  const changed = (k: keyof DemandDraft) => JSON.stringify(d[k]) !== JSON.stringify(ai[k])
  const tag = (k: keyof DemandDraft) =>
    changed(k) ? (
      <span className="text-2xs font-medium text-fg-muted">Edited by you</span>
    ) : (
      <span className="inline-flex items-center gap-1 text-2xs font-semibold text-ai-700">
        <AiSparkle size={10} /> AI-drafted
      </span>
    )
  const has = (text: string) => tried && problems.some((p) => p.toLowerCase().includes(text))

  const submit = () => {
    setTried(true)
    if (problems.length) return
    const r = createDemand(d)
    if (!r.ok) return toast(r.reason, 'danger')
    toast(`Demand ${r.value.id} created. ${idea.id} is now in the Innovation Portfolio.`, 'success')
    navigate(`/demand/${idea.id}`)
  }

  return (
    <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-[var(--layout-gap)]">
        <Alert tone="ai" title="AI drafted this demand record (simulated)">
          It is built from the accepted idea, its evaluation and the risk assessment. Review and change every field before you create it.
        </Alert>

        <Card>
          <CardHeader title="Demand" icon="layers" />
          <div className="space-y-4">
            <Field label="Demand title" required counter={tag('title')} error={has('title') ? 'Use 5–120 characters.' : undefined}>
              {(p) => <Input id={p.id} invalid={p.invalid} value={d.title} maxLength={120} onChange={(e) => set('title', e.target.value)} />}
            </Field>
            <Field label="Business case" required counter={tag('businessCase')} hint="Problem, solution, value, cost and the main risk. At least 80 characters." error={has('business case') ? 'At least 80 characters.' : undefined}>
              {(p) => <Textarea id={p.id} invalid={p.invalid} rows={6} value={d.businessCase} onChange={(e) => set('businessCase', e.target.value)} />}
            </Field>
            <fieldset>
              <legend className="mb-1.5 flex w-full items-center justify-between text-sm font-medium text-fg-secondary">
                <span>
                  Expected benefits <span className="text-danger-600">*</span>
                </span>
                {tag('benefits')}
              </legend>
              <ul className="space-y-2">
                {d.benefits.map((b, n) => (
                  <li key={n} className="grid grid-cols-[minmax(0,1fr)_36px] gap-2">
                    <Input aria-label={`Benefit ${n + 1}`} value={b} invalid={has('benefit') && !b.trim()} onChange={(e) => set('benefits', d.benefits.map((x, i) => (i === n ? e.target.value : x)))} />
                    <IconButton icon="trash" size="sm" label={`Remove benefit ${n + 1}`} onClick={() => set('benefits', d.benefits.filter((_, i) => i !== n))} />
                  </li>
                ))}
              </ul>
              <Button size="sm" variant="ghost" icon="plus" className="mt-2" onClick={() => set('benefits', [...d.benefits, ''])}>
                Add benefit
              </Button>
              {has('benefit') && <p className="mt-1 text-xs text-danger-700">Add at least one expected benefit.</p>}
            </fieldset>
          </div>
        </Card>

        <Card>
          <CardHeader title="Alignment and ownership" icon="target" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Strategic objective" required counter={tag('objective')} className="sm:col-span-2" hint={`From the ${hub?.title ?? ''} IdeaHub objective and goals.`}>
              {(p) => <Select id={p.id} value={d.objective} onChange={(e) => set('objective', e.target.value)} options={[...(d.objective ? [] : [{ value: '', label: 'Choose an objective' }]), ...objectives.map((o) => ({ value: o, label: o }))]} />}
            </Field>
            <Field label="Sponsor" required counter={tag('sponsor')} hint="Accountable executive for the value.">
              {(p) => <Select id={p.id} value={d.sponsor} onChange={(e) => set('sponsor', e.target.value)} options={SPONSORS.map((s) => ({ value: s, label: s }))} />}
            </Field>
            <Field label="Priority" required counter={tag('priority')} hint={`AI suggests ${ai.priority} from the net score, value and risk.`}>
              {(p) => <Select id={p.id} value={d.priority} onChange={(e) => set('priority', e.target.value as DemandPriority)} options={DEMAND_PRIORITIES.map((x) => ({ value: x, label: x }))} />}
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Proposed implementation timeline" icon="calendar" actions={tag('phases')} />
          <ul className="space-y-3">
            {d.phases.map((ph, n) => (
              <li key={ph.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px_160px_36px] sm:items-end">
                <Field label={n === 0 ? 'Phase' : undefined}>{(p) => <Input id={p.id} aria-label={`Phase ${n + 1} name`} value={ph.name} invalid={has(`name phase ${n + 1}`)} onChange={(e) => set('phases', d.phases.map((x) => (x.id === ph.id ? { ...x, name: e.target.value } : x)))} />}</Field>
                <Field label={n === 0 ? 'Start' : undefined}>{(p) => <Input id={p.id} type="date" aria-label={`Phase ${n + 1} start`} value={ph.start} onChange={(e) => set('phases', d.phases.map((x) => (x.id === ph.id ? { ...x, start: e.target.value } : x)))} />}</Field>
                <Field label={n === 0 ? 'End' : undefined}>{(p) => <Input id={p.id} type="date" aria-label={`Phase ${n + 1} end`} value={ph.end} onChange={(e) => set('phases', d.phases.map((x) => (x.id === ph.id ? { ...x, end: e.target.value } : x)))} />}</Field>
                <IconButton icon="trash" size="sm" label={`Remove phase ${n + 1}`} onClick={() => set('phases', d.phases.filter((x) => x.id !== ph.id))} />
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="ghost"
            icon="plus"
            className="mt-2"
            onClick={() => {
              const last = d.phases.at(-1)
              const start = last?.end ?? daysAgo(-14)
              set('phases', [...d.phases, { id: rowId(), name: '', start, end: start }])
            }}
          >
            Add phase
          </Button>
          <div className="mt-4 border-t border-border pt-4">
            <PhaseTimeline phases={d.phases} />
          </div>
        </Card>
      </div>

      <div className="min-w-0 space-y-[var(--layout-gap)] xl:sticky xl:top-[calc(var(--layout-topbar-h)+16px)] xl:self-start">
        <Card>
          <CardHeader title="Summary" icon="briefcase" />
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Idea</dt>
              <dd className="text-right font-medium">{idea.id}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Net score</dt>
              <dd className="tabular">{idea.netScore?.toFixed(1) ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Expected value</dt>
              <dd className="tabular">{formatCr(d.expectedValueCr)} / yr</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">One-off cost</dt>
              <dd className="tabular">{d.costCr !== undefined ? formatCr(d.costCr) : '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Priority</dt>
              <dd>
                <Badge tone={PRIORITY_TONE[d.priority]} size="sm">
                  {d.priority}
                </Badge>
              </dd>
            </div>
          </dl>
          {tried && problems.length > 0 && (
            <Alert tone="danger" className="mt-4" title={`${problems.length} thing${problems.length > 1 ? 's' : ''} to fix`}>
              <ul className="list-disc pl-4">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </Alert>
          )}
          <div className="mt-4 grid gap-2">
            <Button variant="primary" icon="send" onClick={submit}>
              Create demand
            </Button>
            <Button variant="secondary" onClick={() => setD(ai)} disabled={JSON.stringify(d) === JSON.stringify(ai)}>
              Reset to AI draft
            </Button>
            <Button variant="ghost" onClick={() => navigate(`/demand/${idea.id}`)}>
              Cancel
            </Button>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-2xs text-fg-subtle">
            <AiBadge>Simulated</AiBadge> The demand joins the Innovation Portfolio once created.
          </p>
        </Card>
      </div>
    </div>
  )
}

/** /demand/:id/new. Demand record for an accepted idea. */
export function DemandForm() {
  const { id } = useParams()
  const idea = useIdea(id)
  const hubs = useCampaigns((s) => s.hubs)
  const role = useSession((s) => s.role)
  const demands = useAllDemands()
  const advise = useAdvisor()
  const navigate = useNavigate()
  const existing = demands.find((d) => d.ideaId === id)
  const block = demandBlock(role, idea, existing)
  return (
    <Page
      header={{
        title: 'Create demand',
        description: idea ? `From ${idea.id} “${idea.title}”` : undefined,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'Ideas for Demand', to: '/demand' }, ...(idea ? [{ label: idea.id, to: `/demand/${idea.id}` }] : []), { label: 'Create demand' }],
      }}
    >
      {!block.ok || !idea ? (
        <Card>
          <EmptyState icon="lock" title="Can’t create a demand" description={block.ok ? 'Idea not found.' : block.reason} action={<Button onClick={() => navigate(idea ? `/demand/${idea.id}` : '/demand')}>Back</Button>} />
        </Card>
      ) : (
        <Form idea={idea} hub={hubs.find((h) => h.id === idea.hubId)} advice={advise(idea)} />
      )}
    </Page>
  )
}
