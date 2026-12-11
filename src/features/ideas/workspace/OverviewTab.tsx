import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../../components/icons/Icon'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Card, CardHeader } from '../../../components/ui/Card'
import { FIELD_LABEL, IDEA_JOURNEY, IDEA_STATUS_LABEL, journeyIndex, versionsOf, type IdeaField, type IdeaStatus } from '../../../domain/idea'
import { cx } from '../../../lib/cx'
import { FUNCTION_NAME, PERSON_BY_ID, THEME_NAME } from '../../../mock/catalog'
import { ImpactCard } from '../builder/ChatBlocks'
import { OriginTag } from '../ideaUi'
import type { IdeaWorkspaceState } from './useIdeaWorkspace'

export function Journey({ status }: { status: IdeaStatus }) {
  const at = journeyIndex(status)
  const ended = ['NotShortlisted', 'Rejected', 'Withdrawn', 'Parked'].includes(status)
  return (
    <ol className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-2" aria-label="Idea progress">
      {IDEA_JOURNEY.map((s, i) => {
        const done = i < at
        const current = i === at
        return (
          <li key={s.label} className="flex flex-col gap-1.5">
            <span className={cx('h-1.5 rounded-full', done ? 'bg-primary-500' : current ? (ended ? 'bg-gray-400' : 'bg-primary-300') : 'bg-gray-100')} aria-hidden />
            <span className={cx('text-xs', current ? 'font-semibold text-fg' : done ? 'text-fg-secondary' : 'text-fg-subtle')}>
              {s.label}
              {current && <span className="block font-normal text-fg-muted">{IDEA_STATUS_LABEL[status]}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Section({ field, origin, children }: { field: IdeaField; origin?: 'ai' | 'edited'; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
        {FIELD_LABEL[field]} <OriginTag origin={origin} />
      </h3>
      {children}
    </section>
  )
}

function Bullets({ items }: { items: string[] }) {
  return items.length ? (
    <ul className="space-y-1 text-sm text-fg-secondary">
      {items.map((x) => (
        <li key={x} className="flex gap-2">
          <span className="text-fg-subtle">•</span>
          {x}
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-fg-subtle">—</p>
  )
}

export function OverviewTab({ w, goTab }: { w: IdeaWorkspaceState; goTab: (t: string) => void }) {
  const idea = w.idea!
  const navigate = useNavigate()
  const linked = idea.linkedIdeas.map((x) => w.all.find((i) => i.id === x)).filter(Boolean)
  const openThreads = (idea.comments ?? []).filter((c) => !c.parentId && !c.resolved).length
  const openActions = (idea.actionItems ?? []).filter((a) => !a.done).length
  const evaluators = idea.evaluators?.length ? idea.evaluators : (w.hub?.evaluators ?? [])

  const stats: { label: string; value: number; tab: string; icon: Parameters<typeof Icon>[0]['name'] }[] = [
    { label: 'Open discussions', value: openThreads, tab: 'collaboration', icon: 'message' },
    { label: 'Open actions', value: openActions, tab: 'collaboration', icon: 'checkCircle' },
    { label: 'Attachments', value: idea.attachments?.length ?? 0, tab: 'attachments', icon: 'paperclip' },
    { label: 'Versions', value: versionsOf(idea).length, tab: 'history', icon: 'history' },
  ]

  return (
    <div className="space-y-[var(--layout-gap)]">
      <Card>
        <Journey status={idea.status} />
      </Card>
      <div className="grid grid-cols-2 gap-[var(--layout-gap)] md:grid-cols-4">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => goTab(s.tab)} className="ih-card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-md">
            <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
              <Icon name={s.icon} size={16} />
            </span>
            <span>
              <span className="block text-xl font-semibold tabular">{s.value}</span>
              <span className="block text-xs text-fg-muted">{s.label}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-[var(--layout-gap)] lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="space-y-6">
            <Section field="problem" origin={idea.origin.problem}>
              <p className="text-sm leading-relaxed text-fg-secondary">{idea.problem || '—'}</p>
            </Section>
            <Section field="challenges" origin={idea.origin.challenges}>
              <Bullets items={idea.challenges} />
            </Section>
            {idea.rootCause && (
              <Section field="rootCause" origin={idea.origin.rootCause}>
                <p className="text-sm text-fg-secondary">{idea.rootCause}</p>
              </Section>
            )}
            <Section field="solution" origin={idea.origin.solution}>
              <p className="text-sm leading-relaxed text-fg-secondary">{idea.solution || '—'}</p>
            </Section>
            <div className="grid gap-6 md:grid-cols-2">
              <Section field="benefits" origin={idea.origin.benefits}>
                <Bullets items={idea.benefits} />
              </Section>
              <Section field="metrics" origin={idea.origin.metrics}>
                <Bullets items={idea.metrics.map((m) => `${m.name}: ${m.target}`)} />
              </Section>
            </div>
            <Section field="considerations" origin={idea.origin.considerations}>
              <Bullets items={idea.considerations} />
            </Section>
          </div>
        </Card>
        <div className="space-y-[var(--layout-gap)]">
          <Card>
            <CardHeader title="Classification" icon="layers" />
            <dl className="space-y-2 text-sm">
              {[
                ['Business function', idea.fn ? FUNCTION_NAME[idea.fn] : '—'],
                ['Innovation category', idea.category || '—'],
                ['Theme', idea.theme ? THEME_NAME[idea.theme] : '—'],
                ...(idea.netScore !== undefined ? [['Net score', `${idea.netScore.toFixed(1)} / 5`]] : []),
                ...(idea.votes > 0 ? [['Votes', String(idea.votes)]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-fg-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          {idea.impact ? (
            <Card>
              <CardHeader title="Business impact" icon="rupee" actions={<Badge tone="ai" size="sm">AI estimate</Badge>} />
              <ImpactCard e={idea.impact} compact />
            </Card>
          ) : (
            w.canEdit && (
              <button type="button" onClick={() => goTab('enrichment')} className="ih-ai-surface w-full p-4 text-left text-sm text-ai-800 hover:border-ai-300">
                <span className="font-semibold">No business impact yet.</span> Estimate it in AI Enrichment →
              </button>
            )
          )}
          {idea.executiveSummary && (
            <Card>
              <CardHeader title="Executive summary" icon="fileText" />
              <p className="text-xs leading-relaxed whitespace-pre-line text-fg-secondary">{idea.executiveSummary}</p>
            </Card>
          )}
          {['InEvaluation', 'ForDecision'].includes(idea.status) && evaluators.length > 0 && (
            <Card>
              <CardHeader title="Evaluation" icon="clipboardCheck" description={`${idea.evaluationsDone ?? 0} of ${evaluators.length} evaluations done`} />
              <ul className="space-y-2">
                {evaluators.map((pid) => (
                  <li key={pid} className="flex items-center gap-2 text-sm">
                    <Avatar name={PERSON_BY_ID[pid]?.name ?? pid} size="xs" />
                    {PERSON_BY_ID[pid]?.name ?? pid}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {linked.length > 0 && (
            <Card>
              <CardHeader title="Related ideas" icon="link" />
              <ul className="space-y-1.5">
                {linked.map((l) => (
                  <li key={l!.id}>
                    <button type="button" onClick={() => navigate(`/ideas/${l!.id}`)} className="text-left text-sm text-link hover:underline">
                      {l!.id} · {l!.title}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
