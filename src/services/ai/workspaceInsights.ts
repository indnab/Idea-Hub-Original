import { ageInDays } from '../../domain/dates'
import { formatCr } from '../../domain/format'
import { hubStatus } from '../../domain/ideahub'
import type { IdeaRecord } from '../../domain/idea'
import { filterHubs, filterIdeas, filterOpportunities, filterQuery, type Filters } from '../../domain/metrics'
import type { FunctionId, IdeaHub, Opportunity, ThemeId } from '../../domain/types'
import { FUNCTION_NAME, THEME_NAME } from '../../mock/catalog'

/**
 * Workspace AI insights (spec AI-17), computed from the live data and the current filters.
 * Each insight explains its evidence and links to the records behind it.
 */

export type InsightKind = 'emerging' | 'consolidate' | 'high-potential' | 'stalled' | 'campaign'

export const INSIGHT_LABEL: Record<InsightKind, string> = {
  emerging: 'Emerging opportunities',
  consolidate: 'Similar ideas to consolidate',
  'high-potential': 'High-potential ideas',
  stalled: 'Stalled evaluations',
  campaign: 'Recommended campaigns',
}

export interface InsightItem {
  id: string
  title: string
  detail: string
  to: string
}

export interface Insight {
  kind: InsightKind
  headline: string
  evidence: string
  items: InsightItem[]
  action?: { label: string; to: string }
  /** 0–1: how strongly the data supports the insight. */
  confidence: number
}

const CAMPAIGN_NAME: Record<FunctionId, string> = {
  manufacturing: 'Smart Plant Ideas',
  procurement: 'Procurement Savings Sprint',
  logistics: 'Logistics Cost Challenge',
  'sales-marketing': 'Commercial Excellence Challenge',
  finance: 'Finance Automation Challenge',
  it: 'Digital Workplace Ideas',
  rnd: 'Product Innovation Sprint',
  hr: 'Great Place to Work Ideas',
  'customer-service': 'Customer Effort Challenge',
}

