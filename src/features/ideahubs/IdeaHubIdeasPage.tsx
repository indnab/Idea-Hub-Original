import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon, type IconName } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { Input, Select } from '../../components/ui/Input'
import { Tabs } from '../../components/ui/Tabs'
import { toast } from '../../components/ui/toastStore'
import { canManageHub } from '../../domain/access'
import { IDEA_STATUS_LABEL, type IdeaRecord, type IdeaStatus } from '../../domain/idea'
import { completeness, goalAlignment, impactQualification, specificity } from '../../domain/ideaInsights'
import { cx } from '../../lib/cx'
import { useCampaigns } from '../../store/campaignStore'
import { useAllIdeas, useIdeaStore } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'

const PAGE_SIZE = 10
type View = 'tiles' | 'table'
type Tab = 'ideas' | 'heatmap'
type Sort = 'net' | 'completeness' | 'recent'

interface RowAction {
  label: string
  icon: IconName
  run: () => void
}

const net = (i: IdeaRecord) => (i.netScore !== undefined ? i.netScore.toFixed(2) : '—')

/** All ideas submitted to one IdeaHub, as tiles or a table, plus a goal-by-idea heat map. */
export function IdeaHubIdeasPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const hub = useCampaigns((s) => s.hubs.find((h) => h.id === id))
  const all = useAllIdeas()
  const setStatus = useIdeaStore((s) => s.setStatus)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const [tab, setTab] = useState<Tab>('ideas')
  const [view, setView] = useState<View>('tiles')
  const [q, setQ] = useState('')
  const [status, setStatusFilter] = useState('')
  const [sort, setSort] = useState<Sort>('net')
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)

  const ideas = useMemo(() => all.filter((i) => i.hubId === id && i.status !== 'Draft'), [all, id])
  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const list = ideas.filter((i) => (!status || i.status === status) && words.every((w) => `${i.title} ${i.id} ${i.author}`.toLowerCase().includes(w)))
    return list.sort((a, b) =>
      sort === 'net' ? (b.netScore ?? -1) - (a.netScore ?? -1) : sort === 'completeness' ? completeness(b) - completeness(a) : b.updatedAt.localeCompare(a.updatedAt),
    )
  }, [ideas, q, status, sort])

  if (!hub) {
    return (
      <Page header={{ title: 'IdeaHub not found', breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'My IdeaHubs', to: '/ideahubs' }] }}>
        <Card>
          <EmptyState icon="layers" title="We couldn’t find that IdeaHub" action={<Button variant="primary" onClick={() => navigate('/ideahubs')}>Back to My IdeaHubs</Button>} />
        </Card>
      </Page>
    )
  }

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const start = (current - 1) * PAGE_SIZE
  const rows = filtered.slice(start, start + PAGE_SIZE)
  const manage = canManageHub(hub, role, user.name)
  const statuses = Array.from(new Set(ideas.map((i) => i.status)))

  const actionFor = (i: IdeaRecord): RowAction | null => {
    if (!manage) return null
    switch (i.status) {
      case 'Submitted':
        return { label: 'Send back', icon: 'arrowRight', run: () => { setStatus(i.id, 'MoreInfoRequested', user.name); toast(`${i.id} sent back to ${i.author} for more information.`, 'success') } }
      case 'Shortlisted':
      case 'NotShortlisted':
      case 'Parked':
        return { label: 'Send for evaluation', icon: 'clipboardCheck', run: () => { setStatus(i.id, 'InEvaluation', user.name); toast(`${i.id} sent for evaluation.`, 'success') } }
      case 'InEvaluation':
        return { label: 'Notify', icon: 'bell', run: () => toast(`Reminder sent to the evaluators of ${i.id} (simulated).`, 'neutral') }
      case 'ForDecision':
        return { label: 'Send to business vertical', icon: 'arrowRight', run: () => toast(`${i.id} flagged for the Decision Maker (simulated).`, 'neutral') }
      default:
        return null
    }
  }
  const act = (a: RowAction) => (
    <Button size="sm" variant="primary" iconRight={a.icon} onClick={(e) => { e.stopPropagation(); a.run() }}>
      {a.label}
    </Button>
  )

  const shownFrom = filtered.length ? start + 1 : 0
  const shownTo = start + rows.length

  return (
    <Page
      width="full"
      header={{
        title: hub.title,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'My IdeaHubs', to: '/ideahubs' }, { label: hub.id, to: `/discover/${hub.id}` }, { label: 'Ideas' }],
        description: `${ideas.length} idea${ideas.length === 1 ? '' : 's'} submitted`,
      }}
    >
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-[220px] flex-1">
            <Input aria-label="Search ideas" leadingIcon="search" placeholder="Search for ideas" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-fg-muted tabular" aria-live="polite">
              Showing <span className="font-semibold text-fg">{shownFrom}</span> to <span className="font-semibold text-fg">{shownTo}</span> of <span className="font-semibold text-fg">{filtered.length}</span> ideas
            </span>
            <Button size="sm" variant="secondary" disabled={current <= 1} onClick={() => setPage(current - 1)}>Prev</Button>
            <Button size="sm" variant="secondary" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</Button>
            <Button size="sm" variant={showFilters ? 'tertiary' : 'secondary'} icon="filter" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}>Filters</Button>
            {tab === 'ideas' && (
              <div role="group" aria-label="View" className="inline-flex overflow-hidden rounded-lg border border-border">
                {([['table', 'table', 'Table view'], ['tiles', 'dashboard', 'Tile view']] as [View, IconName, string][]).map(([v, icon, label]) => (
                  <button key={v} type="button" aria-pressed={view === v} aria-label={label} title={label} onClick={() => setView(v)} className={cx('inline-flex size-8 items-center justify-center', view === v ? 'bg-primary-600 text-white' : 'bg-white text-fg-muted hover:bg-gray-50')}>
                    <Icon name={icon} size={15} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {showFilters && (
          <div className="mt-3 grid gap-3 rounded-lg border border-border bg-gray-50 p-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-fg-secondary">
              Status
              <Select className="mt-1" size="sm" aria-label="Filter by status" value={status} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} options={[{ value: '', label: 'All statuses' }, ...statuses.map((s) => ({ value: s, label: IDEA_STATUS_LABEL[s as IdeaStatus] }))]} />
            </label>
            <label className="text-xs font-medium text-fg-secondary">
              Sort by
              <Select className="mt-1" size="sm" aria-label="Sort ideas" value={sort} onChange={(e) => setSort(e.target.value as Sort)} options={[{ value: 'net', label: 'Net score' }, { value: 'completeness', label: 'Completeness' }, { value: 'recent', label: 'Recently updated' }]} />
            </label>
          </div>
        )}
        <Tabs className="mt-4" ariaLabel="Ideas or heat map" variant="pill" value={tab} onChange={(t) => setTab(t as Tab)} items={[{ id: 'ideas', label: 'Ideas' }, { id: 'heatmap', label: 'Heatmap' }]} />

        {filtered.length === 0 ? (
          <EmptyState icon="lightbulb" title={ideas.length ? 'No ideas match your filters' : 'No ideas submitted yet'} description={ideas.length ? 'Clear the search or the status filter.' : 'Ideas appear here as soon as people submit them.'} />
        ) : tab === 'heatmap' ? (
          <Heatmap hubGoals={hub.goals} rows={rows} />
        ) : view === 'tiles' ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((i) => {
              const a = actionFor(i)
              return (
                <li key={i.id} className="ih-card ih-idea-card flex flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="neutral" size="sm">{hub.id}</Badge>
                    <IdeaStatusBadge status={i.status} />
                  </div>
                  <h3 className="mt-3 text-base leading-snug font-semibold text-fg">
                    <Link to={`/ideas/${i.id}`} className="hover:text-primary-700 hover:underline">{i.title || 'Untitled idea'}</Link>
                  </h3>
                  <dl className="mt-2 space-y-1 text-sm text-fg-secondary">
                    <Stat label="Idea owner" value={i.author} />
                    <Stat label="Completeness" value={String(completeness(i))} />
                    <Stat label="Impact qualification" value={impactQualification(i)} />
                    <Stat label="Specificity" value={String(specificity(i))} />
                    <Stat label="Net score" value={net(i)} />
                  </dl>
                  <div className="mt-auto flex items-center gap-2 pt-4">
                    {a && act(a)}
                    <Button size="sm" variant="ghost" icon="eye" onClick={() => navigate(`/ideas/${i.id}`)}>View</Button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
                <tr>
                  {['Idea Name', 'IdeaHub', 'Idea Owner', 'Completeness (0-10)', 'Impact Qualification', 'Specificity (0-10)', 'Net Score', 'Overall Status', 'Action'].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 text-left font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((i) => {
                  const a = actionFor(i)
                  return (
                    <tr key={i.id} className="hover:bg-gray-25">
                      <td className="max-w-[220px] px-3 py-2 font-medium"><Link to={`/ideas/${i.id}`} className="text-fg hover:text-primary-700 hover:underline">{i.title || 'Untitled idea'}</Link></td>
                      <td className="px-3 py-2 text-fg-secondary">{hub.id}</td>
                      <td className="px-3 py-2 text-fg-secondary">{i.author}</td>
                      <td className="px-3 py-2 tabular">{completeness(i)}</td>
                      <td className="max-w-[200px] truncate px-3 py-2 text-fg-secondary" title={impactQualification(i)}>{impactQualification(i)}</td>
                      <td className="px-3 py-2 tabular">{specificity(i)}</td>
                      <td className="px-3 py-2 tabular">{net(i)}</td>
                      <td className="px-3 py-2"><IdeaStatusBadge status={i.status} /></td>
                      <td className="px-3 py-2">{a ? act(a) : <span className="text-fg-subtle">—</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </Page>
  )
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <dt className="shrink-0 text-fg-muted">{label}:</dt>
      <dd className="min-w-0 truncate font-medium text-fg" title={typeof value === 'string' ? value : undefined}>{value}</dd>
    </div>
  )
}

const SHADES = [
  { min: 0.5, cls: 'bg-primary-600 text-white', label: 'Strong match' },
  { min: 0.25, cls: 'bg-primary-300 text-primary-900', label: 'Partial match' },
  { min: 0.01, cls: 'bg-primary-100 text-primary-800', label: 'Weak match' },
  { min: 0, cls: 'bg-gray-100 text-fg-subtle', label: 'No match' },
]
const shade = (v: number) => SHADES.find((s) => v >= s.min) ?? SHADES[SHADES.length - 1]

function Heatmap({ hubGoals, rows }: { hubGoals: string[]; rows: IdeaRecord[] }) {
  const goals = hubGoals.filter((g) => g.trim())
  if (goals.length === 0) {
    return <EmptyState icon="target" title="This IdeaHub has no goals yet" description="Add goals in the IdeaHub wizard to see how each idea lines up with them." />
  }
  return (
    <section aria-label="Goal wise, idea wise heat map" className="mt-4">
      <h2 className="text-sm font-semibold">Goal wise, idea wise heat map</h2>
      <p className="mt-0.5 text-xs text-fg-muted">An estimate from matching each idea’s wording to the goal. Open an idea to judge fit properly.</p>
      <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-white p-3">
        <table className="w-full table-fixed border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="w-44" />
              {goals.map((g, i) => (
                <th key={i} scope="col" title={g} className="px-1 pb-1 text-center font-medium text-fg-secondary">Goal {i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id}>
                <th scope="row" className="max-w-[10rem] truncate pr-2 text-left font-medium text-fg-secondary" title={i.title}>
                  <Link to={`/ideas/${i.id}`} className="hover:text-primary-700 hover:underline">{i.title || i.id}</Link>
                </th>
                {goals.map((g, gi) => {
                  const v = goalAlignment(i, g)
                  const s = shade(v)
                  return (
                    <td key={gi} className={cx('h-9 rounded text-center tabular', s.cls)} aria-label={`${i.title}, Goal ${gi + 1}: ${s.label}, ${Math.round(v * 100)}%`} title={`${s.label} · ${Math.round(v * 100)}%`}>
                      {v > 0 ? `${Math.round(v * 100)}%` : ''}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="mt-3 grid gap-1 text-xs text-fg-secondary sm:grid-cols-2">
        {goals.map((g, i) => (
          <li key={i}><span className="font-semibold text-fg">Goal {i + 1}:</span> {g}</li>
        ))}
      </ol>
      <ul className="mt-3 flex flex-wrap gap-3 text-2xs text-fg-muted" aria-label="Legend">
        {SHADES.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5"><span className={cx('size-3 rounded', s.cls)} /> {s.label}</li>
        ))}
      </ul>
    </section>
  )
}
