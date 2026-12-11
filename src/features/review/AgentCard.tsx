import { useState } from 'react'
import { Icon } from '../../components/icons/Icon'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { cx } from '../../lib/cx'
import type { ReviewContext } from '../../services/ai/review/agents'
import { buildAgentPrompt } from '../../services/ai/review/provider'
import type { AgentAssessment, AgentDefinition, AgentStatus, Severity } from '../../services/ai/review/types'
import type { LiveAgent } from './useReviewRun'

const SEV: Record<Severity, 'danger' | 'warning' | 'neutral'> = { High: 'danger', Medium: 'warning', Low: 'neutral' }

/** Circular 1–5 score. */
export function ScoreRing({ score, size = 56 }: { score: number; size?: number }) {
  const r = size / 2 - 5
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, (score - 1) / 4))
  const color = score >= 4 ? '#12b76a' : score >= 3 ? '#f79009' : '#f04438'
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`Score ${score.toFixed(1)} out of 5`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef1f6" strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 600ms ease' }} />
      </svg>
      <span className="absolute text-base font-semibold tabular">{score.toFixed(1)}</span>
    </span>
  )
}

export function Confidence({ value }: { value: number }) {
  const label = value >= 0.8 ? 'High' : value >= 0.6 ? 'Medium' : 'Low'
  return (
    <span className="inline-flex items-center gap-2 text-xs text-fg-muted" title={`Confidence ${Math.round(value * 100)}%`}>
      Confidence
      <span className="flex gap-0.5" aria-hidden>
        {[0.2, 0.4, 0.6, 0.8, 0.95].map((t) => (
          <span key={t} className={cx('h-2.5 w-1.5 rounded-sm', value >= t ? 'bg-ai-500' : 'bg-gray-200')} />
        ))}
      </span>
      <span className="font-medium text-fg-secondary">
        {label} · {Math.round(value * 100)}%
      </span>
    </span>
  )
}

const STATUS_TONE: Record<AgentStatus, 'neutral' | 'info' | 'ai' | 'success' | 'danger'> = { Idle: 'neutral', Queued: 'neutral', Running: 'ai', Done: 'success', Failed: 'danger' }

export function AgentCard({ def, live, result, ctx, onRetry }: { def: AgentDefinition; live?: LiveAgent; result?: AgentAssessment; ctx: ReviewContext; onRetry?: () => void }) {
  const [open, setOpen] = useState(false)
  const [prompt, setPrompt] = useState(false)
  const status: AgentStatus = live && live.status !== 'Idle' ? live.status : result ? 'Done' : 'Idle'
  const running = status === 'Running' || status === 'Queued'

  return (
    <article
      aria-label={def.name}
      className={cx(
        'flex flex-col rounded-[var(--card-radius)] border bg-white p-4 transition-all duration-300',
        running ? 'border-ai-300 shadow-[var(--shadow-ai)]' : status === 'Failed' ? 'border-danger-100' : 'border-border shadow-xs',
      )}
    >
      <header className="flex items-start gap-3">
        <span className={cx('relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl', running ? 'bg-ai-600 text-white' : status === 'Done' ? 'bg-ai-50 text-ai-700' : 'bg-gray-100 text-fg-muted')}>
          <Icon name={def.icon} size={20} />
          {status === 'Running' && <span className="absolute inset-0 animate-ping rounded-xl bg-ai-400 opacity-25" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">{def.name}</h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{def.purpose}</p>
        </div>
        {result && status === 'Done' ? <ScoreRing score={result.score} size={52} /> : <Badge tone={STATUS_TONE[status]} dot>{status === 'Idle' ? 'Not run' : status === 'Running' ? `Running ${live?.progress ?? 0}%` : status}</Badge>}
      </header>

      {running && (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-ai-50">
            <div className="h-full rounded-full bg-ai-500 transition-[width] duration-500" style={{ width: `${live?.progress ?? 0}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-ai-700" aria-live="polite">
            {live?.step}…
          </p>
        </div>
      )}

      {status === 'Failed' && (
        <div className="mt-4 rounded-lg bg-danger-50 p-3 text-xs text-danger-700">
          {live?.error ?? 'The agent did not complete.'}
          {onRetry && (
            <Button size="sm" variant="secondary" icon="refresh" className="mt-2" onClick={onRetry}>
              Retry agent
            </Button>
          )}
        </div>
      )}

      {result && status === 'Done' && (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone="success" dot size="sm">
              Done
            </Badge>
            <Confidence value={result.confidence} />
          </div>
          <p className="mt-2 text-sm text-fg">{result.summary}</p>
          <ul className="mt-2 space-y-1">
            {result.findings.slice(0, open ? undefined : 2).map((f, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-fg-secondary">
                <Icon name={f.tone === 'positive' ? 'checkCircle' : f.tone === 'negative' ? 'alertCircle' : 'info'} size={13} className={cx('mt-0.5 shrink-0', f.tone === 'positive' ? 'text-success-600' : f.tone === 'negative' ? 'text-danger-600' : 'text-fg-subtle')} />
                <span>
                  {f.text}
                  {open && f.evidence && <span className="text-fg-subtle"> · {f.evidence}</span>}
                </span>
              </li>
            ))}
          </ul>
          {open && (
            <div className="mt-3 space-y-3 border-t border-border pt-3">
              <div>
                <p className="mb-1 text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Risks</p>
                {result.risks.length ? (
                  <ul className="space-y-1">
                    {result.risks.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-fg-secondary">
                        <Badge size="sm" tone={SEV[r.severity]}>
                          {r.severity}
                        </Badge>
                        {r.text}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-fg-muted">None identified.</p>
                )}
              </div>
              <div>
                <p className="mb-1 text-2xs font-semibold tracking-wide text-fg-subtle uppercase">Recommendations</p>
                <ul className="list-disc space-y-0.5 pl-4 text-xs text-fg-secondary">
                  {result.recommendations.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
              <p className="text-2xs text-fg-subtle">
                {result.agentVersion} · {(result.durationMs / 1000).toFixed(1)} s
              </p>
              <button type="button" onClick={() => setPrompt((p) => !p)} className="text-2xs font-medium text-link hover:underline">
                {prompt ? 'Hide' : 'Show'} the prompt a real model would receive
              </button>
              {prompt && (
                <pre className="ih-scroll max-h-56 overflow-auto rounded-md bg-navy-900 p-3 text-2xs leading-relaxed whitespace-pre-wrap text-white/90">
                  {(() => {
                    const p = buildAgentPrompt(def.id, ctx)
                    return `SYSTEM\n${p.system}\n\nUSER\n${p.user}`
                  })()}
                </pre>
              )}
            </div>
          )}
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-auto inline-flex items-center gap-1 self-start pt-3 text-xs font-medium text-link hover:underline">
            {open ? 'Less' : `Findings, risks and recommendations (${result.findings.length + result.risks.length + result.recommendations.length})`}
            <Icon name={open ? 'chevronUp' : 'chevronDown'} size={12} />
          </button>
        </>
      )}

      {status === 'Idle' && !result && <p className="mt-4 text-xs text-fg-subtle">Waiting for an assessment run.</p>}
    </article>
  )
}
