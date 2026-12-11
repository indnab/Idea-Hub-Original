import { useMemo, useState } from 'react'
import { AiBadge, AiSparkle } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Checkbox } from '../../components/ui/Choice'
import { Alert } from '../../components/ui/Feedback'
import { Input, Textarea } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { toast } from '../../components/ui/toastStore'
import { APP_TODAY, formatDate } from '../../domain/dates'
import { netScore, suggestionsFor, validate, weighted, type Evaluation } from '../../domain/evaluation'
import type { IdeaRecord } from '../../domain/idea'
import type { IdeaHub } from '../../domain/types'
import { cx } from '../../lib/cx'
import { AGENTS, AGENT_BY_ID, SIMULATED_ANALYSIS } from '../../services/ai/review/agents'
import { buildScorecard, synthesise } from '../../services/ai/review/synthesis'
import { useEvaluationStore } from '../../store/evaluationStore'
import { useReviewStore } from '../../store/reviewStore'
import { REC_TONE, scoreTone } from '../review/reviewUi'

const LABEL = ['', 'Poor', 'Weak', 'Fair', 'Good', 'Excellent']

/** AI Evaluation Brief: from the latest Review Board run, or a fresh (unsaved) simulated assessment. */
function useBrief(idea: IdeaRecord, hub: IdeaHub | undefined, all: IdeaRecord[]) {
  const run = useReviewStore((s) => s.runs.filter((r) => r.ideaId === idea.id).at(-1))
  return useMemo(() => {
    if (run && run.synthesis) return { source: 'review' as const, run, assessments: run.assessments, synthesis: run.synthesis, scorecard: run.scorecard }
    const ctx = { idea, hub, all }
    const assessments = AGENTS.map((a) => ({ agentId: a.id, agentVersion: a.version, durationMs: 0, ...SIMULATED_ANALYSIS[a.id](ctx) }))
    return { source: 'fresh' as const, run: undefined, assessments, synthesis: synthesise(assessments, [], ctx), scorecard: buildScorecard(assessments, ctx) }
  }, [run, idea, hub, all])
}

