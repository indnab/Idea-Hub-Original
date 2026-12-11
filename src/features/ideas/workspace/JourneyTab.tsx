import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { canOpen } from '../../../app/navigation'
import { AiBadge, AiSparkle } from '../../../components/ai/AiMark'
import { Icon, type IconName } from '../../../components/icons/Icon'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { ProgressBar } from '../../../components/ui/Feedback'
import { benefitRow, formatKpi } from '../../../domain/benefits'
import { formatDate } from '../../../domain/dates'
import { DECISION_LABEL } from '../../../domain/decision'
import { FIELD_LABEL, IDEA_STATUS_LABEL, versionsOf, type IdeaField } from '../../../domain/idea'
import { formatCr } from '../../../domain/format'
import { reached } from '../../../domain/metrics'
import { tally } from '../../../domain/voting'
import { cx } from '../../../lib/cx'
import { useBenefitStore } from '../../../store/benefitStore'
import { useAllDemands, useIdeaDecisions } from '../../../store/decisionStore'
import { useEvaluationStore } from '../../../store/evaluationStore'
import { useReviewStore } from '../../../store/reviewStore'
import { useVoteStore } from '../../../store/voteStore'
import { DEMAND_STATUS_TONE, PRIORITY_TONE } from '../../demand/decisionUi'
import { scoreTone } from '../../review/reviewUi'
import type { useIdeaWorkspace } from './useIdeaWorkspace'

type State = 'done' | 'current' | 'upcoming' | 'stopped'

function Stage({ n, title, icon, state, date, who, children, link }: { n: number; title: string; icon: IconName; state: State; date?: string; who?: string; children?: ReactNode; link?: { label: string; onClick: () => void } }) {
  return (
    <li className="relative flex gap-4 pb-8 last:pb-0" data-stage={n} data-state={state}>
      <span
        className={cx(
          'relative z-[1] inline-flex size-9 shrink-0 items-center justify-center rounded-full ring-4 ring-white',
          state === 'done' && 'bg-success-600 text-white',
          state === 'current' && 'bg-primary-600 text-white',
          state === 'upcoming' && 'bg-gray-100 text-fg-subtle',
          state === 'stopped' && 'bg-gray-300 text-white',
        )}
        aria-hidden
      >
        {state === 'done' ? <Icon name="check" size={16} /> : <Icon name={icon} size={16} />}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className={cx('text-sm font-semibold', state === 'upcoming' ? 'text-fg-subtle' : 'text-fg')}>
            {n}. {title}
          </h3>
          {state === 'current' && (
            <Badge tone="primary" size="sm" dot>
              Now
            </Badge>
          )}
          {(date || who) && (
            <span className="text-xs text-fg-muted">
              {date ? formatDate(date) : ''}
              {date && who ? ' · ' : ''}
              {who}
            </span>
          )}
          {link && state !== 'upcoming' && (
            <Button size="sm" variant="ghost" iconRight="arrowRight" className="ml-auto" onClick={link.onClick}>
              {link.label}
            </Button>
          )}
        </div>
        {children && <div className="mt-2 text-sm text-fg-secondary">{children}</div>}
      </div>
    </li>
  )
}

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <span className="inline-flex flex-col rounded-lg border border-border bg-white px-3 py-1.5">
      <span className="text-2xs text-fg-muted">{label}</span>
      <span className={cx('text-sm font-semibold tabular', tone)}>{value}</span>
    </span>
  )
}

/**
 * The idea's journey on one page: from the employee's own words to validated business value.
 * Every stage reads the same records the modules use and links to them.
 */
