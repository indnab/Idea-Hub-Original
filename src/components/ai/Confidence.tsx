import { cx } from '../../lib/cx'
import { confidenceBand } from '../../services/ai/governance/policy'

const TONE = { High: 'bg-success-500', Medium: 'bg-warning-500', Low: 'bg-danger-500' } as const
const TEXT = { High: 'text-success-700', Medium: 'text-warning-700', Low: 'text-danger-700' } as const

/**
 * Confidence indicator for AI output (governance G5). Shows the score and band; below the agent's
 * threshold it tells the reader to check the sources before relying on it.
 */
export function Confidence({ value, threshold, compact, className }: { value?: number; threshold?: number; compact?: boolean; className?: string }) {
  if (value === undefined) return <span className={cx('text-xs text-fg-subtle', className)}>—</span>
  const band = confidenceBand(value)
  const low = threshold !== undefined && value < threshold
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-xs', className)} title={`Confidence ${Math.round(value * 100)}% (${band})${threshold !== undefined ? `; threshold ${Math.round(threshold * 100)}%` : ''}`} data-confidence={value}>
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-gray-100" aria-hidden>
        <span className={cx('block h-full', TONE[band])} style={{ width: `${Math.round(value * 100)}%` }} />
      </span>
      <span className={cx('font-medium tabular', TEXT[band])}>{Math.round(value * 100)}%</span>
      {!compact && <span className="text-fg-muted">{band} confidence</span>}
      {low && <span className="rounded bg-danger-50 px-1 text-2xs font-medium text-danger-700">Below threshold: verify the sources</span>}
    </span>
  )
}
