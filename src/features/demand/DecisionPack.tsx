import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { can } from '../../app/permissions'
import { AiBadge, AiSparkle } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Alert, EmptyState } from '../../components/ui/Feedback'
import { Field, Input, Textarea } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { toast } from '../../components/ui/toastStore'
import { canSeeHub } from '../../domain/access'
import { daysAgo, formatDate } from '../../domain/dates'
import {
  canBeMergeTarget,
  DECISION_LABEL,
  decisionBlock,
  EVALUATED_STATUSES,
  MIN_RATIONALE,
  validateDecision,
  type Decision,
  type DecisionKind,
} from '../../domain/decision'
import { formatCr } from '../../domain/format'
import { FIELD_LABEL, IDEA_STATUS_LABEL, type IdeaRecord } from '../../domain/idea'
import { cx } from '../../lib/cx'
import type { DecisionAdvice } from '../../services/ai/decisionAdvisor'
import { similarity } from '../../services/ai/similarity'
import { useCampaigns } from '../../store/campaignStore'
import { useAllDecisions, useAllDemands, useDecisionStore } from '../../store/decisionStore'
import { useEvaluationStore } from '../../store/evaluationStore'
import { useAllIdeas, useIdea } from '../../store/ideaStore'
import { useReviewStore } from '../../store/reviewStore'
import { useSession } from '../../store/sessionStore'
import { useAgentAvailable } from '../../store/agentStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { REC_TONE, scoreTone } from '../review/reviewUi'
import { AiRecommendationBadge, PhaseTimeline } from './DecisionParts'
import { BAND_TONE, DECISION_ICON, DECISION_TONE, DEMAND_STATUS_TONE, PRIORITY_TONE, RISK_TONE, paybackText, useAdvisor, valueRange } from './decisionUi'

const ORDER: DecisionKind[] = ['Accept', 'RequestInfo', 'Park', 'Merge', 'Reject']

const HINT: Record<DecisionKind, string> = {
  Accept: 'The idea becomes eligible for demand creation and joins the Innovation Portfolio.',
  Reject: 'Final. The ideator sees your rationale.',
  Park: 'Kept for later. You can decide again on or after the review date.',
  RequestInfo: 'Your rationale is sent to the ideator as the request. When they respond, the idea comes back to For decision.',
  Merge: 'The idea closes and its author, benefits and link move to the idea you choose.',
}