export function JourneyTab({ w }: { w: ReturnType<typeof useIdeaWorkspace> }) {
  const idea = w.idea!
  const navigate = useNavigate()
  const role = w.role
  const runs = useReviewStore((s) => s.runs)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const votes = useVoteStore((s) => s.votes)
  const entries = useBenefitStore((s) => s.entries)
  const decisions = useIdeaDecisions(idea.id)
  const demand = useAllDemands().find((d) => d.ideaId === idea.id)
  const run = useMemo(() => runs.filter((r) => r.ideaId === idea.id && r.synthesis).at(-1), [runs, idea.id])
  const evs = evaluations.filter((e) => e.ideaId === idea.id && e.status === 'Completed')
  const decision = decisions.at(-1)
  const benefits = benefitRow(idea, demand, entries)
  const versions = versionsOf(idea)
  const firstWords = idea.conversation.find((m) => m.from === 'user')?.blocks.find((b) => b.kind === 'text')
  const conversation = idea.conversation
    .map((m) => ({ id: m.id, from: m.from, text: m.blocks.map((b) => (b.kind === 'text' || b.kind === 'summary' ? b.text : '')).filter(Boolean).join(' ') }))
    .filter((m) => m.text)
  const aiFields = (Object.keys(idea.origin) as IdeaField[]).filter((f) => idea.origin[f] === 'ai')
  const editedFields = (Object.keys(idea.origin) as IdeaField[]).filter((f) => idea.origin[f] === 'edited')
  const t = tally(idea, votes)
  const when = (re: RegExp) => idea.activity?.find((a) => re.test(a.text))
  const shortlisted = when(/shortlisted/)
  const evalStart = when(/started evaluation|assigned \d+ evaluators/)
  const seeScores = canOpen(role, 'evaluations') || canOpen(role, 'demand')
  const seeAdvice = canOpen(role, 'demand')
  const closed = ['Rejected', 'NotShortlisted', 'Withdrawn', 'Merged'].includes(idea.status)

  const state = (done: boolean, now: boolean): State => (done ? 'done' : now ? 'current' : closed ? 'stopped' : 'upcoming')
  const submitted = reached(idea, 'submitted')
  const isShort = reached(idea, 'shortlisted')
  const evaluatedDone = reached(idea, 'evaluation') && !['InEvaluation'].includes(idea.status) && idea.status !== 'Shortlisted'
  const approved = reached(idea, 'approved')
  const delivering = reached(idea, 'implementation')

  return (
    <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <ol aria-label="Idea journey" className="relative before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-0.5 before:bg-border">
          <Stage n={1} title="An employee’s business problem" icon="message" state="done" date={idea.createdAt} who={idea.author} link={idea.status === 'Draft' && w.canEdit ? { label: 'Continue in builder', onClick: () => navigate(`/ideas/${idea.id}/build`) } : undefined}>
            <blockquote className="rounded-lg border-l-2 border-primary-300 bg-gray-50 px-3 py-2 italic">“{firstWords?.kind === 'text' ? firstWords.text : idea.problem}”</blockquote>
            {conversation.length > 1 && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-medium text-ai-700">Show the AI conversation ({conversation.length} messages)</summary>
                <ol className="mt-2 space-y-1.5" aria-label="Idea Builder conversation">
                  {conversation.map((m) => (
                    <li key={m.id} className={cx('rounded-lg px-3 py-1.5', m.from === 'ai' ? 'bg-ai-25 text-fg-secondary' : 'bg-gray-50 text-fg')}>
                      <span className="font-semibold">{m.from === 'ai' ? 'AI Idea Assistant' : idea.author}: </span>
                      {m.text}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </Stage>

          <Stage n={2} title="Structured into an idea with AI" icon="sparkles" state={state(submitted, idea.status === 'Draft')} date={idea.submittedAt} who={idea.author} link={{ label: 'Idea', onClick: () => navigate(`/ideas/${idea.id}`) }}>
            <p>{idea.rootCause ? `Root cause: ${idea.rootCause}` : idea.problem}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Stat label="Versions" value={versions.length} />
              <Stat label="AI-drafted fields" value={aiFields.length} />
              <Stat label="Edited by people" value={editedFields.length} />
              {idea.impact && <Stat label="AI value estimate" value={`₹${idea.impact.lowCr}–${idea.impact.highCr} Cr / yr`} />}
              <Stat label="Contributors" value={idea.contributors.length} />
            </div>
            {editedFields.length > 0 && <p className="mt-2 text-xs text-fg-muted">People changed the AI draft of: {editedFields.map((f) => FIELD_LABEL[f].toLowerCase()).join(', ')}.</p>}
          </Stage>

          <Stage n={3} title="Community vote and shortlist" icon="vote" state={state(isShort, idea.status === 'Submitted')} date={shortlisted?.at} who={shortlisted?.actor} link={canOpen(role, 'voting') ? { label: 'Voting', onClick: () => navigate('/voting?tab=results') } : undefined}>
            {isShort ? <p>Shortlisted for evaluation with {t.count} votes (average {t.average.toFixed(1)}★).</p> : idea.status === 'NotShortlisted' ? <p>Not shortlisted.</p> : <p>Open for votes in {w.hub?.title}.</p>}
          </Stage>

          <Stage n={4} title="Multi-Agent Review Board" icon="bot" state={state(Boolean(run), idea.status === 'Shortlisted')} date={run?.completedAt} who={run?.triggeredBy} link={run ? { label: 'Review Board', onClick: () => navigate(`/ideas/${idea.id}?tab=review`) } : undefined}>
            {run?.synthesis ? (
              <>
                <p className="flex flex-wrap items-center gap-2">
                  <AiBadge>Advisory</AiBadge> Overall <span className={cx('font-semibold tabular', scoreTone(run.synthesis.overallScore))}>{run.synthesis.overallScore.toFixed(1)} / 5</span> · {run.recommendationOverride?.recommendation ?? run.synthesis.recommendation}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {run.assessments.map((a) => (
                    <Stat key={a.agentId} label={a.agentId.charAt(0).toUpperCase() + a.agentId.slice(1)} value={a.score.toFixed(1)} tone={scoreTone(a.score)} />
                  ))}
                </div>
                {Object.keys(run.overrides).length > 0 && <p className="mt-2 text-xs text-fg-muted">{Object.keys(run.overrides).length} AI score{Object.keys(run.overrides).length > 1 ? 's' : ''} overridden by people.</p>}
              </>
            ) : (
              <p className="text-fg-muted">Six agents (strategy, finance, technology, operations, risk, customer) assess the idea before human evaluation.</p>
            )}
          </Stage>

          <Stage n={5} title="Human evaluation" icon="clipboardCheck" state={state(evaluatedDone, idea.status === 'InEvaluation')} date={evs.at(-1)?.submittedAt ?? evalStart?.at} who={evs.length ? `${evs.length} evaluator${evs.length > 1 ? 's' : ''}` : undefined} link={canOpen(role, 'evaluations') ? { label: 'Evaluations', onClick: () => navigate(`/evaluations/${idea.id}`) } : undefined}>
            {idea.netScore !== undefined && evaluatedDone ? (
              <>
                <p>
                  Net score <span className={cx('font-semibold tabular', scoreTone(idea.netScore))}>{idea.netScore.toFixed(1)} / 5</span> on the IdeaHub’s weighted criteria{evs.length ? `, from ${evs.length} submitted evaluations` : ''}.
                </p>
                {seeScores && evs.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs">
                    {evs.map((e) => (
                      <li key={e.id}>
                        <span className="font-medium text-fg">{e.evaluator}</span> <span className={cx('font-semibold tabular', scoreTone(e.weightedScore ?? 0))}>{e.weightedScore?.toFixed(2)}</span> · {e.overallComment}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-fg-muted">Evaluators score each weighted criterion, with AI suggestions they can accept or override.</p>
            )}
          </Stage>

          <Stage n={6} title="Business decision" icon="briefcase" state={state(Boolean(decision) && decision!.kind !== 'RequestInfo', idea.status === 'ForDecision' || idea.status === 'MoreInfoRequested')} date={decision?.at} who={decision?.by} link={canOpen(role, 'demand') ? { label: 'Decision pack', onClick: () => navigate(`/demand/${idea.id}`) } : undefined}>
            {decision ? (
              <>
                <p className="flex flex-wrap items-center gap-2">
                  <Badge tone={decision.kind === 'Accept' ? 'success' : decision.kind === 'Reject' ? 'danger' : 'neutral'} size="sm">
                    {DECISION_LABEL[decision.kind]}
                  </Badge>
                  “{decision.rationale}”
                </p>
                {seeAdvice && decision.aiRecommendation && (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-ai-700">
                    <AiSparkle size={11} /> AI advised {DECISION_LABEL[decision.aiRecommendation]}; {decision.aiRecommendation === decision.kind ? 'the Decision Maker agreed' : 'the Decision Maker decided otherwise'}.
                  </p>
                )}
              </>
            ) : (
              <p className="text-fg-muted">A Business Decision Maker accepts, rejects, parks or merges the idea, with a written rationale.</p>
            )}
          </Stage>

          <Stage n={7} title="Approved business initiative" icon="layers" state={state(Boolean(demand), approved && !demand)} date={demand?.createdAt} who={demand?.sponsor ? `Sponsor ${demand.sponsor}` : undefined} link={demand && canOpen(role, 'portfolio') ? { label: 'Portfolio', onClick: () => navigate(`/portfolio?idea=${idea.id}`) } : undefined}>
            {demand ? (
              <>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-fg">{demand.id}</span> {demand.title}
                  <Badge tone={DEMAND_STATUS_TONE[demand.status]} size="sm" dot>
                    {demand.status}
                  </Badge>
                  <Badge tone={PRIORITY_TONE[demand.priority]} size="sm">
                    {demand.priority}
                  </Badge>
                </p>
                <p className="mt-1 text-xs text-fg-muted">
                  {demand.phases.map((p) => p.name).join(' → ')} · {formatDate(demand.phases[0].start)} to {formatDate(demand.phases.at(-1)!.end)}
                </p>
              </>
            ) : approved ? (
              <p>Accepted and eligible for demand creation.</p>
            ) : (
              <p className="text-fg-muted">The accepted idea becomes a demand record with a business case, sponsor, priority and plan.</p>
            )}
          </Stage>

          <Stage n={8} title="Measurable business value" icon="rupee" state={state(idea.status === 'Implemented' && benefits.realization > 0, delivering && idea.status !== 'Implemented')} date={benefits.lastUpdate} link={canOpen(role, 'portfolio') && delivering ? { label: 'Benefits', onClick: () => navigate(`/portfolio?tab=benefits&idea=${idea.id}`) } : undefined}>
            {delivering ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Stat label="Business case" value={`${formatCr(benefits.expectedCr)} / yr`} />
                  <Stat label="Realised" value={`${formatCr(benefits.actualCr)} / yr`} tone="text-success-700" />
                  <Stat label="Realisation" value={`${Math.round(benefits.realization * 100)}%`} />
                  <Stat label={benefits.kpi.name} value={`${formatKpi(benefits.kpi.baseline, benefits.kpi.unit)} → ${formatKpi(benefits.actualKpi, benefits.kpi.unit)}`} />
                </div>
                <ProgressBar className="mt-3" value={Math.min(100, benefits.realization * 100)} size="sm" tone={benefits.status === 'Behind' ? 'danger' : benefits.status === 'At risk' ? 'warning' : 'success'} label={`${benefits.status} · target ${formatKpi(benefits.kpi.target, benefits.kpi.unit)}`} />
              </>
            ) : (
              <p className="text-fg-muted">Delivered value is tracked monthly against the approved business case and its KPI.</p>
            )}
          </Stage>
        </ol>
      </Card>

      <div className="space-y-[var(--layout-gap)]">
        <Card>
          <p className="text-xs text-fg-muted">Where it is now</p>
          <p className="mt-1 text-lg font-semibold">{IDEA_STATUS_LABEL[idea.status]}</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">From problem to today</dt>
              <dd className="tabular">{Math.max(0, Math.round((Date.parse(`${(idea.statusSince ?? idea.updatedAt).slice(0, 10)}T00:00:00Z`) - Date.parse(`${idea.createdAt.slice(0, 10)}T00:00:00Z`)) / 86_400_000))} days</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">People involved</dt>
              <dd className="tabular">{new Set([idea.author, ...idea.contributors.map((c) => c.name), ...evs.map((e) => e.evaluator), ...(decision ? [decision.by] : [])]).size}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">AI assists recorded</dt>
              <dd className="tabular">{(idea.activity ?? []).filter((a) => a.kind === 'ai').length + versions.filter((v) => v.aiAssisted).length + (run ? 1 : 0)}</dd>
            </div>
            {delivering && (
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Value delivered</dt>
                <dd className="font-semibold text-success-700 tabular">{formatCr(benefits.actualCr)} / yr</dd>
              </div>
            )}
          </dl>
        </Card>
        {benefits.entries.length > 0 && (
          <Card>
            <p className="mb-2 text-sm font-semibold">Validated value by month</p>
            <ul className="space-y-1.5 text-xs" aria-label="Benefit entries">
              {benefits.entries.map((e) => (
                <li key={e.id} className="grid grid-cols-[64px_minmax(0,1fr)_60px] items-center gap-2">
                  <span className="text-fg-muted tabular">{formatDate(e.at).replace(/^\d+ /, '')}</span>
                  <span className="h-2 rounded-full bg-success-100">
                    <span className="block h-2 rounded-full bg-success-500" style={{ width: `${Math.min(100, (e.actualSavingsCr / Math.max(0.01, benefits.expectedCr)) * 100)}%` }} />
                  </span>
                  <span className="text-right tabular">{formatCr(e.actualSavingsCr)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <p className="px-1 text-2xs text-fg-subtle">AI output is advisory. Every status change on this page was made by a person, and each one is recorded in the idea’s activity and the audit trails.</p>
      </div>
    </div>
  )
}