export function EvaluationForm({ evaluation, idea, hub, all, actor, onOpenReview }: { evaluation: Evaluation; idea: IdeaRecord; hub?: IdeaHub; all: IdeaRecord[]; actor: string; onOpenReview: () => void }) {
  const save = useEvaluationStore((s) => s.save)
  const submit = useEvaluationStore((s) => s.submit)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const others = useMemo(() => evaluations.filter((x) => x.ideaId === idea.id && x.id !== evaluation.id), [evaluations, idea.id, evaluation.id])
  const [e, setE] = useState<Evaluation>(evaluation)
  const [dirty, setDirty] = useState(false)
  const [tried, setTried] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const brief = useBrief(idea, hub, all)
  const suggestions = useMemo(() => suggestionsFor(e.criteria, brief.scorecard, brief.source), [e.criteria, brief])
  const problems = validate(e, suggestions)
  const score = weighted(e.criteria, e.entries)
  const scored = e.criteria.filter((c) => e.entries[c.id]?.score !== undefined).length
  const locked = e.status === 'Completed'
  const totalWeight = e.criteria.reduce((n, c) => n + c.weight, 0)

  const setEntry = (id: string, patch: Partial<Evaluation['entries'][string]>) => {
    setE((x) => ({ ...x, entries: { ...x.entries, [id]: { ...{ comment: '' }, ...x.entries[id], ...patch } } }))
    setDirty(true)
  }
  const onSave = () => {
    save(e)
    setE((x) => ({ ...x, status: 'InProgress', startedAt: x.startedAt ?? APP_TODAY }))
    setDirty(false)
    toast('Draft saved. The evaluation is in progress.', 'success')
  }
  const onSubmit = () => {
    const withAi: Evaluation = { ...e, entries: Object.fromEntries(Object.entries(e.entries).map(([k, v]) => [k, { ...v, aiSuggestion: suggestions[k]?.score }])) }
    const r = submit(withAi, actor)
    setE({ ...withAi, status: 'Completed', weightedScore: score ?? undefined })
    setConfirm(false)
    setDirty(false)
    toast(r.movedToDecision ? `Evaluation submitted. Enough evaluations are in: the idea moved to For decision (net score ${r.net?.toFixed(1)}).` : 'Evaluation submitted.', 'success')
  }

  const completedOthers = others.filter((o) => o.status === 'Completed')
  const net = netScore([...others, ...(locked ? [{ ...e, status: 'Completed' as const, weightedScore: e.weightedScore ?? score ?? undefined }] : [])])

  return (
    <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_400px]">
      {/* Scoring */}
      <div className="min-w-0 space-y-[var(--layout-gap)]">
        <Card flush className="overflow-hidden">
          <CardHeader
            divider
            title="Your evaluation"
            icon="clipboardCheck"
            description={`${e.criteria.length} weighted criteria from the IdeaHub · due ${formatDate(e.due)}`}
            actions={<Badge tone={locked ? 'success' : e.status === 'InProgress' ? 'warning' : 'neutral'} dot>{locked ? `Submitted ${formatDate(e.submittedAt ?? '')}` : e.status === 'InProgress' ? 'In progress' : 'Assigned'}</Badge>}
          />
          {locked && <Alert tone="success" className="m-[var(--card-pad)] mb-0" title="Submitted and locked">A moderator can reopen it once, with a reason, before the decision (BR-EVL-05).</Alert>}
          <ul className="divide-y divide-border">
            {e.criteria.map((c) => {
              const en = e.entries[c.id]
              const ai = suggestions[c.id]
              const diff = ai && en?.score !== undefined ? en.score - ai.score : 0
              const problem = tried ? problems.find((p) => p.criterionId === c.id) : undefined
              return (
                <li key={c.id} className={cx('p-[var(--card-pad)]', problem && 'bg-danger-50/40')}>
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold text-fg">
                        {c.name} <span className="rounded bg-gray-100 px-1.5 text-2xs font-semibold text-fg-secondary tabular">{c.weight}%</span>
                      </p>
                      {ai ? (
                        <div className="mt-1.5 flex items-start gap-2 rounded-md bg-ai-25 px-2.5 py-1.5 text-xs text-fg-secondary">
                          <AiSparkle size={12} className="mt-0.5" />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-ai-800">AI suggests {ai.score}</span> · {ai.rationale}
                          </span>
                          {!locked && en?.score !== ai.score && (
                            <button type="button" onClick={() => setEntry(c.id, { score: ai.score })} className="shrink-0 font-medium text-ai-700 hover:underline">
                              Use
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs text-fg-subtle">No AI suggestion for this criterion.</p>
                      )}
                    </div>
                    <div className="shrink-0">
                      <div role="radiogroup" aria-label={`${c.name} score`} className="inline-flex rounded-lg border border-border p-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={en?.score === n}
                            aria-label={`${n}: ${LABEL[n]}`}
                            disabled={locked}
                            onClick={() => setEntry(c.id, { score: n })}
                            className={cx('size-9 rounded-md text-sm font-semibold tabular transition-colors disabled:cursor-default', en?.score === n ? 'bg-primary-600 text-white' : ai?.score === n ? 'bg-ai-50 text-ai-700' : 'text-fg-secondary hover:bg-gray-50')}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-right text-2xs text-fg-muted">{en?.score ? LABEL[en.score] : 'Not scored'}</p>
                    </div>
                  </div>
                  {ai && en?.score !== undefined && diff !== 0 && (
                    <p className="mt-2 inline-flex items-center gap-1 text-xs text-primary-700">
                      <Icon name="pencil" size={12} /> You override the AI ({ai.score} → {en.score})
                    </p>
                  )}
                  <Input
                    size="sm"
                    className="mt-2"
                    aria-label={`${c.name} comment`}
                    placeholder={en?.score !== undefined && en.score <= 2 ? 'Required: why is the score low?' : ai && Math.abs(diff) >= 2 ? 'Required: why do you differ from the AI?' : 'Comment (optional)'}
                    disabled={locked}
                    invalid={Boolean(problem && problem.message !== `Score “${c.name}”`)}
                    value={en?.comment ?? ''}
                    onChange={(ev) => setEntry(c.id, { comment: ev.target.value })}
                  />
                  {problem && <p className="mt-1 text-xs text-danger-700">{problem.message}</p>}
                </li>
              )
            })}
          </ul>
          <div className="space-y-3 border-t border-border p-[var(--card-pad)]">
            <label className="block text-sm font-medium text-fg-secondary" htmlFor="overall">
              Overall comment <span className="text-danger-600">*</span>
            </label>
            <Textarea id="overall" rows={3} disabled={locked} invalid={tried && e.overallComment.trim().length < 20} value={e.overallComment} onChange={(ev) => (setE((x) => ({ ...x, overallComment: ev.target.value })), setDirty(true))} placeholder="Your overall view: strengths, concerns and what would raise the score." />
            <Checkbox disabled={locked} checked={e.conflictDeclared} onChange={(ev) => (setE((x) => ({ ...x, conflictDeclared: ev.target.checked })), setDirty(true))} label="I have no conflict of interest with this idea" description="I am not its author or a contributor, and I do not manage the ideator (BR-EVL-06)." />
          </div>
        </Card>

        {locked && (
          <Card>
            <CardHeader title="Other evaluators" icon="users" description="Visible now that you have submitted (BR-EVL-07)." />
            {others.length === 0 ? (
              <p className="text-sm text-fg-muted">You are the only evaluator.</p>
            ) : (
              <ul className="space-y-2">
                {others.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 text-sm">
                    <Avatar name={o.evaluator} size="sm" />
                    <span className="flex-1">{o.evaluator}</span>
                    {o.status === 'Completed' ? <span className={cx('font-semibold tabular', scoreTone(o.weightedScore ?? 0))}>{o.weightedScore?.toFixed(2)}</span> : <Badge size="sm">{o.status === 'InProgress' ? 'In progress' : 'Not started'}</Badge>}
                  </li>
                ))}
              </ul>
            )}
            {net !== undefined && (
              <p className="mt-3 border-t border-border pt-3 text-sm">
                Net score from {completedOthers.length + 1} evaluation{completedOthers.length ? 's' : ''}: <span className={cx('font-semibold tabular', scoreTone(net))}>{net.toFixed(1)}</span>
              </p>
            )}
          </Card>
        )}
      </div>

      {/* Sticky summary + AI brief */}
      <div className="min-w-0 space-y-[var(--layout-gap)] xl:sticky xl:top-[calc(var(--layout-topbar-h)+16px)] xl:self-start">
        <Card>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-fg-muted">Weighted score</p>
              <p className={cx('text-4xl font-semibold tracking-tight tabular', score === null ? 'text-fg-subtle' : scoreTone(score))} aria-live="polite">
                {score === null ? '—' : score.toFixed(2)}
              </p>
            </div>
            <p className="text-right text-xs text-fg-muted">
              {scored} of {e.criteria.length} scored
              <span className="block">weights total {totalWeight}%</span>
            </p>
          </div>
          <p className="mt-2 text-2xs text-fg-subtle">Σ(score × weight) ÷ 100, updated as you score.</p>
          {!locked && (
            <>
              {tried && problems.length > 0 && (
                <Alert tone="danger" className="mt-3" title={`${problems.length} thing${problems.length > 1 ? 's' : ''} to fix before submitting`}>
                  <ul className="list-disc pl-4">
                    {problems.slice(0, 6).map((p) => (
                      <li key={p.message}>{p.message}</li>
                    ))}
                  </ul>
                </Alert>
              )}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row xl:flex-col">
                <Button variant="secondary" icon="download" disabled={!dirty} onClick={onSave}>
                  Save draft
                </Button>
                <Button variant="primary" icon="send" onClick={() => (setTried(true), problems.length === 0 && setConfirm(true))}>
                  Submit evaluation
                </Button>
              </div>
            </>
          )}
        </Card>

        <section aria-label="AI Evaluation Brief" className="ih-ai-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <AiBadge>AI Evaluation Brief · advisory</AiBadge>
            <Button size="sm" variant="ai-soft" icon={null} iconRight="arrowRight" onClick={onOpenReview}>
              Review Board
            </Button>
          </div>
          <p className="mt-2 text-xs text-fg-muted">{brief.source === 'review' ? `From the Review Board run of ${formatDate(brief.run!.completedAt)} (${brief.run!.id}).` : 'No Review Board run yet: this is a fresh simulated assessment and is not saved.'}</p>
          <div className="mt-3 flex items-center gap-2">
            <Badge tone={REC_TONE[brief.synthesis.recommendation]} dot>
              {brief.synthesis.recommendation}
            </Badge>
            <span className="text-sm font-semibold tabular">{brief.synthesis.overallScore.toFixed(1)} / 5</span>
          </div>
          <p className="mt-2 text-sm text-fg-secondary">{brief.synthesis.rationale}</p>
          <ul className="mt-3 space-y-2">
            {brief.assessments.map((a) => (
              <li key={a.agentId} className="flex items-start gap-2 text-xs">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-ai-600 ring-1 ring-ai-100">
                  <Icon name={AGENT_BY_ID[a.agentId].icon} size={12} />
                </span>
                <span className="min-w-0 flex-1 text-fg-secondary">
                  <span className="font-semibold text-fg">{AGENT_BY_ID[a.agentId].name.replace(' Agent', '')}</span> {a.summary}
                </span>
                <span className={cx('font-semibold tabular', scoreTone(a.score))}>{a.score.toFixed(1)}</span>
              </li>
            ))}
          </ul>
          {brief.synthesis.weaknesses.length + brief.synthesis.missing.length > 0 && (
            <div className="mt-3 border-t border-ai-100 pt-3">
              <p className="mb-1 text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Probe in your evaluation</p>
              <ul className="list-disc space-y-0.5 pl-4 text-xs text-fg-secondary">
                {[...brief.synthesis.weaknesses, ...brief.synthesis.missing.map((m) => `Missing: ${m}`)].slice(0, 4).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-2xs text-fg-subtle">Simulated AI. Suggestions are rounded to whole scores; you decide every score.</p>
        </section>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        size="sm"
        title="Submit your evaluation?"
        description="It will be locked. Other evaluators' scores become visible to you once you submit."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Keep editing
            </Button>
            <Button variant="primary" icon="send" onClick={onSubmit}>
              Submit
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Weighted score <span className={cx('font-semibold tabular', scoreTone(score ?? 0))}>{score?.toFixed(2)}</span> across {e.criteria.length} criteria.
        </p>
        <p className="mt-1 text-xs text-fg-muted">
          You overrode {e.criteria.filter((c) => suggestions[c.id] && e.entries[c.id]?.score !== suggestions[c.id]!.score).length} AI suggestion{e.criteria.filter((c) => suggestions[c.id] && e.entries[c.id]?.score !== suggestions[c.id]!.score).length === 1 ? '' : 's'}.
        </p>
      </Modal>
    </div>
  )
}
