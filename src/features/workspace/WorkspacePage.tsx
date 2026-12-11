import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { canOpen, NAV_BY_ID, PRIMARY_ACTION, type NavId } from '../../app/navigation'
import { can } from '../../app/permissions'
import { ROLE_BY_ID, type RoleId } from '../../app/roles'
import { AiBadge, AiSparkle, AiThinking } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge, Tag } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, StatCard } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { Select } from '../../components/ui/Input'
import { canSeeHub } from '../../domain/access'
import { APP_TODAY, formatDate, formatRelative } from '../../domain/dates'
import { formatCount, formatCr, formatPct } from '../../domain/format'
import { hubStatus } from '../../domain/ideahub'
import {
  countBy,
  filterIdeas,
  filterOpportunities,
  filterQuery,
  kpis as computeKpis,
  parseFilters,
  pendingTasks,
  PERIOD_LABEL,
  pipeline,
  PORTFOLIO_STATUSES,
  portfolioStatus,
  recentActivity,
  valueFeasibility,
  type Filters,
  type Period,
  type PortfolioStatus,
  type StageId,
} from '../../domain/metrics'
import type { FunctionId, ThemeId } from '../../domain/types'
import { cx } from '../../lib/cx'
import { liveSearchParams } from '../../lib/urlParams'
import { FUNCTIONS, FUNCTION_NAME, THEMES, THEME_NAME } from '../../mock/catalog'
import { SEED_OPPORTUNITIES } from '../../mock/opportunities'
import { INSIGHT_LABEL, workspaceInsights, type Insight } from '../../services/ai/workspaceInsights'
import { useCampaigns } from '../../store/campaignStore'
import { useAllIdeas } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { FunctionChart, PortfolioDonut, ThemeChart, ValueFeasibilityChart } from './WorkspaceCharts'

/** First page the role may open, so KPI links never land on a no-access screen. */
function targetFor(role: RoleId, options: NavId[]): NavId | null {
  return options.find((id) => canOpen(role, id)) ?? null
}

const IDEA_LIST_PAGES: NavId[] = ['portfolio', 'voting']

/** Hero banner copy per role. */
const HERO: Record<RoleId, { mode: string; line: string }> = {
  Moderator: { mode: 'Creative mode', line: 'Rally the team around a challenge and turn concepts into reality.' },
  Ideator: { mode: 'Creative mode', line: 'Turn an everyday business problem into an idea worth funding.' },
  Contributor: { mode: 'Collaboration mode', line: 'Help your colleagues sharpen their ideas before evaluation.' },
  Voter: { mode: 'Voting mode', line: 'Back the ideas that will make the biggest difference.' },
  Evaluator: { mode: 'Evaluation mode', line: 'Score shortlisted ideas fairly, with AI insight at your side.' },
  DecisionMaker: { mode: 'Decision mode', line: 'Turn the strongest ideas into approved initiatives that deliver value.' },
  Administrator: { mode: 'Governance mode', line: 'Keep the AI agents useful, safe and under human control.' },
}

function delta(v: number | undefined, label: string) {
  if (v === undefined) return undefined
  const pctV = Math.round(v * 100)
  return { value: `${pctV > 0 ? '+' : ''}${pctV}%`, direction: pctV > 0 ? ('up' as const) : pctV < 0 ? ('down' as const) : ('flat' as const), label }
}

