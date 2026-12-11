import { useMemo, useState, type ReactNode } from 'react'
import { can } from '../../app/permissions'
import { AiBadge, AiSparkle, AiThinking } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Checkbox } from '../../components/ui/Choice'
import { Alert } from '../../components/ui/Feedback'
import { Select } from '../../components/ui/Input'
import { toast } from '../../components/ui/toastStore'
import type { RoleId } from '../../app/roles'
import { canManageHub } from '../../domain/access'
import { formatDate } from '../../domain/dates'
import { versionsOf, type IdeaRecord } from '../../domain/idea'
import type { IdeaHub } from '../../domain/types'
import { cx } from '../../lib/cx'
import { AGENTS, AGENT_BY_ID } from '../../services/ai/review/agents'
import { getProvider } from '../../services/ai/review/provider'
import type { AgentId, AuditEntry, ReviewRun, Severity } from '../../services/ai/review/types'
import { useReviewStore } from '../../store/reviewStore'
import { AgentCard, ScoreRing } from './AgentCard'
import { Scorecard } from './Scorecard'
import { REC_TONE } from './reviewUi'
import { useReviewRun } from './useReviewRun'

const REVIEWABLE = ['Submitted', 'Shortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested']
const SEV: Record<Severity, 'danger' | 'warning' | 'neutral'> = { High: 'danger', Medium: 'warning', Low: 'neutral' }

function List({ title, icon, items, empty, tone }: { title: string; icon: Parameters<typeof Icon>[0]['name']; items: ReactNode[]; empty: string; tone: string }) {
  return (
    <section className="rounded-lg border border-border bg-white p-3">
      <h4 className={cx('mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase', tone)}>
        <Icon name={icon} size={13} /> {title}
      </h4>
      {items.length ? <ul className="space-y-1.5 text-sm text-fg-secondary">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="text-xs text-fg-muted">{empty}</p>}
    </section>
  )
}

function SynthesisPanel({ run }: { run: ReviewRun }) {
  const s = run.synthesis
  if (!s) return null
  const label = (id: AgentId) => AGENT_BY_ID[id].name.replace(' Agent', '')
  return (
    <section aria-label="Synthesis" className="ih-ai-surface p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {s.overallScore ? <ScoreRing score={s.overallScore} size={76} /> : <span className="inline-flex size-[76px] items-center justify-center rounded-full border-4 border-gray-200 text-xs text-fg-muted">No score</span>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <AiBadge>Synthesis agent</AiBadge>
            <Badge tone={REC_TONE[s.recommendation]} dot>
              AI recommendation: {s.recommendation}
            </Badge>
            {run.recommendationOverride && (
              <Badge tone={REC_TONE[run.recommendationOverride.recommendation]} icon="user">
                Evaluator: {run.recommendationOverride.recommendation}
              </Badge>
            )}
          </div>
          <p className="mt-2 text-sm text-fg-secondary">{s.rationale}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <List title="Overall strengths" icon="checkCircle" tone="text-success-700" items={s.strengths} empty="No standout strengths yet." />
        <List title="Critical weaknesses" icon="alertCircle" tone="text-danger-700" items={s.weaknesses} empty="No critical weaknesses." />
        <List
          title="Conflicting agent opinions"
          icon="sort"
          tone="text-warning-700"
          items={s.conflicts.map((c) => (
            <span key={c.agents.join('-')}>
              <span className="font-medium text-fg">
                {label(c.agents[0])} vs {label(c.agents[1])}:
              </span>{' '}
              {c.text}
            </span>
          ))}
          empty="The agents broadly agree."
        />
        <List title="Missing information" icon="info" tone="text-info-700" items={s.missing} empty="Nothing important is missing." />
        <List
          title="Implementation risks"
          icon="alertTriangle"
          tone="text-warning-700"
          items={s.implementationRisks.map((r) => (
            <span key={r.text} className="flex items-start gap-2">
              <Badge size="sm" tone={SEV[r.severity]}>
                {r.severity}
              </Badge>
              {r.text}
            </span>
          ))}
          empty="No implementation risks flagged."
        />
        <List
          title="Recommended next steps"
          icon="arrowRight"
          tone="text-primary-700"
          items={s.nextSteps.map((n, i) => (
            <span key={n} className="flex gap-2">
              <span className="font-semibold text-primary-700 tabular">{i + 1}.</span>
              {n}
            </span>
          ))}
          empty="—"
        />
      </div>
    </section>
  )
}

const AUDIT_ICON: Record<AuditEntry['action'], Parameters<typeof Icon>[0]['name']> = {
  'run-started': 'zap',
  'run-completed': 'checkCircle',
  'agent-failed': 'alertCircle',
  'agent-retried': 'refresh',
  'score-override': 'pencil',
  'score-override-removed': 'x',
  'recommendation-override': 'flag',
  'recommendation-override-removed': 'x',
}

