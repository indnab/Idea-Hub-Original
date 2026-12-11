import { Link } from 'react-router-dom'
import { Icon } from '../../components/icons/Icon'
import { Badge } from '../../components/ui/Badge'
import { formatDate } from '../../domain/dates'
import { formatCount } from '../../domain/format'
import type { IdeaHub } from '../../domain/types'
import { cx } from '../../lib/cx'
import { FUNCTION_NAME, THEME_ICON, THEME_NAME } from '../../mock/catalog'
import { ClosingText, HubStatusBadge } from './hubUi'

/** Campaign card used by Discover and the launch preview. */
export function IdeaHubCard({ hub, joined, highlight, to }: { hub: IdeaHub; joined?: boolean; highlight?: boolean; to?: string }) {
  const participants = hub.participants + (joined ? 1 : 0)
  const body = (
    <>
      {/* Design language: blue header band with a white chip */}
      <div className="-mx-[var(--card-pad)] -mt-[var(--card-pad)] mb-[var(--card-pad)] flex items-center justify-between gap-2 rounded-t-[var(--card-radius)] px-[var(--card-pad)] py-2 [background:var(--card-band-gradient)]">
        <span className="rounded-md bg-white px-2 py-0.5 text-2xs font-semibold text-fg">Last updated: {formatDate(hub.updatedAt)}</span>
        {hub.id && <span className="text-2xs font-medium text-fg-secondary">{hub.id}</span>}
      </div>
      {hub.coverImage && <img src={hub.coverImage} alt="" className="-mx-[var(--card-pad)] mb-[var(--card-pad)] aspect-[16/6] w-[calc(100%+2*var(--card-pad))] max-w-none object-cover" />}
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-gray-50 text-fg-muted">
          <Icon name={hub.theme ? THEME_ICON[hub.theme] : 'layers'} size={18} />
        </span>
        <div className="flex flex-wrap justify-end gap-1.5">
          {highlight && (
            <Badge tone="primary" icon="star">
              New
            </Badge>
          )}
          {hub.visibility === 'InviteOnly' && (
            <Badge tone="neutral" icon="lock">
              Invite only
            </Badge>
          )}
          <HubStatusBadge hub={hub} />
        </div>
      </div>
      <h3 className="mt-3 text-base leading-snug font-semibold text-fg group-hover:text-primary-700">{hub.title || 'Untitled IdeaHub'}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{hub.objective || hub.description || 'No description yet.'}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {hub.theme && <Badge tone="primary">{THEME_NAME[hub.theme]}</Badge>}
        {hub.fn && <Badge tone="neutral">{FUNCTION_NAME[hub.fn]}</Badge>}
      </div>
      <div className="mt-auto pt-4">
        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3">
          <div>
            <dt className="text-2xs font-medium text-fg-subtle uppercase">Participants</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-fg tabular">
              <Icon name="users" size={14} className="text-fg-subtle" />
              {formatCount(participants)}
            </dd>
          </div>
          <div>
            <dt className="text-2xs font-medium text-fg-subtle uppercase">Ideas submitted</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-fg tabular">
              <Icon name="lightbulb" size={14} className="text-fg-subtle" />
              {formatCount(hub.ideaCount)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-fg-secondary">
          <Icon name="calendar" size={14} className="text-fg-subtle" />
          <ClosingText hub={hub} />
        </p>
      </div>
    </>
  )
  const cls = cx(
    'ih-card group flex h-full flex-col p-[var(--card-pad)] transition-shadow',
    to && 'hover:shadow-md',
    highlight && 'ring-2 ring-primary-400 ring-offset-2',
  )
  return to ? (
    <Link to={to} className={cls} aria-label={`${hub.title}, ${hub.ideaCount} ideas`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