/* ---------- Pipeline ---------- */
function Pipeline({ stages, onOpen }: { stages: ReturnType<typeof pipeline>; onOpen: (id: StageId) => void }) {
  const max = Math.max(1, ...stages.filter((s) => s.id !== 'opportunity').map((s) => s.reached))
  return (
    <Card>
      <CardHeader title="Innovation pipeline" description="Ideas that reached each stage · conversion from the previous stage · select a stage to see its ideas" icon="trendingUp" />
      <ol className="ih-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {stages.map((s, i) => (
          <li key={s.id} className="flex min-w-[132px] flex-1 items-stretch gap-2">
            <button
              type="button"
              onClick={() => onOpen(s.id)}
              className="group flex flex-1 flex-col rounded-lg border border-border bg-white p-3 text-left transition-colors hover:border-primary-300 hover:bg-primary-25"
              aria-label={`${s.label}: ${s.reached}${s.conversion !== undefined ? `, ${Math.round(s.conversion * 100)}% conversion` : ''}. Open the list.`}
            >
              <span className="flex items-center justify-between text-xs font-medium text-fg-muted">
                {s.label}
                {s.conversion !== undefined && <span className="rounded bg-gray-100 px-1 text-2xs tabular">{formatPct(s.conversion)}</span>}
              </span>
              <span className="mt-1 text-2xl font-semibold text-fg tabular">{formatCount(s.reached)}</span>
              <span className="mt-auto pt-2">
                <span className="block h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <span className={cx('block h-full rounded-full', s.id === 'opportunity' ? 'bg-gray-300' : 'bg-primary-500')} style={{ width: s.id === 'opportunity' ? '100%' : `${Math.max(4, (s.reached / max) * 100)}%` }} />
                </span>
                <span className="mt-1.5 block text-2xs text-fg-muted">{s.id === 'opportunity' ? 'open opportunities' : `${formatCount(s.now)} here now`}</span>
              </span>
            </button>
            {i < stages.length - 1 && <Icon name="chevronRight" size={16} className="hidden shrink-0 self-center text-fg-subtle xl:block" />}
          </li>
        ))}
      </ol>
    </Card>
  )
}

/* ---------- AI insights ---------- */
const INSIGHT_ICON: Record<Insight['kind'], Parameters<typeof Icon>[0]['name']> = { emerging: 'trendingUp', consolidate: 'layers', 'high-potential': 'star', stalled: 'clock', campaign: 'flag' }

