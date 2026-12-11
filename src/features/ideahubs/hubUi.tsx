import { Badge, type BadgeTone } from '../../components/ui/Badge'
import { formatDate } from '../../domain/dates'
import { daysToClose, hubStatus, isClosingSoon } from '../../domain/ideahub'
import type { HubStatus, IdeaHub } from '../../domain/types'

const TONE: Record<HubStatus, BadgeTone> = { Draft: 'neutral', Scheduled: 'info', Live: 'success', Closed: 'neutral' }

/** Status badge for an IdeaHub, including the derived "Closing soon" state. */
export function HubStatusBadge({ hub }: { hub: IdeaHub }) {
  const status = hubStatus(hub)
  if (isClosingSoon(hub)) {
    return (
      <Badge tone="warning" dot>
        Closing soon
      </Badge>
    )
  }
  return (
    <Badge tone={TONE[status]} dot>
      {status}
    </Badge>
  )
}

/** "Closes 7 Jan 2027 · in 30 days" style text. */
export function ClosingText({ hub }: { hub: IdeaHub }) {
  const status = hubStatus(hub)
  const end = hub.schedule.submissionEnd
  if (!end) return <span className="text-fg-subtle">No closing date</span>
  if (status === 'Scheduled') return <span>Opens {formatDate(hub.schedule.submissionStart)}</span>
  if (status === 'Closed') return <span>Closed {formatDate(hub.closedAt ?? end)}</span>
  const d = daysToClose(hub) ?? 0
  return (
    <span>
      Closes {formatDate(end)}
      <span className={isClosingSoon(hub) ? 'font-medium text-warning-700' : 'text-fg-muted'}> · {d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}</span>
    </span>
  )
}
