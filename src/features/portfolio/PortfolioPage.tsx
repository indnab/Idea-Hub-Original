import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { canOpen, NAV_BY_ID } from '../../app/navigation'
import { Page } from '../../components/layout/Page'
import { Badge, Tag } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, StatCard } from '../../components/ui/Card'
import { Segmented } from '../../components/ui/Choice'
import { Alert, EmptyState } from '../../components/ui/Feedback'
import { SearchInput, Select } from '../../components/ui/Input'
import { Tabs } from '../../components/ui/Tabs'
import { formatDate } from '../../domain/dates'
import { formatCount, formatCr, formatPct } from '../../domain/format'
import { hubStatus } from '../../domain/ideahub'
import { countBy, filterIdeas, parseFilters, PERIOD_LABEL, portfolioStatus, valueFeasibility, type Period, type PortfolioStatus } from '../../domain/metrics'
import type { FunctionId, ThemeId } from '../../domain/types'
import { cx } from '../../lib/cx'
import { liveSearchParams } from '../../lib/urlParams'
import { useAgentAvailable } from '../../store/agentStore'
import { FUNCTION_NAME, FUNCTIONS, THEME_NAME, THEMES } from '../../mock/catalog'
import { portfolioAdvice, type AdviceKind } from '../../services/ai/portfolioAdvisor'
import { DEMAND_STATUS_TONE, PRIORITY_TONE, useAdvisor } from '../demand/decisionUi'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { scoreTone } from '../review/reviewUi'
import { FunctionChart, ThemeChart, ValueFeasibilityChart } from '../workspace/WorkspaceCharts'
import { AdvisorPanel, AdvisorSummary } from './AdvisorPanel'
import { BenefitsSection } from './BenefitsSection'
import { BenefitsChart, LifecycleChart } from './PortfolioCharts'
import { PortfolioDrawer } from './PortfolioDrawer'
import { APPROVED, LIFECYCLE, LIFECYCLE_BY_ID, portfolioKpis, usePortfolioData } from './portfolioData'

type Tab = 'overview' | 'advisor' | 'benefits' | 'demands'
type DemandStage = 'all' | 'ready' | 'Raised' | 'In delivery' | 'Delivered'

/** Dashboard links use pipeline stage ids; map the ones that differ. */
const STAGE_ALIAS: Record<string, string> = { opportunity: '', realized: 'realized' }

/**
 * Innovation Portfolio (S-13): executive dashboard, AI Portfolio Advisor, benefits realisation and
 * the accepted ideas with their demand records. Every number comes from the same idea, demand and
 * benefit records as Ideas for Demand and the Innovation Workspace.
 */
