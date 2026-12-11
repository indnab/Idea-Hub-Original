import type { ReactNode } from 'react'
import { Icon } from '../../components/icons/Icon'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { APP_TODAY, formatDate } from '../../domain/dates'
import { formatCount } from '../../domain/format'
import { hubPhase } from '../../domain/ideahub'
import type { HubSchedule, IdeaHub } from '../../domain/types'
import { cx } from '../../lib/cx'
import { communityEntryCount, communityOf, communityReach } from '../../domain/community'
import { DISTRIBUTION_LIST_BY_ID, GROUP_BY_ID, PERSON_BY_ID } from '../../mock/catalog'

const PHASES: { key: keyof HubSchedule; label: string }[] = [
  { key: 'submissionStart', label: 'Submissions open' },
  { key: 'submissionEnd', label: 'Submissions close' },
  { key: 'votingEnd', label: 'Voting ends' },
  { key: 'evaluationEnd', label: 'Evaluation ends' },
  { key: 'decisionDate', label: 'Decision' },
]

export function HubTimeline({ schedule }: { schedule: HubSchedule }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-5 sm:gap-2">
      {PHASES.map((p) => {
        const date = schedule[p.key]
        const past = Boolean(date) && date <= APP_TODAY
        return (
          <li key={p.key} className="flex items-start gap-2.5 sm:flex-col sm:gap-2">
            <span className={cx('mt-1 h-2 w-2 shrink-0 rounded-full sm:mt-0 sm:h-1.5 sm:w-full', past ? 'bg-primary-500' : 'bg-gray-200')} aria-hidden />
            <span>
              <span className="block text-xs text-fg-muted">{p.label}</span>
              <span className={cx('block text-sm font-medium tabular', date ? 'text-fg' : 'text-fg-subtle')}>{date ? formatDate(date) : 'Not set'}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="ih-overline mb-2 text-fg-subtle">{title}</h3>
      {children}
    </section>
  )
}

/** Read-only IdeaHub content; used by the detail page and the wizard preview. */
export function IdeaHubDetail({ hub }: { hub: IdeaHub }) {
  const reach = communityReach(hub)
  const community = communityOf(hub)
  const hasCommunity = hub.groups.length > 0 || communityEntryCount(hub) > 0
  const phase = hub.lifecycle === 'Launched' ? hubPhase(hub) : null
  return (
    <div className="grid gap-[var(--layout-gap)] lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-[var(--layout-gap)]">
        <Card>
          {hub.coverImage && <img src={hub.coverImage} alt={`Cover for ${hub.title || 'this IdeaHub'}`} className="mb-6 aspect-[16/6] w-full rounded-lg object-cover" />}
          <div className="space-y-6">
            <Section title="Objective">
              <p className="text-base text-fg">{hub.objective || <span className="text-fg-subtle">Not set</span>}</p>
            </Section>
            <Section title="About this IdeaHub">
              <p className="text-sm leading-relaxed whitespace-pre-line text-fg-secondary">{hub.description || <span className="text-fg-subtle">Not set</span>}</p>
            </Section>
            {hub.focusAreas.length > 0 && (
              <Section title="Focus areas">
                <div className="flex flex-wrap gap-1.5">
                  {hub.focusAreas.map((f) => (
                    <Badge key={f} tone="primary">
                      {f}
                    </Badge>
                  ))}
                </div>
              </Section>
            )}
            <div className="grid gap-6 md:grid-cols-2">
              <Section title="Goals">
                {hub.goals.length ? (
                  <ul className="space-y-2">
                    {hub.goals.map((g) => (
                      <li key={g} className="flex items-start gap-2 text-sm text-fg-secondary">
                        <Icon name="target" size={16} className="mt-0.5 text-primary-600" />
                        {g}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-fg-subtle">Not set</p>
                )}
              </Section>
              <Section title="Success metrics">
                {hub.metrics.length ? (
                  <ul className="space-y-2">
                    {hub.metrics.map((m) => (
                      <li key={m.id} className="text-sm">
                        <span className="font-medium text-fg">{m.name}</span>
                        <span className="block text-fg-muted">{m.target}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-fg-subtle">Not set</p>
                )}
              </Section>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Timeline" icon="calendar" actions={phase && <Badge tone="primary">{phase}</Badge>} />
          <HubTimeline schedule={hub.schedule} />
        </Card>
      </div>

      <div className="min-w-0 space-y-[var(--layout-gap)]">
        <Card>
          <CardHeader title="Evaluation criteria" icon="clipboardCheck" />
          <ul className="space-y-3">
            {hub.criteria.map((c) => (
              <li key={c.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-fg-secondary">{c.name}</span>
                  <span className="font-medium tabular">{c.weight}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-gray-100">
                  <div className="h-full rounded-full bg-primary-500" style={{ width: `${Math.min(100, c.weight * 2)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Community" icon="users" description={hub.visibility === 'Public' ? 'Public: any employee can join' : 'Invite only'} />
          {hasCommunity ? (
            <>
              <ul className="space-y-2">
                {hub.groups.map((id) => (
                  <li key={id} className="flex justify-between text-sm">
                    <span className="text-fg-secondary">{GROUP_BY_ID[id]?.name ?? id}</span>
                    <span className="text-fg-muted tabular">{formatCount(GROUP_BY_ID[id]?.members ?? 0)}</span>
                  </li>
                ))}
                {community.lists.map((l) => (
                  <li key={l.listId} className="flex justify-between text-sm">
                    <span className="text-fg-secondary">{DISTRIBUTION_LIST_BY_ID[l.listId]?.name ?? l.listId} · {l.role}</span>
                    <span className="text-fg-muted tabular">{formatCount(DISTRIBUTION_LIST_BY_ID[l.listId]?.members ?? 0)}</span>
                  </li>
                ))}
                {community.individuals.map((i) => (
                  <li key={i.personId} className="flex justify-between text-sm">
                    <span className="text-fg-secondary">{PERSON_BY_ID[i.personId]?.name ?? i.personId}</span>
                    <span className="text-fg-muted">{i.role}</span>
                  </li>
                ))}
                {Array.from(new Set(community.groupRows.map((r) => r.group))).map((g) => (
                  <li key={`grp-${g}`} className="flex justify-between text-sm">
                    <span className="text-fg-secondary">{g}</span>
                    <span className="text-fg-muted tabular">{community.groupRows.filter((r) => r.group === g).length} people</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-border pt-3 text-xs text-fg-muted">Invited reach: {formatCount(reach)} people</p>
            </>
          ) : (
            <p className="text-sm text-fg-muted">No participants added.</p>
          )}
        </Card>
        {(hub.stages ?? []).length > 0 && (
          <Card>
            <CardHeader title="Evaluation stages" icon="layers" description="Weightage, dates and evaluators per stage" />
            <ul className="space-y-3">
              {(hub.stages ?? []).map((st) => (
                <li key={st.id} className="text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium text-fg">{st.name}</span>
                    <span className="text-fg-muted tabular">{st.weight}%</span>
                  </div>
                  <p className="text-xs text-fg-muted">
                    {st.start && st.end ? `${formatDate(st.start)} to ${formatDate(st.end)} · ` : ''}
                    {st.evaluatorIds.map((id) => PERSON_BY_ID[id]?.name ?? id).join(', ') || 'No evaluators'} · {st.parameters.length} question{st.parameters.length === 1 ? '' : 's'}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card>
          <CardHeader title="People" icon="user" />
          <p className="mb-2 text-xs text-fg-muted">Moderator</p>
          <div className="mb-4 flex items-center gap-2.5">
            <Avatar name={hub.moderator} size="sm" />
            <span className="text-sm font-medium">{hub.moderator}</span>
          </div>
          <p className="mb-2 text-xs text-fg-muted">Evaluators ({hub.evaluators.length})</p>
          {hub.evaluators.length ? (
            <ul className="space-y-2.5">
              {hub.evaluators.map((id) => {
                const p = PERSON_BY_ID[id]
                return (
                  <li key={id} className="flex items-center gap-2.5">
                    <Avatar name={p?.name ?? id} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{p?.name ?? id}</span>
                      <span className="block truncate text-xs text-fg-muted">{p?.title}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-fg-subtle">None assigned</p>
          )}
        </Card>
      </div>
    </div>
  )
}