function InsightsPanel({ insights, ideasCount }: { insights: Insight[]; ideasCount: number }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<Insight['kind'] | null>(insights[0]?.kind ?? null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshedAt, setRefreshedAt] = useState('today')
  const refresh = () => {
    setRefreshing(true)
    window.setTimeout(() => {
      setRefreshing(false)
      setRefreshedAt('just now')
    }, 900)
  }
  return (
    <section aria-label="AI insights" className="ih-ai-surface flex h-full flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <AiBadge>AI Insights</AiBadge>
          <p className="mt-1.5 text-xs text-fg-muted">
            From {formatCount(ideasCount)} ideas and {SEED_OPPORTUNITIES.length} opportunities · updated {refreshedAt}
          </p>
        </div>
        <Button size="sm" variant="ai-soft" icon="refresh" onClick={refresh} disabled={refreshing}>
          Refresh
        </Button>
      </div>
      {refreshing ? (
        <div className="flex flex-1 items-center justify-center py-12">
          <AiThinking label="Refreshing insights" />
        </div>
      ) : insights.length === 0 ? (
        <p className="mt-6 text-sm text-fg-muted">No insights for the current filters. Widen the filters to give the AI more data.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {insights.map((ins) => {
            const expanded = open === ins.kind
            return (
              <li key={ins.kind} className={cx('rounded-lg border bg-white transition-shadow', expanded ? 'border-ai-200 shadow-sm' : 'border-ai-100')}>
                <button type="button" onClick={() => setOpen(expanded ? null : ins.kind)} aria-expanded={expanded} className="flex w-full items-start gap-3 p-3 text-left">
                  <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-ai-50 text-ai-600">
                    <Icon name={INSIGHT_ICON[ins.kind]} size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-2xs font-semibold tracking-wide text-ai-700 uppercase">{INSIGHT_LABEL[ins.kind]}</span>
                    <span className="mt-0.5 block text-sm font-medium text-fg">{ins.headline}</span>
                  </span>
                  <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={16} className="mt-1 shrink-0 text-fg-subtle" />
                </button>
                {expanded && (
                  <div className="border-t border-ai-100 px-3 pt-2 pb-3">
                    <p className="text-xs text-fg-muted">{ins.evidence}</p>
                    <ul className="mt-2 space-y-1">
                      {ins.items.map((it) => (
                        <li key={it.id}>
                          <button type="button" onClick={() => navigate(it.to)} className="w-full rounded-md px-2 py-1.5 text-left hover:bg-ai-25">
                            <span className="block truncate text-sm text-fg">{it.title}</span>
                            <span className="block truncate text-xs text-fg-muted">{it.detail}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-2xs text-fg-subtle">Confidence {Math.round(ins.confidence * 100)}%</span>
                      {ins.action && (
                        <Button size="sm" variant="ai-soft" icon={null} iconRight="arrowRight" onClick={() => navigate(ins.action!.to)}>
                          {ins.action.label}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-auto pt-4 text-2xs text-fg-subtle">AI insights are suggestions. People make every decision.</p>
    </section>
  )
}

/* ---------- Page ---------- */
export function WorkspacePage() {
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const f = parseFilters(params)
  const enterprise = can(role, 'portfolio.viewEnterprise')

  // Respect record-level visibility (invite-only IdeaHubs), then apply the filters.
  const visibleHubs = useMemo(() => hubs.filter((h) => canSeeHub(h, role, user.name, joined)), [hubs, role, user.name, joined])
  const visibleIdeas = useMemo(() => {
    const ids = new Set(visibleHubs.map((h) => h.id))
    return all.filter((i) => ids.has(i.hubId) || i.author === user.name)
  }, [all, visibleHubs, user.name])

  const k = useMemo(() => computeKpis(visibleIdeas, visibleHubs, f), [visibleIdeas, visibleHubs, f])
  const ideas = useMemo(() => filterIdeas(visibleIdeas, f), [visibleIdeas, f])
  const opps = useMemo(() => filterOpportunities(SEED_OPPORTUNITIES, f), [f])
  const stages = useMemo(() => pipeline(ideas, opps), [ideas, opps])
  const insights = useMemo(() => workspaceInsights(visibleIdeas, visibleHubs, SEED_OPPORTUNITIES, f), [visibleIdeas, visibleHubs, f])
  const activity = useMemo(() => recentActivity(visibleIdeas, visibleHubs, f), [visibleIdeas, visibleHubs, f])
  const tasks = useMemo(() => pendingTasks(role, user.name, visibleIdeas, visibleHubs), [role, user.name, visibleIdeas, visibleHubs])
  const myIdeas = all.filter((i) => i.author === user.name && i.status !== 'Draft' && i.status !== 'Withdrawn')

  // Charts ignore their own dimension so the selected bar stays in context.
  const byFn = countBy(filterIdeas(visibleIdeas, { ...f, fn: '' }), (i) => i.fn)
  const byTheme = countBy(filterIdeas(visibleIdeas, { ...f, theme: '' }), (i) => i.theme)
  const byStatus = countBy(ideas, portfolioStatus)
  const hubOptions = visibleHubs.filter((h) => hubStatus(h) !== 'Draft' && (!f.theme || h.theme === f.theme) && (!f.fn || h.fn === f.fn))

  const setF = (patch: Partial<Filters>) =>
    setParams(
      () => {
        const next = liveSearchParams()
        for (const [key, v] of Object.entries(patch)) {
          if (!v || (key === 'period' && v === 'all')) next.delete(key)
          else next.set(key, String(v))
        }
        return next
      },
      { replace: true },
    )
  const toggle = <K extends 'theme' | 'fn'>(key: K, v: Filters[K]) => setF({ [key]: f[key] === v ? '' : v } as Partial<Filters>)

  const openIdeas = (stage: StageId | '', extra: Record<string, string> = {}, prefer: NavId[] = IDEA_LIST_PAGES) => {
    const t = targetFor(role, prefer)
    if (t) navigate(`${NAV_BY_ID[t].path}${filterQuery(f, { stage, ...extra })}`)
  }
  const openStage = (id: StageId) => (id === 'opportunity' ? navigate(`/discover${filterQuery({ ...f, period: 'all', hub: '' })}`) : openIdeas(id))
  const openStatus = (s: PortfolioStatus) => openIdeas('', { status: s })

  const chips: { key: keyof Filters; label: string }[] = []
  if (f.period !== 'all') chips.push({ key: 'period', label: PERIOD_LABEL[f.period] })
  if (f.theme) chips.push({ key: 'theme', label: THEME_NAME[f.theme] })
  if (f.fn) chips.push({ key: 'fn', label: FUNCTION_NAME[f.fn] })
  if (f.hub) chips.push({ key: 'hub', label: hubs.find((h) => h.id === f.hub)?.title ?? f.hub })
  const primary = PRIMARY_ACTION[role]

  return (
    <Page
      header={{
        title: 'Innovation Workspace',
        description: (
          <>
            Welcome back, {user.name}. {enterprise ? 'Enterprise view of innovation performance, pipeline, portfolio and AI insights.' : 'Innovation across the IdeaHubs you can see, and what needs your attention.'}
          </>
        ),
        meta: (
          <Badge tone="primary" dot>
            {ROLE_BY_ID[role].label}
          </Badge>
        ),
      }}
    >
      {/* Design language: hero banner with the role's main call to action */}
      <section aria-label="Get started" className="mb-[var(--layout-gap)] flex flex-col gap-3 rounded-xl px-5 py-4 shadow-sm [background:var(--hero-gradient)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-block rounded-md border border-primary-700/40 bg-white/70 px-1.5 py-0.5 text-2xs font-bold tracking-wide text-primary-900 uppercase">{HERO[role].mode}</span>
          <p className="mt-1.5 text-base font-semibold text-primary-800 sm:text-lg">{HERO[role].line}</p>
        </div>
        {primary && (
          <Button variant="primary" size="lg" icon={primary.icon} className="shrink-0 px-7!" onClick={() => navigate(primary.to)}>
            {primary.label}
          </Button>
        )}
      </section>
      {/* Filters */}
      <div className="ih-card mb-[var(--layout-gap)] p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select aria-label="Period" value={f.period} onChange={(e) => setF({ period: e.target.value as Period })} options={(Object.keys(PERIOD_LABEL) as Period[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
          <Select aria-label="Theme" value={f.theme} onChange={(e) => setF({ theme: e.target.value as ThemeId })} options={[{ value: '', label: 'All themes' }, ...THEMES.map((t) => ({ value: t.id, label: t.name }))]} />
          <Select aria-label="Business function" value={f.fn} onChange={(e) => setF({ fn: e.target.value as FunctionId })} options={[{ value: '', label: 'All functions' }, ...FUNCTIONS.map((x) => ({ value: x.id, label: x.name }))]} />
          <Select aria-label="IdeaHub" value={f.hub} onChange={(e) => setF({ hub: e.target.value })} options={[{ value: '', label: 'All IdeaHubs' }, ...hubOptions.map((h) => ({ value: h.id, label: h.title }))]} />
        </div>
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="text-xs text-fg-muted">Showing:</span>
            {chips.map((c) => (
              <Tag key={c.key} onRemove={() => setF({ [c.key]: c.key === 'period' ? 'all' : '' } as Partial<Filters>)}>
                {c.label}
              </Tag>
            ))}
            <button type="button" onClick={() => setParams(new URLSearchParams(), { replace: true })} className="text-xs font-medium text-link hover:underline">
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="mb-[var(--layout-gap)] grid grid-cols-2 gap-[var(--layout-gap)] md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Active IdeaHubs" icon="layers" value={formatCount(k.activeHubs)} hint={k.closingSoon ? `${k.closingSoon} closing soon` : 'None closing this week'} onClick={() => navigate(`/discover${filterQuery({ ...f, period: 'all', hub: '' }, { status: 'live' })}`)} />
        <StatCard label="Ideas submitted" icon="lightbulb" value={formatCount(k.submitted)} delta={delta(k.submittedDelta, k.deltaLabel)} hint={k.submittedDelta === undefined && f.period === 'all' ? `${formatCount(k.recentSubmitted)} ${k.recentLabel}` : undefined} onClick={() => openIdeas('submitted')} />
        <StatCard label="Under evaluation" icon="clipboardCheck" value={formatCount(k.underEvaluation)} hint={`${k.awaitingDecision} awaiting decision`} onClick={() => openIdeas('evaluation', { now: '1' }, ['evaluations', ...IDEA_LIST_PAGES])} />
        <StatCard label="Accepted ideas" icon="checkCircle" value={formatCount(k.accepted)} hint={`${formatPct(k.acceptanceRate)} of decided ideas`} onClick={() => openIdeas('approved', {}, ['demand', ...IDEA_LIST_PAGES])} />
        {enterprise ? (
          <>
            <StatCard label="Potential value" icon="rupee" value={formatCr(k.potentialCr)} hint={`a year, ${k.accepted} accepted ideas`} onClick={() => openIdeas('approved', { view: 'value' }, ['portfolio'])} />
            <StatCard label="Realized value" icon="trendingUp" value={formatCr(k.realizedCr)} hint={`${formatPct(k.potentialCr ? k.realizedCr / k.potentialCr : 0)} of potential, validated`} onClick={() => openIdeas('realized', {}, ['portfolio'])} />
          </>
        ) : (
          <>
            <StatCard label="My ideas" icon="user" value={formatCount(myIdeas.length)} hint={`${myIdeas.filter((i) => ['Accepted', 'InImplementation', 'Implemented'].includes(i.status)).length} accepted`} onClick={() => navigate('/ideas')} />
            <StatCard label="My open tasks" icon="checkCircle" value={formatCount(tasks.length)} hint={tasks.some((t) => t.urgent) ? 'Some are urgent' : 'Nothing urgent'} onClick={() => document.getElementById('my-tasks')?.scrollIntoView({ behavior: 'smooth' })} />
          </>
        )}
      </div>

      <div className="mb-[var(--layout-gap)]">
        <Pipeline stages={stages} onOpen={openStage} />
      </div>

      {ideas.length === 0 ? (
        <div className="ih-card mb-[var(--layout-gap)]">
          <EmptyState icon="barChart" title="No ideas match these filters" description="Try a longer period or remove a filter." action={<Button onClick={() => setParams(new URLSearchParams(), { replace: true })}>Clear filters</Button>} />
        </div>
      ) : (
        <div className="mb-[var(--layout-gap)] grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
          <div className="grid min-w-0 gap-[var(--layout-gap)] lg:grid-cols-2">
            <FunctionChart data={FUNCTIONS.map((x) => ({ id: x.id, name: x.name, count: byFn[x.id] ?? 0 })).filter((x) => x.count)} selected={f.fn} onSelect={(id) => toggle('fn', id)} />
            <ThemeChart data={THEMES.map((t) => ({ id: t.id, name: t.name, count: byTheme[t.id] ?? 0 })).filter((x) => x.count)} selected={f.theme} onSelect={(id) => toggle('theme', id)} />
            <ValueFeasibilityChart bubbles={valueFeasibility(ideas)} onOpen={(id) => navigate(`/ideas/${id}`)} />
            <PortfolioDonut data={PORTFOLIO_STATUSES.map((s) => ({ status: s, count: byStatus[s] ?? 0 }))} onSelect={openStatus} />
          </div>
          <InsightsPanel insights={insights} ideasCount={visibleIdeas.filter((i) => i.status !== 'Draft').length} />
        </div>
      )}

      <div className="grid gap-[var(--layout-gap)] lg:grid-cols-2">
        <Card flush>
          <CardHeader divider title="Recent activity" icon="history" description={`Latest across ${f.hub ? 'this IdeaHub' : 'your IdeaHubs'} · as of ${formatDate(APP_TODAY)}`} />
          {activity.length === 0 ? (
            <p className="px-[var(--card-pad)] py-8 text-center text-sm text-fg-muted">No activity for these filters.</p>
          ) : (
            <ul className="divide-y divide-border">
              {activity.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => navigate(a.to)} className="flex w-full items-start gap-3 px-[var(--card-pad)] py-3 text-left hover:bg-gray-50">
                    <span className={cx('mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full', a.ai ? 'bg-ai-50 text-ai-600' : 'bg-gray-100 text-fg-muted')}>{a.ai ? <AiSparkle size={13} /> : <Icon name={a.icon} size={14} />}</span>
                    <span className="min-w-0 flex-1 text-sm text-fg-secondary">
                      {a.actor && <span className="font-medium text-fg">{a.actor} </span>}
                      {a.actor ? a.text : a.text.charAt(0).toUpperCase() + a.text.slice(1)}
                    </span>
                    <span className="shrink-0 text-xs text-fg-subtle">{formatRelative(a.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card flush id="my-tasks">
          <CardHeader divider title="My pending tasks" icon="checkCircle" description={`For the ${ROLE_BY_ID[role].label} role`} />
          {tasks.length === 0 ? (
            <p className="px-[var(--card-pad)] py-8 text-center text-sm text-fg-muted">You're all caught up.</p>
          ) : (
            <ul className="divide-y divide-border">
              {tasks.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => navigate(t.to)} className="flex w-full items-start gap-3 px-[var(--card-pad)] py-3 text-left hover:bg-gray-50">
                    <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', t.urgent ? 'bg-warning-500' : 'bg-primary-300')} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-fg">{t.title}</span>
                      <span className="block text-xs text-fg-muted">{t.detail}</span>
                    </span>
                    {t.urgent && <Badge tone="warning">Urgent</Badge>}
                    <Icon name="chevronRight" size={16} className="mt-0.5 shrink-0 text-fg-subtle" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  )
}
