import type { BenefitRow } from '../../domain/benefits'
import { APP_TODAY } from '../../domain/dates'
import { formatCr } from '../../domain/format'
import type { Demand } from '../../domain/decision'
import type { IdeaRecord, IdeaStatus } from '../../domain/idea'
import { FUNCTION_NAME } from '../../mock/catalog'
import type { DecisionAdvice } from './decisionAdvisor'
import { similarity } from './similarity'

/**
 * SIMULATED AI Portfolio Advisor (spec AI-16). Deterministic rules over the same idea, demand and
 * benefit records the dashboard shows, so every finding can be traced to a number. A language
 * model would replace `portfolioAdvice` behind the same signature; the UI labels the output as
 * advisory.
 */

export type AdviceKind = 'quickWins' | 'strategic' | 'highRisk' | 'overlap' | 'resources' | 'scaling'

export const ADVICE_META: Record<AdviceKind, { title: string; icon: 'zap' | 'target' | 'alertTriangle' | 'layers' | 'users' | 'trendingUp'; blurb: string }> = {
  quickWins: { title: 'Quick wins', icon: 'zap', blurb: 'High impact, high feasibility, low cost and fast payback.' },
  strategic: { title: 'Strategic investments', icon: 'target', blurb: 'High impact that needs more time, money or capability.' },
  highRisk: { title: 'High-risk initiatives', icon: 'alertTriangle', blurb: 'Approved work with high delivery risk or benefits behind plan.' },
  overlap: { title: 'Overlapping ideas', icon: 'layers', blurb: 'Live ideas that solve the same problem in different places.' },
  resources: { title: 'Resource constraints', icon: 'users', blurb: 'Sponsors, functions and months that are overloaded.' },
  scaling: { title: 'Opportunities for scaling', icon: 'trendingUp', blurb: 'Delivered ideas whose results justify a wider roll-out.' },
}

export const ADVICE_KINDS = Object.keys(ADVICE_META) as AdviceKind[]

export interface AdviceItem {
  id: string
  title: string
  detail: string
  /** Ideas the finding is about (drill-down targets). */
  ideaIds: string[]
  metric?: string
  action: string
}

export interface PortfolioAdviceContext {
  ideas: IdeaRecord[]
  demands: Demand[]
  benefits: BenefitRow[]
  advise: (i: IdeaRecord) => DecisionAdvice
}

const IN_PLAY: IdeaStatus[] = ['Shortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested', 'Accepted']
const ACTIVE: IdeaStatus[] = ['Submitted', ...IN_PLAY, 'InImplementation']
const pct = (n: number) => `${Math.round(n * 100)}%`
const cr = formatCr
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const nextStep: Partial<Record<IdeaStatus, string>> = {
  Shortlisted: 'Start evaluation now',
  InEvaluation: 'Prioritise the evaluation',
  ForDecision: 'Fast-track the decision',
  MoreInfoRequested: 'Chase the requested information',
  Accepted: 'Raise the demand and start the pilot',
}