function AuditHistory({ ideaId, runs, selected, onSelect }: { ideaId: string; runs: ReviewRun[]; selected?: string; onSelect: (id: string) => void }) {
  const audit = useReviewStore((s) => s.audit)
  const entries = audit.filter((a) => a.ideaId === ideaId).sort((a, b) => b.at.localeCompare(a.at))
  return (
    <Card flush>
      <CardHeader divider title="Audit history" icon="history" description={`${runs.length} assessment${runs.length === 1 ? '' : 's'} · ${entries.length} events · append-only`} />
      {runs.length > 0 && (
        <div className="border-b border-border px-[var(--card-pad)] py-3">
          <p className="mb-2 text-xs font-medium text-fg-muted">Assessments</p>
          <ul className="space-y-1.5">
            {[...runs].reverse().map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => onSelect(r.id)} aria-current={r.id === selected ? 'true' : undefined} className={cx('flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm', r.id === selected ? 'bg-primary-25 ring-1 ring-primary-200' : 'hover:bg-gray-50')}>
                  <span className="font-mono text-2xs text-fg-subtle">{r.id}</span>
                  <span className="min-w-0 flex-1 truncate text-fg-secondary">
                    {formatDate(r.completedAt)} {r.completedAt.slice(11, 16)} · {r.triggeredBy} · v{r.ideaVersion}
                  </span>
                  <span className="font-semibold tabular">{r.synthesis?.overallScore ? r.synthesis.overallScore.toFixed(1) : '—'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {entries.length === 0 ? (
        <p className="px-[var(--card-pad)] py-6 text-sm text-fg-muted">No assessments yet.</p>
      ) : (
        <ol className="ih-scroll max-h-96 divide-y divide-border overflow-y-auto">
          {entries.map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-[var(--card-pad)] py-2.5">
              <span className={cx('mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full', e.action.includes('override') ? 'bg-primary-50 text-primary-600' : e.action === 'agent-failed' ? 'bg-danger-50 text-danger-600' : 'bg-ai-50 text-ai-600')}>
                <Icon name={AUDIT_ICON[e.action]} size={12} />
              </span>
              <span className="min-w-0 flex-1 text-sm text-fg-secondary">
                <span className="font-medium text-fg">{e.actor}</span> {e.detail}
                <span className="block text-2xs text-fg-subtle">
                  {formatDate(e.at)} {e.at.slice(11, 19)} · {e.runId}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

/**
 * AI Multi-Agent Review Board (S-11). Six specialist agents run in parallel, then a synthesis
 * agent and the scorecard. Everything AI is advisory; evaluators can override, and every run and
 * override is kept in the audit history.
 */
export function ReviewBoard({ idea, hub, all, role, actor }: { idea: IdeaRecord; hub?: IdeaHub; all: IdeaRecord[]; role: RoleId; actor: string }) {
  const runs = useReviewStore((s) => s.runs).filter((r) => r.ideaId === idea.id)
  const latest = runs.at(-1)
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined)
  const [simulateFailure, setSimulateFailure] = useState(false)
  const engine = useReviewRun(idea, hub, all, actor)
  const provider = useMemo(() => getProvider(), [])
  const version = versionsOf(idea).at(-1)!.no

  const selected = runs.find((r) => r.id === selectedId) ?? latest
  const showing = engine.phase === 'idle' || engine.phase === 'done' ? selected : undefined
  const eligible = REVIEWABLE.includes(idea.status)
  const canRun = can(role, 'agentReview.trigger') && eligible
  const canOverride = role === 'Evaluator' || role === 'Administrator' || Boolean(hub && canManageHub(hub, role, actor))
  const ctx = { idea, hub, all }
  const stale = latest && latest.ideaVersion < version

  const run = async (opts: Parameters<typeof engine.start>[0] = {}) => {
    const r = await engine.start(opts)
    if (r) {
      setSelectedId(r.id)
      toast(r.failed.length ? `Assessment finished; ${r.failed.length} agent${r.failed.length > 1 ? 's' : ''} failed.` : `Assessment complete: ${r.synthesis?.overallScore.toFixed(1)} / 5.`, r.failed.length ? 'danger' : 'ai')
    }
  }
  const retry = (agentId: AgentId) => {
    const base = showing ?? latest
    void run({ only: [agentId], keep: base?.assessments ?? [] })
  }

  const doneCount = AGENTS.filter((a) => engine.live[a.id].status === 'Done').length

  return (
    <div className="space-y-[var(--layout-gap)]">
      {/* Header */}
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">AI Multi-Agent Review Board</h2>
              <AiBadge>Advisory</AiBadge>
              {provider.simulated && (
                <Badge tone="neutral" icon="cpu">
                  {provider.label}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-fg-muted">Six specialist agents assess the idea in parallel; a synthesis agent combines their views into a recommendation and scorecard.</p>
            <p className="mt-1 text-xs text-fg-subtle">
              {latest ? `Last assessed ${formatDate(latest.completedAt)} by ${latest.triggeredBy} on version ${latest.ideaVersion}` : 'Not assessed yet'} · idea is at version {version}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
            <Button variant="ai" size="lg" loading={engine.running} disabled={!canRun || engine.running} onClick={() => run({ failAgent: simulateFailure ? 'technology' : undefined })} title={canRun ? undefined : eligible ? 'Your role cannot run assessments' : 'Only submitted and shortlisted ideas are assessed'}>
              {engine.running ? (engine.phase === 'synthesis' ? 'Synthesising…' : `Running agents · ${doneCount}/6`) : latest ? 'Re-run AI assessment' : 'Run AI assessment'}
            </Button>
            {!canRun && <p className="text-xs text-fg-muted">{eligible ? 'Moderators, evaluators and administrators can run assessments.' : 'Assessments run on submitted and shortlisted ideas.'}</p>}
            {canRun && provider.simulated && (
              <details className="text-xs text-fg-muted">
                <summary className="cursor-pointer">Prototype settings</summary>
                <div className="mt-2">
                  <Checkbox checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} label="Simulate a Technology agent timeout" description="Shows how a failed agent is retried." />
                </div>
              </details>
            )}
          </div>
        </div>
        <Alert tone="ai" className="mt-4" title="AI assessments are advisory">
          They help evaluators prepare. People score, decide and are accountable. {provider.simulated ? 'In this prototype the agents are simulated: rule-based reasoning over the idea, not a language model.' : ''}
        </Alert>
        {stale && !engine.running && <Alert tone="warning" className="mt-3">The idea has changed since the last assessment (v{latest!.ideaVersion} → v{version}). Re-run it to assess the current content.</Alert>}
      </Card>

      {/* Agents */}
      <div className="grid gap-[var(--layout-gap)] md:grid-cols-2 xl:grid-cols-3">
        {AGENTS.map((def) => {
          const live = engine.phase !== 'idle' && engine.phase !== 'done' ? engine.live[def.id] : engine.phase === 'done' && engine.live[def.id].status === 'Failed' && showing?.id === latest?.id ? engine.live[def.id] : undefined
          const result = engine.running ? engine.partial.find((p) => p.agentId === def.id) : showing?.assessments.find((a) => a.agentId === def.id)
          const failedInRun = !engine.running && showing?.failed.includes(def.id)
          return (
            <AgentCard
              key={def.id}
              def={def}
              live={live ?? (failedInRun ? { status: 'Failed', progress: 0, step: 'Failed', error: 'This agent did not complete in this run.' } : undefined)}
              result={result}
              ctx={ctx}
              onRetry={canRun && !engine.running && showing?.id === latest?.id ? () => retry(def.id) : undefined}
            />
          )
        })}
      </div>

      {engine.phase === 'synthesis' && (
        <div className="ih-ai-surface flex items-center gap-3 p-4">
          <AiThinking label="Synthesising" />
          <span className="text-sm text-ai-800">The synthesis agent is combining six assessments, looking for conflicts and gaps…</span>
        </div>
      )}

      {showing && (
        <>
          {showing.id !== latest?.id && (
            <Alert tone="info" title={`Viewing an earlier assessment (${showing.id})`} action={<Button size="sm" variant="secondary" onClick={() => setSelectedId(latest?.id)}>Back to the latest</Button>}>
              Version {showing.ideaVersion} of the idea, {formatDate(showing.completedAt)}.
            </Alert>
          )}
          <SynthesisPanel run={showing} />
          <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_380px]">
            <Scorecard run={showing} canOverride={canOverride && showing.id === latest?.id} actor={actor} readOnlyReason={showing.id !== latest?.id ? 'Earlier assessments are read-only.' : undefined} />
            <AuditHistory ideaId={idea.id} runs={runs} selected={showing.id} onSelect={setSelectedId} />
          </div>
        </>
      )}

      {!showing && !engine.running && (
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          <AiSparkle size={14} /> Run the assessment to see the synthesis, scorecard and audit history.
        </div>
      )}
      {runs.length > 1 && showing && (
        <div className="flex items-center gap-2 text-xs text-fg-muted lg:hidden">
          <Select size="sm" aria-label="Choose an assessment" value={showing.id} onChange={(e) => setSelectedId(e.target.value)} options={runs.map((r) => ({ value: r.id, label: `${r.id} · ${formatDate(r.completedAt)}` }))} />
        </div>
      )}
    </div>
  )
}
