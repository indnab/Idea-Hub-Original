import { AiSparkle } from '../../components/ai/AiMark'
import { Badge } from '../../components/ui/Badge'
import { formatDate } from '../../domain/dates'
import { DECISION_LABEL, type DecisionKind, type DemandPhase } from '../../domain/decision'
import { cx } from '../../lib/cx'
import { DECISION_TONE } from './decisionUi'

export function AiRecommendationBadge({ kind, confidence }: { kind: DecisionKind; confidence?: number }) {
  return (
    <Badge tone={DECISION_TONE[kind]} size="sm">
      <AiSparkle size={10} /> {DECISION_LABEL[kind]}
      {confidence !== undefined && <span className="font-normal opacity-80"> · {Math.round(confidence * 100)}%</span>}
    </Badge>
  )
}

/** Proposed implementation timeline as a simple Gantt bar per phase. */
export function PhaseTimeline({ phases }: { phases: DemandPhase[] }) {
  const valid = phases.filter((p) => p.start && p.end && p.end >= p.start)
  if (!valid.length) return <p className="text-xs text-fg-subtle">Add phase dates to see the timeline.</p>
  const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
  const min = Math.min(...valid.map((p) => t(p.start)))
  const max = Math.max(...valid.map((p) => t(p.end)))
  const span = Math.max(1, max - min)
  const weeks = (p: DemandPhase) => Math.max(1, Math.round((t(p.end) - t(p.start)) / (7 * 86_400_000)))
  return (
    <div role="list" aria-label="Implementation timeline" className="space-y-2">
      {valid.map((p, n) => (
        <div role="listitem" key={p.id} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] items-center gap-3 text-xs">
          <span className="truncate font-medium text-fg-secondary">{p.name || `Phase ${n + 1}`}</span>
          <div className="relative h-6 rounded bg-gray-50">
            <div
              className={cx('absolute inset-y-0 flex items-center overflow-hidden rounded px-2 text-2xs font-medium whitespace-nowrap text-white', ['bg-primary-500', 'bg-primary-600', 'bg-primary-700'][n % 3])}
              style={{ left: `${((t(p.start) - min) / span) * 100}%`, width: `${Math.max(4, ((t(p.end) - t(p.start)) / span) * 100)}%` }}
              title={`${formatDate(p.start)} – ${formatDate(p.end)}`}
            >
              {weeks(p)} wk
            </div>
          </div>
        </div>
      ))}
      <p className="flex justify-between pl-[152px] text-2xs text-fg-subtle">
        <span>{formatDate(new Date(min).toISOString())}</span>
        <span>{formatDate(new Date(max).toISOString())}</span>
      </p>
    </div>
  )
}
