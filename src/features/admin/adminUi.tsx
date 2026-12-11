import { Link } from 'react-router-dom'
import { Icon } from '../../components/icons/Icon'
import { Badge, type BadgeTone } from '../../components/ui/Badge'
import type { RunStatus } from '../../services/ai/governance/types'
import type { Citation } from '../../services/ai/platform/types'

const STATUS_TONE: Record<RunStatus, BadgeTone> = { Succeeded: 'success', Failed: 'danger', Blocked: 'warning', 'Awaiting approval': 'ai' }

export function RunStatusBadge({ status }: { status: RunStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]} size="sm" dot>
      {status}
    </Badge>
  )
}

const KIND_ICON = { idea: 'lightbulb', knowledge: 'book', ideahub: 'layers', demand: 'briefcase' } as const

/** Source attribution: the records an AI output was based on, each linked. */
export function SourceList({ sources, max = 6 }: { sources: Citation[]; max?: number }) {
  if (!sources.length) return <span className="text-xs text-fg-subtle">No sources</span>
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Sources">
      {sources.slice(0, max).map((c, n) => (
        <li key={`${c.kind}-${c.id}-${n}`}>
          <Link to={c.to} title={c.title} className="inline-flex max-w-[240px] items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-2xs text-fg-secondary hover:border-primary-300">
            <Icon name={KIND_ICON[c.kind]} size={10} className="shrink-0 text-fg-subtle" />
            <span className="truncate">
              {c.id} {c.title}
            </span>
          </Link>
        </li>
      ))}
      {sources.length > max && <li className="text-2xs text-fg-muted">+{sources.length - max}</li>}
    </ul>
  )
}