export function portfolioAdvice({ ideas, demands, benefits, advise }: PortfolioAdviceContext): Record<AdviceKind, AdviceItem[]> {
  const byId = new Map(ideas.map((i) => [i.id, i]))
  const value = (i: IdeaRecord) => i.potentialCr ?? 0

  /* Quick wins */
  const quickWins = ideas
    .filter((i) => IN_PLAY.includes(i.status) && (i.feasibility ?? 0) >= 3.5 && (i.impactScore ?? 0) >= 3.5)
    .map((i) => ({ i, a: advise(i) }))
    .filter(({ a }) => a.financial.costHighCr <= 1 && a.financial.paybackMonths[1] <= 12 && a.riskLevel !== 'High')
    .sort((x, y) => value(y.i) - value(x.i))
    .slice(0, 5)
    .map(({ i, a }) => ({
      id: `qw-${i.id}`,
      title: i.title,
      detail: `Feasibility ${i.feasibility?.toFixed(1)}, impact ${i.impactScore?.toFixed(1)}; costs up to ₹${a.financial.costHighCr} Cr and pays back within ${a.financial.paybackMonths[1]} months.`,
      ideaIds: [i.id],
      metric: `${cr(value(i))} / yr`,
      action: nextStep[i.status] ?? 'Prioritise',
    }))

  /* Strategic investments */
  const strategic = ideas
    .filter((i) => [...IN_PLAY, 'InImplementation'].includes(i.status) && (i.impactScore ?? 0) >= 3.8)
    .map((i) => ({ i, a: advise(i) }))
    .filter(({ i, a }) => (i.feasibility ?? 5) < 3.2 || a.financial.costHighCr > 1.5 || a.financial.paybackMonths[1] > 18)
    .sort((x, y) => value(y.i) - value(x.i))
    .slice(0, 5)
    .map(({ i, a }) => {
      const why = [(i.feasibility ?? 5) < 3.2 ? `feasibility ${i.feasibility?.toFixed(1)}` : '', a.financial.costHighCr > 1.5 ? `cost up to ₹${a.financial.costHighCr} Cr` : '', a.financial.paybackMonths[1] > 18 ? `payback up to ${a.financial.paybackMonths[1]} months` : ''].filter(Boolean)
      return { id: `si-${i.id}`, title: i.title, detail: `Impact ${i.impactScore?.toFixed(1)}, but ${why.join(', ')}. Fund it as a staged programme with a gate after the pilot.`, ideaIds: [i.id], metric: `${cr(value(i))} / yr`, action: 'Plan as a staged investment' }
    })

  /* High-risk initiatives */
  const behind = benefits.filter((b) => b.status === 'Behind' || b.status === 'At risk')
  const risky = ideas.filter((i) => (i.status === 'Accepted' || i.status === 'InImplementation') && advise(i).riskLevel === 'High' && !behind.some((b) => b.idea.id === i.id))
  const highRisk: AdviceItem[] = [
    ...behind
      .sort((a, b) => a.realization - a.elapsed - (b.realization - b.elapsed))
      .map((b) => ({
        id: `hr-b-${b.idea.id}`,
        title: b.idea.title,
        detail: `${pct(b.realization)} of the expected savings realised with ${pct(b.elapsed)} of the timeline gone (${b.status.toLowerCase()}).`,
        ideaIds: [b.idea.id],
        metric: `${cr(b.actualCr)} of ${cr(b.expectedCr)}`,
        action: 'Review the delivery plan with the sponsor',
      })),
    ...risky.map((i) => {
      const a = advise(i)
      return { id: `hr-r-${i.id}`, title: i.title, detail: `${a.risks.filter((r) => r.severity === 'High').length} high-severity risks open: ${a.risks[0]?.text ?? ''}`, ideaIds: [i.id], metric: 'High risk', action: 'Add mitigations as delivery conditions' }
    }),
  ].slice(0, 6)

  /* Overlapping ideas: pairs within a theme, across IdeaHubs or areas */
  const active = ideas.filter((i) => ACTIVE.includes(i.status))
  const pairs: { a: IdeaRecord; b: IdeaRecord; s: number }[] = []
  const byTheme = new Map<string, IdeaRecord[]>()
  for (const i of active) byTheme.set(i.theme, [...(byTheme.get(i.theme) ?? []), i])
  for (const list of byTheme.values())
    for (let x = 0; x < list.length; x++)
      for (let y = x + 1; y < list.length; y++) {
        const a = list[x]
        const b = list[y]
        if (a.linkedIdeas.includes(b.id) || b.linkedIdeas.includes(a.id)) continue
        const s = a.concept && a.concept === b.concept ? Math.max(0.6, similarity(a, b)) : similarity(a, b)
        if (s >= 0.6) pairs.push({ a, b, s })
      }
  const seen = new Set<string>()
  const overlap = pairs
    .sort((p, q) => q.s - p.s || value(q.a) + value(q.b) - value(p.a) - value(p.b))
    .filter((p) => {
      if (seen.has(p.a.id) || seen.has(p.b.id)) return false
      seen.add(p.a.id)
      seen.add(p.b.id)
      return true
    })
    .slice(0, 5)
    .map((p) => ({
      id: `ov-${p.a.id}-${p.b.id}`,
      title: `${p.a.title} · ${p.b.title}`,
      detail: `${pct(p.s)} similar. ${p.a.hubId === p.b.hubId ? 'Same IdeaHub' : 'Different IdeaHubs'}; ${p.a.author} and ${p.b.author} could combine their work.`,
      ideaIds: [p.a.id, p.b.id],
      metric: `${cr(value(p.a) + value(p.b))} combined`,
      action: p.a.status === 'ForDecision' || p.b.status === 'ForDecision' ? 'Consider a merge in Ideas for Demand' : 'Connect the two teams',
    }))

  /* Resource constraints */
  const resources: AdviceItem[] = []
  const live = demands.filter((d) => d.status !== 'Delivered' && byId.has(d.ideaId))
  const bySponsor = new Map<string, Demand[]>()
  for (const d of live) bySponsor.set(d.sponsor, [...(bySponsor.get(d.sponsor) ?? []), d])
  for (const [sponsor, list] of [...bySponsor.entries()].sort((a, b) => b[1].length - a[1].length))
    if (list.length >= 3) resources.push({ id: `rs-${sponsor}`, title: `${sponsor} sponsors ${list.length} open demands`, detail: `${list.filter((d) => d.status === 'In delivery').length} in delivery and ${list.filter((d) => d.status === 'Raised').length} raised. Executive attention is spread thin.`, ideaIds: list.map((d) => d.ideaId), metric: `${list.length} demands`, action: 'Share sponsorship or sequence the starts' })
  const delivering = ideas.filter((i) => i.status === 'InImplementation')
  const byFn = new Map<string, IdeaRecord[]>()
  for (const i of delivering) if (i.fn) byFn.set(i.fn, [...(byFn.get(i.fn) ?? []), i])
  for (const [fn, list] of [...byFn.entries()].sort((a, b) => b[1].length - a[1].length))
    if (list.length >= 3) resources.push({ id: `rf-${fn}`, title: `${FUNCTION_NAME[fn as keyof typeof FUNCTION_NAME] ?? fn} runs ${list.length} initiatives at once`, detail: 'The same teams carry change on top of daily operations; adoption suffers when too much lands together.', ideaIds: list.map((i) => i.id), metric: `${list.length} in delivery`, action: 'Stagger go-lives' })
  // Peak month of overlapping phases among open demands.
  const load = new Map<string, Set<string>>()
  for (const d of live)
    for (const ph of d.phases) {
      const [y0, m0] = ph.start.split('-').map(Number)
      const [y1, m1] = ph.end.split('-').map(Number)
      // Months the phase touches, as a running month index (year × 12 + month).
      for (let n = y0 * 12 + m0 - 1; n <= y1 * 12 + m1 - 1; n++) {
        const key = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`
        load.set(key, (load.get(key) ?? new Set()).add(d.ideaId))
      }
    }
  const peak = [...load.entries()].filter(([k]) => k >= APP_TODAY.slice(0, 7)).sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))[0]
  if (peak && peak[1].size >= 4) {
    const [y, m] = peak[0].split('-').map(Number)
    resources.push({ id: 'rm-peak', title: `${peak[1].size} demands overlap in ${MONTHS[m - 1]} ${y}`, detail: 'The busiest coming month in the planned timelines. Check that delivery teams, IT and change support can cover it.', ideaIds: [...peak[1]], metric: 'Peak month', action: 'Re-phase lower-priority demands' })
  }

  /* Scaling */
  const scaling = benefits
    .filter((b) => (b.idea.status === 'Implemented' || b.idea.status === 'InImplementation') && b.realization >= 0.8)
    .map((b) => {
      const family = ideas.filter((o) => o.id !== b.idea.id && ACTIVE.includes(o.status) && (b.idea.concept ? o.concept === b.idea.concept : similarity(b.idea, o) >= 0.5))
      return { b, family }
    })
    .filter((x) => x.family.length > 0)
    .sort((x, y) => y.family.length - x.family.length || y.b.actualCr - x.b.actualCr)
    .slice(0, 5)
    .map(({ b, family }) => ({
      id: `sc-${b.idea.id}`,
      title: b.idea.title,
      detail: `${pct(b.realization)} of its business case realised. ${family.length} similar idea${family.length > 1 ? 's' : ''} elsewhere could reuse the solution: ${family.slice(0, 3).map((f) => f.id).join(', ')}${family.length > 3 ? '…' : ''}.`,
      ideaIds: [b.idea.id, ...family.map((f) => f.id)],
      metric: `${cr(b.actualCr)} realised`,
      action: 'Roll out the proven solution',
    }))

  return { quickWins, strategic, highRisk, overlap, resources: resources.slice(0, 5), scaling }
}