function DecisionModal({ kind, idea, advice, all, aiOn, onClose }: { kind: DecisionKind; idea: IdeaRecord; advice: DecisionAdvice; all: IdeaRecord[]; aiOn: boolean; onClose: () => void }) {
  const decide = useDecisionStore((s) => s.decide)
  const [rationale, setRationale] = useState('')
  const [reviewOn, setReviewOn] = useState(daysAgo(-90))
  const [respondBy, setRespondBy] = useState(daysAgo(-14))
  const candidates = useMemo(
    () =>
      all
        .filter((o) => o.hubId === idea.hubId && canBeMergeTarget(o, idea))
        .map((o) => ({ idea: o, score: similarity(idea, o) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 6),
    [all, idea],
  )
  const [target, setTarget] = useState((aiOn ? advice.mergeCandidate?.id : undefined) ?? candidates[0]?.idea.id ?? '')
  const [tried, setTried] = useState(false)
  const input = { ideaId: idea.id, kind, rationale, mergedInto: target, reviewOn, respondBy, aiRecommendation: aiOn ? advice.recommendation : undefined }
  const problems = validateDecision(input, idea, all)
  const overriding = aiOn && advice.recommendation !== kind
  const submit = () => {
    setTried(true)
    if (problems.length) return
    const r = decide(input)
    if (!r.ok) return toast(r.reason, 'danger')
    toast(
      kind === 'Accept' ? `${idea.id} accepted. It is now eligible for demand creation.` : kind === 'Merge' ? `${idea.id} merged into ${target}.` : `${DECISION_LABEL[kind]}: decision recorded for ${idea.id}.`,
      'success',
    )
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      eyebrow={<Badge tone={DECISION_TONE[kind]}>{DECISION_LABEL[kind]}</Badge>}
      title={`${DECISION_LABEL[kind]} “${idea.title}”?`}
      description={HINT[kind]}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={kind === 'Reject' ? 'danger' : 'primary'} icon={DECISION_ICON[kind]} onClick={submit}>
            {kind === 'RequestInfo' ? 'Send request' : `Confirm ${DECISION_LABEL[kind].toLowerCase()}`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {overriding ? (
          <Alert tone="warning" title={`The AI recommended “${DECISION_LABEL[advice.recommendation]}”`}>
            You are deciding differently. That is your call; explain why in the rationale so the audit trail shows it.
          </Alert>
        ) : aiOn ? (
          <p className="flex items-center gap-1.5 text-xs text-ai-700">
            <AiSparkle size={12} /> Matches the AI recommendation (simulated, advisory).
          </p>
        ) : null}

        {kind === 'Merge' && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-fg-secondary">
              Merge into <span className="text-danger-600">*</span>
            </legend>
            {candidates.length === 0 ? (
              <p className="text-sm text-fg-muted">No open idea in this IdeaHub can take a merge.</p>
            ) : (
              <ul className="space-y-2">
                {candidates.map((c) => (
                  <li key={c.idea.id}>
                    <label className={cx('flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm', target === c.idea.id ? 'border-primary-300 bg-primary-25' : 'border-border hover:bg-gray-25')}>
                      <input type="radio" name="merge-target" className="mt-1" checked={target === c.idea.id} onChange={() => setTarget(c.idea.id)} aria-label={`Merge into ${c.idea.title}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{c.idea.title}</span>
                        <span className="text-xs text-fg-muted">
                          {c.idea.id} · {IDEA_STATUS_LABEL[c.idea.status]} · by {c.idea.author}
                          {c.idea.netScore !== undefined ? ` · net ${c.idea.netScore.toFixed(1)}` : ''}
                        </span>
                      </span>
                      <Badge tone={c.score >= 0.8 ? 'warning' : 'neutral'} size="sm">
                        {aiOn && advice.mergeCandidate?.id === c.idea.id && <AiSparkle size={10} />} {Math.round(c.score * 100)}% similar
                      </Badge>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        )}
        {kind === 'Park' && (
          <Field label="Revisit on" required hint="Parked ideas show in the Parked tab and can be decided again.">
            {(p) => <Input id={p.id} type="date" min={daysAgo(-1)} value={reviewOn} onChange={(e) => setReviewOn(e.target.value)} invalid={tried && problems.some((x) => x.includes('revisit'))} />}
          </Field>
        )}
        {kind === 'RequestInfo' && (
          <Field label="Respond by" required>
            {(p) => <Input id={p.id} type="date" min={daysAgo(-1)} value={respondBy} onChange={(e) => setRespondBy(e.target.value)} invalid={tried && problems.some((x) => x.includes('respond'))} />}
          </Field>
        )}

        <Field
          label={kind === 'RequestInfo' ? 'What information do you need, and why?' : 'Decision rationale'}
          required
          counter={`${rationale.trim().length} / ${MIN_RATIONALE} min`}
          error={tried && rationale.trim().length < MIN_RATIONALE ? `At least ${MIN_RATIONALE} characters.` : undefined}
        >
          {(p) => (
            <Textarea
              id={p.id}
              aria-describedby={p.describedBy}
              invalid={p.invalid}
              rows={4}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder={kind === 'RequestInfo' ? 'e.g. Please confirm the freight baseline with Finance and add a fallback for carriers without APIs.' : 'Why this decision, and any conditions attached.'}
            />
          )}
        </Field>
        {aiOn && kind === advice.recommendation && !rationale && (
          <Button size="sm" variant="ai-soft" onClick={() => setRationale(advice.rationale)}>
            Start from the AI rationale
          </Button>
        )}
        {tried && problems.length > 0 && (
          <Alert tone="danger" title="Fix before confirming">
            <ul className="list-disc pl-4">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Alert>
        )}
      </div>
    </Modal>
  )
}

function HistoryItem({ d, self }: { d: Decision; self: string }) {
  const navigate = useNavigate()
  const received = d.ideaId !== self
  return (
    <li className="relative flex gap-3">
      <span className={cx('relative z-[1] inline-flex size-6 shrink-0 items-center justify-center rounded-full ring-2 ring-white', 'bg-gray-100 text-fg-muted')}>
        <Icon name={DECISION_ICON[d.kind]} size={12} />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex flex-wrap items-center gap-1.5">
          {received ? (
            <span className="font-medium">
              Received{' '}
              <button type="button" className="text-link hover:underline" onClick={() => navigate(`/demand/${d.ideaId}`)}>
                {d.ideaId}
              </button>{' '}
              by merge
            </span>
          ) : (
            <Badge tone={DECISION_TONE[d.kind]} size="sm">
              {DECISION_LABEL[d.kind]}
            </Badge>
          )}
          <span className="text-xs text-fg-muted">
            {d.by} · {formatDate(d.at)}
          </span>
        </p>
        <p className="mt-1 text-fg-secondary">{d.rationale}</p>
        <p className="mt-1 text-xs text-fg-muted">
          {IDEA_STATUS_LABEL[d.fromStatus]} → {IDEA_STATUS_LABEL[d.toStatus]}
          {d.netScore !== undefined ? ` · net score ${d.netScore.toFixed(1)}` : ''}
          {d.mergedInto && !received ? ` · into ${d.mergedInto}` : ''}
          {d.reviewOn ? ` · revisit ${formatDate(d.reviewOn)}` : ''}
          {d.respondBy ? ` · reply by ${formatDate(d.respondBy)}` : ''}
        </p>
        {d.aiRecommendation && !received && (
          <p className={cx('mt-1 inline-flex items-center gap-1 text-xs', d.aiRecommendation === d.kind ? 'text-ai-700' : 'text-warning-700')}>
            <AiSparkle size={11} /> AI advised {DECISION_LABEL[d.aiRecommendation]}
            {d.aiRecommendation === d.kind ? ' (agreed)' : ' (overridden)'}
          </p>
        )}
      </div>
    </li>
  )
}

/** /demand/:id. The decision pack for one evaluated idea. */
export function DecisionPack() {
  const { id } = useParams()
  const idea = useIdea(id)
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const decisions = useAllDecisions()
  const demands = useAllDemands()
  const runs = useReviewStore((s) => s.runs)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const advise = useAdvisor()
  const advisor = useAgentAvailable('decision-advisor')
  const navigate = useNavigate()
  const [kind, setKind] = useState<DecisionKind | null>(null)

  const hub = hubs.find((h) => h.id === idea?.hubId)
  if (!idea || !hub || !canSeeHub(hub, role, user.name, joined)) {
    return (
      <Page>
        <Card>
          <EmptyState icon="briefcase" title="Idea not found" action={<Button onClick={() => navigate('/demand')}>Back to Ideas for Demand</Button>} />
        </Card>
      </Page>
    )
  }
  if (!EVALUATED_STATUSES.includes(idea.status)) {
    return (
      <Page>
        <Card>
          <EmptyState icon="clipboardCheck" title="Not ready for a decision" description={`${idea.id} is ${IDEA_STATUS_LABEL[idea.status].toLowerCase()}. Ideas come here when their evaluation is closed.`} action={<Button onClick={() => navigate(`/ideas/${idea.id}`)}>Open the idea</Button>} />
        </Card>
      </Page>
    )
  }

  const a = advise(idea)
  const block = decisionBlock(role, user.name, idea)
  const history = decisions.filter((d) => d.ideaId === idea.id || d.mergedInto === idea.id).sort((x, y) => x.at.localeCompare(y.at))
  const demand = demands.find((d) => d.ideaId === idea.id)
  const run = runs.filter((r) => r.ideaId === idea.id && r.synthesis).at(-1)
  const evs = evaluations.filter((e) => e.ideaId === idea.id && e.status === 'Completed')
  const canRaise = idea.status === 'Accepted' && !demand && can(role, 'demand.manage')
  const mergedInto = idea.mergedInto ? all.find((i) => i.id === idea.mergedInto) : undefined

  return (
    <Page
      header={{
        title: idea.title,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'Ideas for Demand', to: '/demand' }, { label: idea.id }],
        meta: <IdeaStatusBadge status={idea.status} />,
        description: `${idea.id} · ${hub.title} · by ${idea.author}${idea.contributors.length ? ` with ${idea.contributors.length} contributor${idea.contributors.length > 1 ? 's' : ''}` : ''}`,
        actions: (
          <>
            <Button variant="secondary" icon="trendingUp" onClick={() => navigate(`/ideas/${idea.id}?tab=journey`)}>
              Idea journey
            </Button>
            <Button variant="secondary" icon="fileText" onClick={() => navigate(`/ideas/${idea.id}`)}>
              Open idea workspace
            </Button>
            {canRaise && (
              <Button variant="primary" icon="plus" onClick={() => navigate(`/demand/${idea.id}/new`)}>
                Create demand
              </Button>
            )}
          </>
        ),
      }}
    >
      {mergedInto && (
        <Alert tone="info" className="mb-[var(--layout-gap)]" title={`Merged into ${mergedInto.id}`}>
          This idea now lives on in{' '}
          <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate(`/demand/${mergedInto.id}`)}>
            “{mergedInto.title}”
          </button>
          .
        </Alert>
      )}
      {idea.status === 'Accepted' && !demand && (
        <Alert tone="success" className="mb-[var(--layout-gap)]" title="Eligible for demand creation">
          {can(role, 'demand.manage') ? 'Create the demand record to send this idea to the Innovation Portfolio. The AI drafts it from the idea and its evaluation; you review every field.' : 'A Decision Maker will raise the demand record.'}
        </Alert>
      )}

      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-[var(--layout-gap)]">
          {/* Key facts */}
          <div className="grid grid-cols-2 gap-[var(--layout-gap)] lg:grid-cols-4">
            <Card>
              <p className="text-xs text-fg-muted">Net evaluation score</p>
              <p className={cx('mt-1 text-3xl font-semibold tabular', idea.netScore !== undefined && scoreTone(idea.netScore))}>{idea.netScore?.toFixed(1) ?? '—'}</p>
              <p className="mt-1 text-xs text-fg-muted">{evs.length || idea.evaluationsDone || 0} evaluations · out of 5</p>
            </Card>
            <Card>
              <p className="text-xs text-fg-muted">Potential financial impact</p>
              <p className="mt-1 text-2xl font-semibold whitespace-nowrap tabular">{valueRange(a.financial).replace(' / yr', '')}</p>
              <p className="mt-1 text-xs text-fg-muted">
                a year · cost ₹{a.financial.costLowCr}–{a.financial.costHighCr} Cr · payback {paybackText(a.financial.paybackMonths)}{a.financial.source === 'estimate' ? ' · AI estimate' : ''}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-fg-muted">Feasibility</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular">{a.feasibility.score.toFixed(1)}</span>
                <Badge tone={BAND_TONE[a.feasibility.band]} size="sm">
                  {a.feasibility.band}
                </Badge>
              </p>
              <p className="mt-1 text-xs text-fg-muted">{a.feasibility.source === 'evaluators' ? 'Evaluator average' : a.feasibility.source === 'review' ? 'Review Board estimate' : 'AI estimate'}</p>
            </Card>
            <Card>
              <p className="text-xs text-fg-muted">Risk</p>
              <p className="mt-2">
                <Badge tone={RISK_TONE[a.riskLevel]} dot>
                  {a.riskLevel} risk
                </Badge>
              </p>
              <p className="mt-2 text-xs text-fg-muted">
                {a.risks.filter((r) => r.severity === 'High').length} high · {a.risks.filter((r) => r.severity !== 'High').length} other
              </p>
            </Card>
          </div>

          {/* AI recommendation */}
          {advisor.ok ? (
          <section aria-label="AI decision recommendation" className="ih-ai-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AiBadge>AI decision recommendation · advisory</AiBadge>
              <span className="text-xs text-fg-muted">Simulated · confidence {Math.round(a.confidence * 100)}%</span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <AiRecommendationBadge kind={a.recommendation} />
            </div>
            <p className="mt-2 text-sm text-fg-secondary">{a.rationale}</p>
            <ul className="mt-3 list-disc space-y-0.5 pl-4 text-xs text-fg-secondary">
              {a.factors.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {a.mergeCandidate && (
              <p className="mt-3 text-xs">
                Possible merge:{' '}
                <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate(`/demand/${a.mergeCandidate!.id}`)}>
                  {a.mergeCandidate.id} “{a.mergeCandidate.title}”
                </button>
              </p>
            )}
            <p className="mt-3 text-2xs text-fg-subtle">The Decision Maker decides. The AI recommendation is recorded with each decision.</p>
          </section>
          ) : (
            <Alert tone="info" title="AI decision recommendation unavailable">
              {advisor.reason} Value, feasibility and risks below are still shown; the decision is yours either way.
            </Alert>
          )}

          {/* Risks */}
          <Card>
            <CardHeader title="Risks" icon="alertTriangle" description={run ? 'From the Multi-Agent Review Board synthesis.' : 'From a simulated Risk agent assessment (no Review Board run yet).'} />
            {a.risks.length === 0 ? (
              <p className="text-sm text-fg-muted">No material risks found.</p>
            ) : (
              <ul className="space-y-2">
                {a.risks.map((r) => (
                  <li key={r.text} className="flex items-start gap-2 text-sm">
                    <Badge tone={RISK_TONE[r.severity]} size="sm" className="mt-0.5 shrink-0">
                      {r.severity}
                    </Badge>
                    <span className="text-fg-secondary">{r.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Review Board and human evaluations */}
          <div className="grid gap-[var(--layout-gap)] lg:grid-cols-2">
            <Card>
              <CardHeader title="Review Board" description="Multi-agent AI review" icon="bot" actions={<Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate(`/ideas/${idea.id}?tab=review`)}>Open</Button>} />
              {run?.synthesis ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-semibold tabular">{run.synthesis.overallScore.toFixed(1)} / 5</span>
                    <Badge tone={REC_TONE[run.recommendationOverride?.recommendation ?? run.synthesis.recommendation]} size="sm" dot>
                      {run.recommendationOverride?.recommendation ?? run.synthesis.recommendation}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-fg-muted">Run {run.id} · {formatDate(run.completedAt)}</p>
                  <ul className="mt-3 space-y-1 text-xs text-fg-secondary">
                    {run.synthesis.strengths.slice(0, 2).map((s) => (
                      <li key={s} className="flex gap-1.5">
                        <Icon name="check" size={12} className="mt-0.5 shrink-0 text-success-600" /> {s}
                      </li>
                    ))}
                    {run.synthesis.weaknesses.slice(0, 2).map((s) => (
                      <li key={s} className="flex gap-1.5">
                        <Icon name="alertCircle" size={12} className="mt-0.5 shrink-0 text-warning-600" /> {s}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-sm text-fg-muted">No Review Board run for this idea. Risks and feasibility above come from simulated estimates.</p>
              )}
            </Card>
            <Card>
              <CardHeader title="Human evaluations" icon="clipboardCheck" />
              {evs.length ? (
                <ul className="space-y-3">
                  {evs.map((e) => (
                    <li key={e.id} className="flex items-start gap-3 text-sm">
                      <Avatar name={e.evaluator} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex justify-between gap-2">
                          <span className="font-medium">{e.evaluator}</span>
                          <span className={cx('font-semibold tabular', scoreTone(e.weightedScore ?? 0))}>{e.weightedScore?.toFixed(2)}</span>
                        </p>
                        {e.overallComment && <p className="mt-0.5 line-clamp-3 text-xs text-fg-muted">{e.overallComment}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-muted">
                  {idea.evaluationsDone ?? 0} evaluations were recorded before this prototype; net score {idea.netScore?.toFixed(1) ?? '—'}.
                  {idea.evaluators?.length ? ` Evaluators: ${idea.evaluators.join(', ')}.` : ''}
                </p>
              )}
            </Card>
          </div>

          {/* Demand */}
          {demand && (
            <Card>
              <CardHeader
                title={`Demand ${demand.id}`}
                icon="layers"
                description={`Raised by ${demand.createdBy} on ${formatDate(demand.createdAt)}${demand.aiDrafted ? ' · AI-drafted, reviewed by the creator' : ''}`}
                actions={
                  <>
                    <Badge tone={DEMAND_STATUS_TONE[demand.status]} dot>
                      {demand.status}
                    </Badge>
                    <Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate('/portfolio')}>
                      Portfolio
                    </Button>
                  </>
                }
              />
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Demand title</dt>
                  <dd className="mt-1 font-medium">{demand.title}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Business case</dt>
                  <dd className="mt-1 text-fg-secondary">{demand.businessCase}</dd>
                </div>
                <div>
                  <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Expected benefits</dt>
                  <dd className="mt-1">
                    <ul className="list-disc space-y-0.5 pl-4 text-fg-secondary">
                      {demand.benefits.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
                <div className="space-y-3">
                  <div>
                    <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Strategic objective</dt>
                    <dd className="mt-1 text-fg-secondary">{demand.objective}</dd>
                  </div>
                  <div className="flex gap-6">
                    <div>
                      <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Sponsor</dt>
                      <dd className="mt-1">{demand.sponsor}</dd>
                    </div>
                    <div>
                      <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Priority</dt>
                      <dd className="mt-1">
                        <Badge tone={PRIORITY_TONE[demand.priority]} size="sm">
                          {demand.priority}
                        </Badge>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Value</dt>
                      <dd className="mt-1 tabular">{formatCr(demand.expectedValueCr)} / yr</dd>
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <dt className="mb-2 text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Proposed implementation timeline</dt>
                  <dd>
                    <PhaseTimeline phases={demand.phases} />
                  </dd>
                </div>
              </dl>
            </Card>
          )}

          {/* Idea summary */}
          <Card>
            <CardHeader title="Idea" icon="lightbulb" />
            <dl className="space-y-3 text-sm">
              {(['problem', 'solution'] as const).map((f) => (
                <div key={f}>
                  <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">{FIELD_LABEL[f]}</dt>
                  <dd className="mt-1 text-fg-secondary">{idea[f] || '—'}</dd>
                </div>
              ))}
              <div>
                <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">{FIELD_LABEL.benefits}</dt>
                <dd className="mt-1">
                  <ul className="list-disc space-y-0.5 pl-4 text-fg-secondary">
                    {idea.benefits.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </dd>
              </div>
              {idea.mergedFrom?.length ? (
                <div>
                  <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Merged from</dt>
                  <dd className="mt-1 text-fg-secondary">{idea.mergedFrom.join(', ')}</dd>
                </div>
              ) : null}
            </dl>
          </Card>
        </div>

        {/* Decision panel and history */}
        <div className="min-w-0 space-y-[var(--layout-gap)] xl:sticky xl:top-[calc(var(--layout-topbar-h)+16px)] xl:self-start">
          <Card>
            <CardHeader title="Decision" icon="briefcase" description={block.ok ? 'Every decision needs a rationale and is recorded in the audit trail.' : undefined} />
            {block.ok ? (
              <div className="grid gap-2">
                {ORDER.map((k) => (
                  <Button key={k} variant={k === 'Accept' ? 'primary' : k === 'Reject' ? 'danger' : 'secondary'} icon={DECISION_ICON[k]} className="justify-start" onClick={() => setKind(k)}>
                    {DECISION_LABEL[k]}
                    {advisor.ok && k === a.recommendation && (
                      <span className="ml-auto inline-flex items-center gap-1 text-2xs font-medium opacity-90">
                        <AiSparkle size={10} className={k === 'Accept' || k === 'Reject' ? 'text-white' : undefined} /> AI pick
                      </span>
                    )}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-fg-muted">
                <Icon name="lock" size={14} className="mt-0.5 shrink-0" /> {block.reason}
              </p>
            )}
            {canRaise && (
              <Button variant="primary" icon="plus" className="mt-3 w-full" onClick={() => navigate(`/demand/${idea.id}/new`)}>
                Create demand
              </Button>
            )}
          </Card>

          <Card>
            <CardHeader title="Decision history" icon="history" />
            {history.length === 0 ? (
              <p className="text-sm text-fg-muted">No decisions yet.</p>
            ) : (
              <ol aria-label="Decision history" className="relative space-y-4 before:absolute before:top-1 before:bottom-1 before:left-[11px] before:w-px before:bg-border">
                {history.map((d) => (
                  <HistoryItem key={d.id} d={d} self={idea.id} />
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      {kind && <DecisionModal kind={kind} idea={idea} advice={a} all={all} aiOn={advisor.ok} onClose={() => setKind(null)} />}
    </Page>
  )
}
