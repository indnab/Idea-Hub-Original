import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { NAV_BY_ID } from '../../app/navigation'
import { useModuleActions } from '../../app/useModuleActions'
import { Icon } from '../../components/icons/Icon'
import { CardGrid, Page } from '../../components/layout/Page'
import { Tag } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/Feedback'
import { SearchInput, Select } from '../../components/ui/Input'
import { canSeeHub } from '../../domain/access'
import { hubStatus, isClosingSoon } from '../../domain/ideahub'
import type { FunctionId, IdeaHub, ThemeId } from '../../domain/types'
import { FUNCTIONS, FUNCTION_NAME, THEMES, THEME_NAME } from '../../mock/catalog'
import { ActionButtons } from '../../components/layout/ActionButtons'
import { liveSearchParams } from '../../lib/urlParams'
import { useCampaigns } from '../../store/campaignStore'
import { useSession } from '../../store/sessionStore'
import { IdeaHubCard } from '../ideahubs/IdeaHubCard'

export type StatusFilter = 'active' | 'live' | 'closing' | 'scheduled' | 'closed' | 'all'
type SortKey = 'closing' | 'newest' | 'ideas' | 'participants'

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'live', label: 'Live' },
  { value: 'closing', label: 'Closing soon' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All statuses' },
]
const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label])) as Record<StatusFilter, string>

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'closing', label: 'Closing soonest' },
  { value: 'newest', label: 'Newest' },
  { value: 'ideas', label: 'Most ideas' },
  { value: 'participants', label: 'Most participants' },
]

function matchesStatus(hub: IdeaHub, f: StatusFilter): boolean {
  const s = hubStatus(hub)
  switch (f) {
    case 'active':
      return s === 'Live' || s === 'Scheduled'
    case 'live':
      return s === 'Live'
    case 'closing':
      return isClosingSoon(hub)
    case 'scheduled':
      return s === 'Scheduled'
    case 'closed':
      return s === 'Closed'
    case 'all':
      return s !== 'Draft'
  }
}

/** Live first, then scheduled, then closed; within each, by the chosen key. */
function sortHubs(list: IdeaHub[], key: SortKey): IdeaHub[] {
  const rank = { Live: 0, Scheduled: 1, Closed: 2, Draft: 3 }
  return [...list].sort((a, b) => {
    const r = rank[hubStatus(a)] - rank[hubStatus(b)]
    if (r) return r
    if (key === 'ideas') return b.ideaCount - a.ideaCount
    if (key === 'participants') return b.participants - a.participants
    if (key === 'newest') return b.schedule.submissionStart.localeCompare(a.schedule.submissionStart)
    return hubStatus(a) === 'Closed' ? b.schedule.submissionEnd.localeCompare(a.schedule.submissionEnd) : a.schedule.submissionEnd.localeCompare(b.schedule.submissionEnd)
  })
}