export function PortfolioPage() {
  const item = NAV_BY_ID.portfolio
  const { scope, hubs, demandOf, benefitOf, enterprise, role } = usePortfolioData()
  const advise = useAdvisor()
  const advisorAgent = useAgentAvailable('portfolio-advisor')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const f = parseFilters(params)
  const rawStage = params.get('stage') ?? ''
  const stage = rawStage in STAGE_ALIAS ? STAGE_ALIAS[rawStage] : LIFECYCLE_BY_ID[rawStage] ? rawStage : ''
  const status = (params.get('status') ?? '') as PortfolioStatus | ''
  const tab = (params.get('tab') as Tab) || 'overview'
  const openId = params.get('idea')
  const focus = (params.get('focus') ?? undefined) as AdviceKind | undefined
  const [demandStage, setDemandStage] = useState<DemandStage>('all')
  const [q, setQ] = useState('')

  const setP = (patch: Record<string, string>) =>
    setParams(
      () => {
        const next = liveSearchParams()
        for (const [k, v] of Object.entries(patch)) {
          if (!v || (k === 'period' && v === 'all') || (k === 'tab' && v === 'overview')) next.delete(k)
          else next.set(k, v)
        }
        return next
      },
      { replace: true },
    )
  const toggle = (k: 'theme' | 'fn' | 'stage', v: string) => setP({ [k]: (k === 'stage' ? stage : f[k]) === v ? '' : v })

  // KPIs follow period, theme, function and IdeaHub; the lifecycle stage narrows the charts and lists.
  const base = useMemo(() => filterIdeas(scope, f), [scope, f])
  const inStage = useMemo(() => base.filter((i) => (!stage || LIFECYCLE_BY_ID[stage].statuses.includes(i.status)) && (!status || portfolioStatus(i) === status)), [base, stage, status])
  const k = portfolioKpis(base)
  const approved = useMemo(() => inStage.filter((i) => APPROVED.includes(i.status)), [inStage])
  const benefitRows = useMemo(() => approved.map(benefitOf), [approved, benefitOf])
  const advice = useMemo(
    () => portfolioAdvice({ ideas: inStage, demands: inStage.flatMap((i) => demandOf(i.id) ?? []), benefits: benefitRows, advise }),
    [inStage, benefitRows, demandOf, advise],
  )

  // Charts ignore their own dimension so the selected bar stays in context.
  const lifecycle = LIFECYCLE.map((s) => {
    const list = base.filter((i) => s.statuses.includes(i.status) && (!status || portfolioStatus(i) === status))
    return { id: s.id, label: s.label, count: list.length, valueCr: list.reduce((n, i) => n + (i.potentialCr ?? 0), 0) }
  })
  const stageOnly = (list: typeof scope) => list.filter((i) => (!stage || LIFECYCLE_BY_ID[stage].statuses.includes(i.status)) && (!status || portfolioStatus(i) === status))
  const byFn = countBy(stageOnly(filterIdeas(scope, { ...f, fn: '' })), (i) => i.fn)
  const byTheme = countBy(stageOnly(filterIdeas(scope, { ...f, theme: '' })), (i) => i.theme)
  const approvedByFn = stageOnly(filterIdeas(scope, { ...f, fn: '' })).filter((i) => APPROVED.includes(i.status))
  const benefitBars = FUNCTIONS.map((x) => {
    const list = approvedByFn.filter((i) => i.fn === x.id)
    return { id: x.id, name: x.name, potential: list.reduce((s, i) => s + (i.potentialCr ?? 0), 0), realized: list.reduce((s, i) => s + (i.realizedCr ?? 0), 0) }
  }).filter((x) => x.potential > 0)

  const hubOf = (id: string) => hubs.find((h) => h.id === id)
  const hubOptions = hubs.filter((h) => hubStatus(h) !== 'Draft' && scope.some((i) => i.hubId === h.id) && (!f.theme || h.theme === f.theme) && (!f.fn || h.fn === f.fn))
  const openIdea = (id: string) => setP({ idea: id })
  const openRow = openId ? scope.find((i) => i.id === openId) : undefined

  const chips: { key: string; label: string }[] = []
  if (f.period !== 'all') chips.push({ key: 'period', label: PERIOD_LABEL[f.period] })
  if (f.theme) chips.push({ key: 'theme', label: THEME_NAME[f.theme] })
  if (f.fn) chips.push({ key: 'fn', label: FUNCTION_NAME[f.fn] })
  if (f.hub) chips.push({ key: 'hub', label: hubOf(f.hub)?.title ?? f.hub })
  if (stage) chips.push({ key: 'stage', label: `Stage: ${LIFECYCLE_BY_ID[stage].label}` })
  if (status) chips.push({ key: 'status', label: `Portfolio: ${status}` })

  /* Accepted ideas and demands */
  const demandRows = approved
    .map((i) => ({ i, d: demandOf(i.id) }))
    .filter(({ i, d }) => (demandStage === 'all' || (d ? d.status : 'ready') === demandStage) && q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => `${i.title} ${i.id} ${d?.id ?? ''} ${d?.sponsor ?? ''}`.toLowerCase().includes(w)))
    .sort((a, b) => (a.d ? 1 : 0) - (b.d ? 1 : 0) || (b.d?.createdAt ?? b.i.statusSince ?? '').localeCompare(a.d?.createdAt ?? a.i.statusSince ?? ''))
  const dCount = (s: Exclude<DemandStage, 'all'>) => approved.filter((i) => (demandOf(i.id)?.status ?? 'ready') === s).length

  return (
    <Page
      header={{
        title: item.label,
        description: enterprise ? 'Executive view of the innovation portfolio: pipeline, value, AI advice and benefits realisation.' : 'Ideas you wrote, contribute to or evaluated, from submission to realised value.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: canOpen(role, 'demand') ? (
          <Button variant="secondary" icon="briefcase" onClick={() => navigate('/demand')}>
            Ideas for Demand
          </Button>
        ) : undefined,
      }}
    >
      {/* Filters */}
      <div className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Select aria-label="Period" value={f.period} onChange={(e) => setP({ period: e.target.value as Period })} options={(Object.keys(PERIOD_LABEL) as Period[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
        <Select aria-label="Theme" value={f.theme} onChange={(e) => setP({ theme: e.target.value })} options={[{ value: '', label: 'All themes' }, ...THEMES.map((t) => ({ value: t.id, label: t.name }))]} />
        <Select aria-label="Business function" value={f.fn} onChange={(e) => setP({ fn: e.target.value })} options={[{ value: '', label: 'All functions' }, ...FUNCTIONS.map((x) => ({ value: x.id, label: x.name }))]} />
        <Select aria-label="IdeaHub" value={f.hub} onChange={(e) => setP({ hub: e.target.value })} options={[{ value: '', label: 'All IdeaHubs' }, ...hubOptions.map((h) => ({ value: h.id, label: h.title }))]} />
        <Select aria-label="Lifecycle stage" value={stage} onChange={(e) => setP({ stage: e.target.value })} options={[{ value: '', label: 'All stages' }, ...LIFECYCLE.map((s) => ({ value: s.id, label: s.label }))]} />
      </div>
      {chips.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <Tag key={c.key} onRemove={() => setP({ [c.key]: '' })}>
              {c.label}
            </Tag>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setP({ period: '', theme: '', fn: '', hub: '', stage: '', status: '' })}>
            Clear all
          </Button>
        </div>
      )}

      {/* KPIs */}
      <div className="mb-[var(--layout-gap)] grid grid-cols-2 gap-[var(--layout-gap)] md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total ideas" value={formatCount(k.total)} icon="lightbulb" hint="submitted" onClick={() => setP({ stage: '', status: '', tab: 'overview' })} />
        <StatCard label="Approved ideas" value={formatCount(k.approved)} icon="checkCircle" hint={`${formatPct(k.acceptance)} of decided`} onClick={() => setP({ tab: 'demands', stage: '' })} />
        <StatCard label="Potential value" value={formatCr(k.potentialCr)} icon="rupee" hint="a year, approved ideas" onClick={() => setP({ tab: 'benefits' })} />
        <StatCard label="Realised value" value={formatCr(k.realizedCr)} icon="trendingUp" hint={`${k.potentialCr ? formatPct(k.realizedCr / k.potentialCr) : '—'} of potential`} onClick={() => setP({ tab: 'benefits' })} />
        <StatCard label="Under implementation" value={formatCount(k.underImplementation)} icon="wrench" hint={`${k.implemented} implemented`} onClick={() => setP({ stage: 'implementation' })} />
        <StatCard label="Portfolio conversion" value={formatPct(k.conversion, 1)} icon="barChart" hint="submitted → approved" />
      </div>

      <Tabs
        ariaLabel="Innovation Portfolio"
        className="mb-[var(--layout-gap)]"
        value={tab}
        onChange={(t) => setP({ tab: t, focus: '' })}
        items={[
          { id: 'overview', label: 'Overview', icon: 'pieChart' },
          { id: 'advisor', label: 'AI Portfolio Advisor', icon: 'sparkles' },
          { id: 'benefits', label: 'Benefits realisation', icon: 'rupee', count: benefitRows.filter((r) => r.status !== 'Not started').length },
          { id: 'demands', label: 'Accepted ideas and demands', icon: 'layers', count: approved.length },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-[var(--layout-gap)]">
          {advisorAgent.ok ? <AdvisorSummary advice={advice} onOpen={(kind) => setP({ tab: 'advisor', focus: kind })} /> : <Alert tone="info" title="AI Portfolio Advisor unavailable">{advisorAgent.reason}</Alert>}
          <div className="grid gap-[var(--layout-gap)] xl:grid-cols-2">
            <ValueFeasibilityChart bubbles={valueFeasibility(inStage)} onOpen={openIdea} description="Shortlisted to delivering · bubble size = potential value · select a bubble for details" />
            <LifecycleChart data={lifecycle} selected={stage} onSelect={(id) => toggle('stage', id)} />
            <FunctionChart title="Portfolio by business function" description="Ideas in the filtered portfolio · select a bar to filter" data={FUNCTIONS.map((x) => ({ id: x.id, name: x.name, count: byFn[x.id] ?? 0 })).filter((x) => x.count)} selected={f.fn} onSelect={(id: FunctionId) => toggle('fn', id)} />
            <ThemeChart title="Portfolio by strategic theme" description="Ideas in the filtered portfolio · select a column to filter" data={THEMES.map((t) => ({ id: t.id, name: t.name, count: byTheme[t.id] ?? 0 })).filter((x) => x.count)} selected={f.theme} onSelect={(id: ThemeId) => toggle('theme', id)} />
          </div>
          <BenefitsChart data={benefitBars} onSelect={(id) => toggle('fn', id)} />
        </div>
      )}

      {tab === 'advisor' && !advisorAgent.ok && <Alert tone="info" title="AI Portfolio Advisor unavailable">{advisorAgent.reason}</Alert>}
      {tab === 'advisor' && advisorAgent.ok && <AdvisorPanel advice={advice} focus={focus} onOpenIdea={openIdea} ideaTitle={(id) => scope.find((i) => i.id === id)?.title ?? id} />}

      {tab === 'benefits' && <BenefitsSection rows={benefitRows} onOpen={openIdea} />}

      {tab === 'demands' && (
        <Card flush className="overflow-hidden">
          <CardHeader
            divider
            title="Accepted ideas and demands"
            icon="layers"
            actions={
              <div className="hidden lg:block">
                <Segmented<DemandStage>
                  size="sm"
                  ariaLabel="Demand stage"
                  value={demandStage}
                  onChange={setDemandStage}
                  options={[
                    { value: 'all', label: `All (${approved.length})` },
                    { value: 'ready', label: `Ready for demand (${dCount('ready')})` },
                    { value: 'Raised', label: `Raised (${dCount('Raised')})` },
                    { value: 'In delivery', label: `In delivery (${dCount('In delivery')})` },
                    { value: 'Delivered', label: `Delivered (${dCount('Delivered')})` },
                  ]}
                />
              </div>
            }
          />
          <div className="border-b border-border px-[var(--card-pad)] py-3">
            <SearchInput aria-label="Search accepted ideas" placeholder="Search by idea, demand or sponsor" size="sm" value={q} onChange={(e) => setQ(e.target.value)} className="sm:w-80" />
          </div>
          {demandRows.length === 0 ? (
            <EmptyState icon="pieChart" title="Nothing here yet" description="Ideas appear here when a Decision Maker accepts them." />
          ) : (
            <div className="ih-scroll overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <caption className="sr-only">Accepted ideas and demands</caption>
                <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left font-medium">Idea</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Net score</th>
                    <th scope="col" className="px-3 py-2.5 text-left font-medium">Demand</th>
                    <th scope="col" className="px-3 py-2.5 text-left font-medium">Sponsor</th>
                    <th scope="col" className="px-3 py-2.5 text-left font-medium">Timeline</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Potential</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Realised</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {demandRows.slice(0, 100).map(({ i, d }) => (
                    <tr key={i.id} className="cursor-pointer hover:bg-[var(--table-row-hover)]" onClick={() => openIdea(i.id)}>
                      <td className="max-w-[340px] px-4 py-3">
                        <span className="block font-medium text-fg">{d?.title ?? i.title}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
                          {i.id} · {hubOf(i.hubId)?.title} <IdeaStatusBadge status={i.status} />
                        </span>
                      </td>
                      <td className={cx('px-3 py-3 text-right font-semibold tabular', i.netScore !== undefined && scoreTone(i.netScore))}>{i.netScore?.toFixed(1) ?? '—'}</td>
                      <td className="px-3 py-3">
                        {d ? (
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-medium tabular">{d.id}</span>
                            <Badge tone={DEMAND_STATUS_TONE[d.status]} size="sm" dot>
                              {d.status}
                            </Badge>
                            <Badge tone={PRIORITY_TONE[d.priority]} size="sm">
                              {d.priority}
                            </Badge>
                          </span>
                        ) : (
                          <Badge tone="warning" size="sm" dot>
                            Ready for demand
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-fg-secondary">{d?.sponsor ?? '—'}</td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap text-fg-secondary">{d ? `${formatDate(d.phases[0].start)} – ${formatDate(d.phases.at(-1)!.end)}` : '—'}</td>
                      <td className="px-3 py-3 text-right tabular">{formatCr(i.potentialCr ?? 0)}</td>
                      <td className="px-3 py-3 text-right tabular">{i.realizedCr ? formatCr(i.realizedCr) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <PortfolioDrawer row={openRow ? benefitOf(openRow) : null} hubTitle={openRow ? hubOf(openRow.hubId)?.title : undefined} onClose={() => setP({ idea: '' })} />
    </Page>
  )
}