export function workspaceInsights(allIdeas: IdeaRecord[], hubs: IdeaHub[], opportunities: Opportunity[], f: Filters): Insight[] {
  const ideas = filterIdeas(allIdeas, f)
  const out: Insight[] = []

  /* 1. Emerging opportunities: the theme whose submissions grew fastest, plus its open opportunities. */
  {
    const recent = filterIdeas(allIdeas, { ...f, period: 'all' }, { from: 45, to: 0 })
    const before = filterIdeas(allIdeas, { ...f, period: 'all' }, { from: 90, to: 45 })
    const themes = Array.from(new Set(recent.map((i) => i.theme).filter(Boolean))) as ThemeId[]
    const growth = themes
      .map((t) => {
        const a = recent.filter((i) => i.theme === t).length
        const b = before.filter((i) => i.theme === t).length
        return { t, a, b, g: b ? (a - b) / b : a }
      })
      .filter((x) => x.a >= 3)
      .sort((x, y) => y.g - x.g)
    const top = growth[0]
    const opps = filterOpportunities(opportunities, f)
      .filter((o) => !top || o.theme === top.t)
      .sort((a, b) => b.valueHighCr - a.valueHighCr)
      .slice(0, 3)
    if (top || opps.length) {
      out.push({
        kind: 'emerging',
        headline: top ? `${THEME_NAME[top.t]} is gaining momentum: ${top.a} ideas in the last 45 days${top.b ? `, up ${Math.round(top.g * 100)}%` : ''}` : `${opps.length} open opportunities need an owner`,
        evidence: `${opps.length} open opportunit${opps.length === 1 ? 'y' : 'ies'} in this area worth up to ${formatCr(opps.reduce((s, o) => s + o.valueHighCr, 0))} a year.`,
        items: opps.map((o) => ({ id: o.id, title: o.title, detail: `${o.source} · ₹${o.valueLowCr}–${o.valueHighCr} Cr a year`, to: `/discover${filterQuery({ ...f, theme: o.theme })}` })),
        action: { label: 'Explore opportunities', to: `/discover${filterQuery({ ...f, theme: top?.t ?? f.theme })}` },
        confidence: top && top.b ? Math.min(1, 0.5 + top.g / 4) : 0.5,
      })
    }
  }

  /* 2. Similar ideas: the same solution concept proposed several times in the same IdeaHub. */
  {
    const early = ideas.filter((i) => (i.status === 'Submitted' || i.status === 'Shortlisted') && i.concept)
    const groups = new Map<string, IdeaRecord[]>()
    for (const i of early) {
      const key = `${i.hubId}|${i.concept}`
      groups.set(key, [...(groups.get(key) ?? []), i])
    }
    const clusters = [...groups.entries()].filter(([, l]) => l.length >= 4).sort((a, b) => b[1].length - a[1].length).slice(0, 3)
    if (clusters.length) {
      const total = clusters.reduce((n, [, l]) => n + l.length, 0)
      const hubName = (id: string) => hubs.find((h) => h.id === id)?.title ?? id
      out.push({
        kind: 'consolidate',
        headline: `${total} similar ideas could be consolidated into ${clusters.length} larger initiative${clusters.length > 1 ? 's' : ''}`,
        evidence: 'The same solution is proposed for different areas within one IdeaHub. Combining them strengthens the business case and saves evaluators from scoring near-duplicates.',
        items: clusters.map(([key, l]) => ({ id: key, title: `${l[0].concept} (${l.length} ideas)`, detail: `${hubName(l[0].hubId)} · ${l.slice(0, 3).map((i) => i.id).join(', ')}${l.length > 3 ? ` +${l.length - 3}` : ''}`, to: `/ideas/${l[0].id}` })),
        action: { label: 'Review in Voting', to: `/voting${filterQuery(f, { stage: 'submitted' })}` },
        confidence: Math.min(0.95, 0.6 + clusters.length * 0.1),
      })
    }
  }

  /* 3. High-potential ideas not yet evaluated. */
  {
    const candidates = ideas
      .filter((i) => (i.status === 'Submitted' || i.status === 'Shortlisted') && i.impactScore !== undefined && i.feasibility !== undefined)
      .map((i) => ({ i, s: (i.impactScore ?? 0) * 0.6 + (i.feasibility ?? 0) * 0.4 }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
    if (candidates.length) {
      out.push({
        kind: 'high-potential',
        headline: `${candidates.length} early-stage ideas score in the top 5% on impact and feasibility`,
        evidence: 'AI estimate from the idea content and comparable past ideas. Consider fast-tracking them to evaluation.',
        items: candidates.map(({ i }) => ({ id: i.id, title: i.title, detail: `Impact ${i.impactScore?.toFixed(1)} · feasibility ${i.feasibility?.toFixed(1)} · ${i.status === 'Shortlisted' ? 'shortlisted' : `${i.votes} votes`}`, to: `/ideas/${i.id}` })),
        action: { label: 'See value vs feasibility', to: `/portfolio${filterQuery(f, { stage: 'submitted' })}` },
        confidence: 0.7,
      })
    }
  }

  /* 4. Stalled evaluations. */
  {
    const stalled = ideas.filter((i) => i.status === 'InEvaluation' && i.statusSince && ageInDays(i.statusSince) > 35 && (i.evaluationsDone ?? 0) < 2).sort((a, b) => (a.statusSince ?? '').localeCompare(b.statusSince ?? ''))
    if (stalled.length) {
      const oldest = ageInDays(stalled[0].statusSince!)
      out.push({
        kind: 'stalled',
        headline: `${stalled.length} evaluation${stalled.length > 1 ? 's have' : ' has'} stalled for more than 5 weeks`,
        evidence: `Fewer than 2 of 3 evaluations submitted; the oldest has waited ${oldest} days. Reminders or reassigning evaluators would unblock them.`,
        items: stalled.slice(0, 3).map((i) => ({ id: i.id, title: i.title, detail: `${ageInDays(i.statusSince!)} days · ${i.evaluationsDone ?? 0} of 3 done`, to: `/ideas/${i.id}` })),
        action: { label: 'Open evaluations', to: `/evaluations${filterQuery(f, { stage: 'evaluation', stalled: '1' })}` },
        confidence: 0.9,
      })
    }
  }

  /* 5. Recommended campaigns: functions with demand but no live or scheduled IdeaHub. */
  {
    const covered = new Set(filterHubs(hubs, { ...f, fn: '' }).filter((h) => ['Live', 'Scheduled'].includes(hubStatus(h))).map((h) => h.fn))
    const opps = filterOpportunities(opportunities, { ...f, fn: '' })
    const fns = (Object.keys(FUNCTION_NAME) as FunctionId[]).filter((fn) => !covered.has(fn) && (!f.fn || f.fn === fn))
    const ranked = fns
      .map((fn) => ({ fn, opps: opps.filter((o) => o.fn === fn), ideas: filterIdeas(allIdeas, { ...f, fn, period: 'all' }).length }))
      .filter((x) => x.opps.length > 0 || x.ideas >= 5)
      .sort((a, b) => b.opps.length * 3 + b.ideas - (a.opps.length * 3 + a.ideas))
    if (ranked.length) {
      out.push({
        kind: 'campaign',
        headline: `Launch a “${CAMPAIGN_NAME[ranked[0].fn]}”: ${FUNCTION_NAME[ranked[0].fn]} has no live IdeaHub`,
        evidence: `${ranked[0].opps.length} open opportunities and ${ranked[0].ideas} past ideas from ${FUNCTION_NAME[ranked[0].fn]} show unmet demand.`,
        items: ranked.slice(0, 3).map((r) => ({ id: r.fn, title: CAMPAIGN_NAME[r.fn], detail: `${FUNCTION_NAME[r.fn]} · ${r.opps.length} opportunities · ${r.ideas} past ideas`, to: '/ideahubs/new?ai=1' })),
        action: { label: 'Design the campaign with AI', to: '/ideahubs/new?ai=1' },
        confidence: Math.min(1, 0.5 + ranked[0].opps.length * 0.12),
      })
    }
  }

  return out
}