export function DiscoverPage() {
  const item = NAV_BY_ID.discover
  const actions = useModuleActions(item.actions)
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  // The search box keeps its own state: URL updates run in a transition, which must not drive a text input.
  const [q, setQ] = useState(params.get('q') ?? '')
  const theme = (params.get('theme') ?? '') as ThemeId | ''
  const fn = (params.get('fn') ?? '') as FunctionId | ''
  const status = (params.get('status') ?? 'active') as StatusFilter
  const sort = (params.get('sort') ?? 'closing') as SortKey
  const highlight = params.get('highlight')

  // Functional update so quick successive changes build on the latest URL, not a stale render.
  const set = (key: string, value: string, fallback = '') =>
    setParams(
      () => {
        const next = liveSearchParams()
        if (!value || value === fallback) next.delete(key)
        else next.set(key, value)
        next.delete('highlight')
        return next
      },
      { replace: true },
    )

  const visible = useMemo(() => hubs.filter((h) => canSeeHub(h, role, user.name, joined) && hubStatus(h) !== 'Draft'), [hubs, role, user.name, joined])

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const list = visible.filter((h) => {
      if (theme && h.theme !== theme) return false
      if (fn && h.fn !== fn) return false
      if (!matchesStatus(h, status) && h.id !== highlight) return false
      if (!words.length) return true
      const hay = `${h.title} ${h.objective} ${h.description} ${h.focusAreas.join(' ')} ${h.theme ? THEME_NAME[h.theme] : ''} ${h.fn ? FUNCTION_NAME[h.fn] : ''} ${h.id}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    return sortHubs(list, sort)
  }, [visible, q, theme, fn, status, sort, highlight])

  // Bring a just-launched IdeaHub into view.
  useEffect(() => {
    if (highlight) document.getElementById(`hub-${highlight}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [highlight])

  const counts = useMemo(
    () => ({ live: visible.filter((h) => hubStatus(h) === 'Live').length, closing: visible.filter(isClosingSoon).length, scheduled: visible.filter((h) => hubStatus(h) === 'Scheduled').length }),
    [visible],
  )

  const chips: { key: string; label: string; fallback?: string }[] = []
  if (q) chips.push({ key: 'q', label: `“${q}”` })
  if (theme) chips.push({ key: 'theme', label: THEME_NAME[theme] })
  if (fn) chips.push({ key: 'fn', label: FUNCTION_NAME[fn] })
  if (status !== 'active') chips.push({ key: 'status', label: STATUS_LABEL[status], fallback: 'active' })
  const clearAll = () => {
    setQ('')
    setParams(new URLSearchParams(), { replace: true })
  }

  return (
    <Page
      header={{
        title: item.label,
        description: 'Browse live IdeaHubs, join the ones that match your work and submit your ideas.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: actions.length ? <ActionButtons actions={actions} /> : undefined,
      }}
    >
      <p className="-mt-3 mb-5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-fg-muted">
        <span>
          <strong className="font-semibold text-fg tabular">{counts.live}</strong> live
        </span>
        <span>
          <strong className="font-semibold text-warning-700 tabular">{counts.closing}</strong> closing soon
        </span>
        <span>
          <strong className="font-semibold text-fg tabular">{counts.scheduled}</strong> scheduled
        </span>
      </p>

      <div className="ih-card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,180px))] lg:grid-cols-[minmax(0,1fr)_repeat(4,minmax(0,180px))]">
          <SearchInput aria-label="Search IdeaHubs" placeholder="Search IdeaHubs, themes, challenges…" value={q} onChange={(e) => {
              setQ(e.target.value)
              set('q', e.target.value)
            }} />
          <Select aria-label="Theme" value={theme} onChange={(e) => set('theme', e.target.value)} options={[{ value: '', label: 'All themes' }, ...THEMES.map((t) => ({ value: t.id, label: t.name }))]} />
          <Select aria-label="Business function" value={fn} onChange={(e) => set('fn', e.target.value)} options={[{ value: '', label: 'All functions' }, ...FUNCTIONS.map((f) => ({ value: f.id, label: f.name }))]} />
          <Select aria-label="Status" value={status} onChange={(e) => set('status', e.target.value, 'active')} options={STATUS_OPTIONS} />
          <Select aria-label="Sort by" value={sort} onChange={(e) => set('sort', e.target.value, 'closing')} options={SORT_OPTIONS} className="md:col-span-1 lg:col-span-1" />
        </div>
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="text-xs text-fg-muted">Filters:</span>
            {chips.map((c) => (
              <Tag
                key={c.key}
                onRemove={() => {
                  if (c.key === 'q') setQ('')
                  set(c.key, '', c.fallback)
                }}
              >
                {c.label}
              </Tag>
            ))}
            <button type="button" onClick={clearAll} className="text-xs font-medium text-link hover:underline">
              Clear all
            </button>
          </div>
        )}
      </div>

      <p className="mb-3 text-sm text-fg-muted" aria-live="polite">
        {results.length} IdeaHub{results.length === 1 ? '' : 's'}
      </p>

      {results.length === 0 ? (
        <div className="ih-card">
          <EmptyState
            icon="compass"
            title="No IdeaHubs match these filters"
            description="Try another theme or function, or include closed IdeaHubs."
            action={
              <Button variant="secondary" icon="x" onClick={clearAll}>
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <CardGrid cols={3}>
          {results.map((h) => (
            <div key={h.id} id={`hub-${h.id}`}>
              <IdeaHubCard hub={h} joined={joined.includes(h.id)} highlight={h.id === highlight} to={`/discover/${h.id}`} />
            </div>
          ))}
        </CardGrid>
      )}

      {actions.some((a) => a.to === '/ideahubs/new') && (
        <div className="mt-8 flex flex-col items-start gap-3 rounded-xl border border-dashed border-border-strong p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Icon name="sparkles" size={18} className="mt-0.5 text-ai-600" />
            <div>
              <p className="text-sm font-semibold">Have a challenge worth solving?</p>
              <p className="text-sm text-fg-muted">The AI Campaign Designer drafts the objective, goals, metrics, criteria and evaluators for you to review.</p>
            </div>
          </div>
          <Button variant="ai-soft" onClick={() => navigate('/ideahubs/new?ai=1')}>
            Design a campaign with AI
          </Button>
        </div>
      )}
    </Page>
  )
}
