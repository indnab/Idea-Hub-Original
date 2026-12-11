import type { RoleId } from '../app/roles'
import { APP_TODAY, ageInDays, formatDate } from './dates'
import { hubStatus, isClosingSoon } from './ideahub'
import type { IdeaRecord, IdeaStatus } from './idea'
import type { FunctionId, IdeaHub, Opportunity, ThemeId } from './types'

/**
 * Innovation Workspace metrics (spec FR-WSP). Pure functions shared by the dashboard and the
 * filtered pages it links to, so a KPI and the list behind it always count the same way.
 */

/* ---------- Filters ---------- */

export type Period = '30d' | '90d' | '6m' | '12m' | 'all'
export const PERIOD_DAYS: Record<Period, number | null> = { '30d': 30, '90d': 90, '6m': 182, '12m': 365, all: null }
export const PERIOD_LABEL: Record<Period, string> = { '30d': 'Last 30 days', '90d': 'Last 90 days', '6m': 'Last 6 months', '12m': 'Last 12 months', all: 'All time' }

export interface Filters {
  period: Period
  theme: ThemeId | ''
  fn: FunctionId | ''
  hub: string
}

export const DEFAULT_FILTERS: Filters = { period: 'all', theme: '', fn: '', hub: '' }

export function parseFilters(p: URLSearchParams): Filters {
  const period = (p.get('period') ?? 'all') as Period
  return { period: period in PERIOD_DAYS ? period : 'all', theme: (p.get('theme') ?? '') as ThemeId | '', fn: (p.get('fn') ?? '') as FunctionId | '', hub: p.get('hub') ?? '' }
}

/** True when the URL carries dashboard filters (a KPI, pipeline or chart link). */
export function hasIdeaFilters(p: URLSearchParams): boolean {
  return ['stage', 'status', 'theme', 'fn', 'hub', 'period', 'stalled'].some((k) => p.has(k))
}

/** Query string for a filtered target page (only non-default values). */
export function filterQuery(f: Filters, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams()
  if (f.period !== 'all') q.set('period', f.period)
  if (f.theme) q.set('theme', f.theme)
  if (f.fn) q.set('fn', f.fn)
  if (f.hub) q.set('hub', f.hub)
  for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v)
  const s = q.toString()
  return s ? `?${s}` : ''
}

function inWindow(iso: string | undefined, fromDaysAgo: number | null, toDaysAgo = 0): boolean {
  if (!iso) return false
  const age = ageInDays(iso)
  return (fromDaysAgo === null || age < fromDaysAgo) && age >= toDaysAgo
}

/** Submitted (non-draft, not withdrawn) ideas matching the filters. */
export function filterIdeas(ideas: IdeaRecord[], f: Filters, window?: { from: number | null; to: number }): IdeaRecord[] {
  const from = window ? window.from : PERIOD_DAYS[f.period]
  const to = window?.to ?? 0
  return ideas.filter(
    (i) => i.status !== 'Draft' && i.status !== 'Withdrawn' && (!f.theme || i.theme === f.theme) && (!f.fn || i.fn === f.fn) && (!f.hub || i.hubId === f.hub) && inWindow(i.submittedAt, from, to),
  )
}

export function filterHubs(hubs: IdeaHub[], f: Filters): IdeaHub[] {
  return hubs.filter((h) => (!f.theme || h.theme === f.theme) && (!f.fn || h.fn === f.fn) && (!f.hub || h.id === f.hub))
}

export function filterOpportunities(list: Opportunity[], f: Filters): Opportunity[] {
  return list.filter((o) => o.status === 'Open' && (!f.theme || o.theme === f.theme) && (!f.fn || o.fn === f.fn) && inWindow(o.createdAt, PERIOD_DAYS[f.period]))
}

/* ---------- Pipeline stages ---------- */

export type StageId = 'opportunity' | 'submitted' | 'shortlisted' | 'evaluation' | 'approved' | 'implementation' | 'realized'

export const STAGES: { id: StageId; label: string }[] = [
  { id: 'opportunity', label: 'Opportunity' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'shortlisted', label: 'Shortlisted' },
  { id: 'evaluation', label: 'Evaluation' },
  { id: 'approved', label: 'Approved' },
  { id: 'implementation', label: 'Implementation' },
  { id: 'realized', label: 'Realized' },
]
export const STAGE_LABEL = Object.fromEntries(STAGES.map((s) => [s.id, s.label])) as Record<StageId, string>

const RANK: Record<IdeaStatus, number> = {
  Draft: 0,
  Withdrawn: 1,
  Submitted: 1,
  NotShortlisted: 1,
  Shortlisted: 2,
  InEvaluation: 3,
  ForDecision: 3,
  MoreInfoRequested: 3,
  Rejected: 3,
  Parked: 3,
  Merged: 3,
  Accepted: 4,
  InImplementation: 5,
  Implemented: 6,
}

/** The idea has reached this stage at some point (funnel count). */
export function reached(i: IdeaRecord, stage: StageId): boolean {
  const r = RANK[i.status]
  switch (stage) {
    case 'opportunity':
      return false
    case 'submitted':
      return r >= 1
    case 'shortlisted':
      return r >= 2
    case 'evaluation':
      return r >= 3
    case 'approved':
      return r >= 4
    case 'implementation':
      return r >= 5
    case 'realized':
      return (i.realizedCr ?? 0) > 0
  }
}

const CURRENT: Record<Exclude<StageId, 'opportunity'>, IdeaStatus[]> = {
  submitted: ['Submitted'],
  shortlisted: ['Shortlisted'],
  evaluation: ['InEvaluation', 'ForDecision', 'MoreInfoRequested'],
  approved: ['Accepted'],
  implementation: ['InImplementation'],
  realized: ['Implemented'],
}

/** The idea is in this stage right now. */
export function currentlyIn(i: IdeaRecord, stage: StageId): boolean {
  return stage !== 'opportunity' && CURRENT[stage].includes(i.status)
}

export interface StageCount {
  id: StageId
  label: string
  reached: number
  now: number
  /** Share of the previous stage's ideas that reached this stage. */
  conversion?: number
}

export function pipeline(ideas: IdeaRecord[], opportunities: Opportunity[]): StageCount[] {
  const out: StageCount[] = []
  for (const s of STAGES) {
    if (s.id === 'opportunity') {
      out.push({ id: s.id, label: s.label, reached: opportunities.length, now: opportunities.length })
      continue
    }
    const r = ideas.filter((i) => reached(i, s.id)).length
    const prev = out.at(-1)
    out.push({ id: s.id, label: s.label, reached: r, now: ideas.filter((i) => currentlyIn(i, s.id)).length, conversion: prev && prev.id !== 'opportunity' && prev.reached ? r / prev.reached : undefined })
  }
  return out
}

/* ---------- KPIs ---------- */

export interface Kpis {
  activeHubs: number
  closingSoon: number
  submitted: number
  underEvaluation: number
  awaitingDecision: number
  accepted: number
  acceptanceRate: number
  potentialCr: number
  realizedCr: number
  /** Comparison window for deltas, e.g. "vs prior 90 days". */
  deltaLabel: string
  /** Ideas submitted in the comparison window (shown when no % delta is meaningful). */
  recentSubmitted: number
  recentLabel: string
  submittedDelta?: number
  acceptedDelta?: number
}

const APPROVED: IdeaStatus[] = ['Accepted', 'InImplementation', 'Implemented']
const DECIDED: IdeaStatus[] = [...APPROVED, 'Rejected', 'Parked']

export function kpis(allIdeas: IdeaRecord[], hubs: IdeaHub[], f: Filters): Kpis {
  const ideas = filterIdeas(allIdeas, f)
  const live = filterHubs(hubs, f).filter((h) => hubStatus(h) === 'Live')
  const approved = ideas.filter((i) => APPROVED.includes(i.status))
  const decided = ideas.filter((i) => DECIDED.includes(i.status))
  // Deltas: the period against the one before it; "All time" compares the last 90 days with the 90 before.
  const span = PERIOD_DAYS[f.period] ?? 90
  const cur = filterIdeas(allIdeas, f, { from: span, to: 0 })
  const prev = filterIdeas(allIdeas, f, { from: span * 2, to: span })
  // A percentage on a tiny base is misleading, so deltas need at least 10 ideas in the earlier window.
  const pct = (a: number, b: number) => (b >= 10 ? (a - b) / b : undefined)
  return {
    activeHubs: live.length,
    closingSoon: live.filter(isClosingSoon).length,
    submitted: ideas.length,
    underEvaluation: ideas.filter((i) => currentlyIn(i, 'evaluation')).length,
    awaitingDecision: ideas.filter((i) => i.status === 'ForDecision' || i.status === 'MoreInfoRequested').length,
    accepted: approved.length,
    acceptanceRate: decided.length ? approved.length / decided.length : 0,
    potentialCr: approved.reduce((s, i) => s + (i.potentialCr ?? 0), 0),
    realizedCr: ideas.reduce((s, i) => s + (i.realizedCr ?? 0), 0),
    deltaLabel: f.period === 'all' ? 'vs prior 90 days' : 'vs prior period',
    recentSubmitted: cur.length,
    recentLabel: f.period === 'all' ? 'in the last 90 days' : 'in this period',
    submittedDelta: pct(cur.length, prev.length),
    acceptedDelta: pct(cur.filter((i) => APPROVED.includes(i.status)).length, prev.filter((i) => APPROVED.includes(i.status)).length),
  }
}

/* ---------- Breakdowns ---------- */

export function countBy<K extends string>(ideas: IdeaRecord[], key: (i: IdeaRecord) => K | '' | undefined): Record<K, number> {
  const out = {} as Record<K, number>
  for (const i of ideas) {
    const k = key(i)
    if (k) out[k] = (out[k] ?? 0) + 1
  }
  return out
}

export type PortfolioStatus = 'Submitted' | 'In evaluation' | 'Approved' | 'Implemented' | 'Parked' | 'Rejected'

export const PORTFOLIO_STATUSES: PortfolioStatus[] = ['Submitted', 'In evaluation', 'Approved', 'Implemented', 'Parked', 'Rejected']

/** Portfolio status mapping (spec §4.3); NotShortlisted counts as Rejected. */
export function portfolioStatus(i: IdeaRecord): PortfolioStatus {
  switch (i.status) {
    case 'Shortlisted':
    case 'InEvaluation':
    case 'ForDecision':
    case 'MoreInfoRequested':
      return 'In evaluation'
    case 'Accepted':
    case 'InImplementation':
      return 'Approved'
    case 'Implemented':
      return 'Implemented'
    case 'Parked':
      return 'Parked'
    // Merged ideas close without delivery of their own; their value is counted on the surviving idea.
    case 'Rejected':
    case 'NotShortlisted':
    case 'Merged':
      return 'Rejected'
    default:
      return 'Submitted'
  }
}

export type BubbleGroup = 'Shortlisted' | 'Evaluation' | 'Approved' | 'Delivering'
export interface Bubble {
  id: string
  title: string
  x: number
  y: number
  z: number
  group: BubbleGroup
  quadrant: 'Quick win' | 'Strategic investment' | 'Fill-in' | 'Reconsider'
}

export function quadrant(feasibility: number, impact: number): Bubble['quadrant'] {
  if (impact >= 3) return feasibility >= 3 ? 'Quick win' : 'Strategic investment'
  return feasibility >= 3 ? 'Fill-in' : 'Reconsider'
}

/** Ideas still in play from shortlisting onward, positioned by feasibility and impact (BR-VAL-04). */
export function valueFeasibility(ideas: IdeaRecord[]): Bubble[] {
  const group = (s: IdeaStatus): BubbleGroup | null =>
    s === 'Shortlisted' ? 'Shortlisted' : ['InEvaluation', 'ForDecision', 'MoreInfoRequested'].includes(s) ? 'Evaluation' : s === 'Accepted' ? 'Approved' : s === 'InImplementation' || s === 'Implemented' ? 'Delivering' : null
  return ideas.flatMap((i) => {
    const g = group(i.status)
    if (!g || i.feasibility === undefined || i.impactScore === undefined) return []
    return [{ id: i.id, title: i.title, x: i.feasibility, y: i.impactScore, z: Math.max(0.15, i.potentialCr ?? 0.3), group: g, quadrant: quadrant(i.feasibility, i.impactScore) }]
  })
}

/* ---------- Recent activity ---------- */

export interface ActivityItem {
  id: string
  at: string
  icon: 'layers' | 'lightbulb' | 'checkCircle' | 'clipboardCheck' | 'briefcase' | 'rupee' | 'x' | 'sparkles'
  text: string
  actor?: string
  to: string
  ai?: boolean
}

export function recentActivity(ideas: IdeaRecord[], hubs: IdeaHub[], f: Filters, limit = 8): ActivityItem[] {
  const items: ActivityItem[] = []
  const hubTitle = (id: string) => hubs.find((h) => h.id === id)?.title ?? id
  for (const h of filterHubs(hubs, f)) {
    if (h.launchedAt && hubStatus(h) !== 'Draft') items.push({ id: `hub-${h.id}`, at: h.schedule.submissionStart <= APP_TODAY ? h.schedule.submissionStart : h.launchedAt, icon: 'layers', text: `IdeaHub “${h.title}” ${h.schedule.submissionStart <= APP_TODAY ? 'opened for ideas' : `scheduled to open ${formatDate(h.schedule.submissionStart)}`}`, actor: h.moderator, to: `/discover/${h.id}` })
  }
  for (const i of filterIdeas(ideas, { ...f, period: 'all' })) {
    if (i.submittedAt) items.push({ id: `sub-${i.id}`, at: i.submittedAt, icon: 'lightbulb', text: `submitted “${i.title}” to ${hubTitle(i.hubId)}`, actor: i.author, to: `/ideas/${i.id}` })
    if (!i.statusSince || i.statusSince === i.submittedAt) continue
    const t = `“${i.title}”`
    const map: Partial<Record<IdeaStatus, [ActivityItem['icon'], string, boolean?]>> = {
      Shortlisted: ['checkCircle', `${t} was shortlisted`],
      InEvaluation: ['clipboardCheck', `Evaluation started for ${t}`],
      ForDecision: ['sparkles', `AI agents and evaluators finished reviewing ${t}${i.netScore ? ` (net score ${i.netScore.toFixed(1)})` : ''}`, true],
      Accepted: ['briefcase', `${t} was accepted and sent to demand`],
      Rejected: ['x', `${t} was not accepted`],
      InImplementation: ['briefcase', `Implementation started for ${t}`],
      Implemented: ['rupee', `${t} is delivering ₹${(i.realizedCr ?? 0).toFixed(2)} Cr validated value`],
    }
    const m = map[i.status]
    if (m) items.push({ id: `st-${i.id}`, at: i.statusSince, icon: m[0], text: m[1], to: `/ideas/${i.id}`, ai: m[2] })
  }
  return items.filter((x) => x.at <= APP_TODAY).sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id)).slice(0, limit)
}

/* ---------- Pending tasks per role ---------- */

export interface Task {
  id: string
  title: string
  detail: string
  to: string
  urgent?: boolean
}

export function pendingTasks(role: RoleId, userName: string, ideas: IdeaRecord[], hubs: IdeaHub[]): Task[] {
  const mine = ideas.filter((i) => i.author === userName)
  const myHubs = hubs.filter((h) => h.moderator === userName)
  const tasks: Task[] = []
  const live = hubs.filter((h) => hubStatus(h) === 'Live')
  switch (role) {
    case 'Moderator':
      for (const h of myHubs.filter(isClosingSoon)) tasks.push({ id: `close-${h.id}`, title: `Prepare the shortlist for ${h.title}`, detail: `Submissions close ${formatDate(h.schedule.submissionEnd)} · ${h.ideaCount} ideas`, to: `/discover/${h.id}`, urgent: true })
      for (const h of myHubs) {
        const waiting = ideas.filter((i) => i.hubId === h.id && i.status === 'Submitted' && hubStatus(h) === 'Closed').length
        if (waiting) tasks.push({ id: `sl-${h.id}`, title: `Shortlist ${waiting} ideas in ${h.title}`, detail: 'Voting has ended', to: `/discover/${h.id}`, urgent: true })
      }
      for (const h of myHubs.filter((x) => hubStatus(x) === 'Draft')) tasks.push({ id: `draft-${h.id}`, title: `Finish the draft IdeaHub “${h.title || h.id}”`, detail: 'Not launched yet', to: `/ideahubs/${h.id}/edit` })
      {
        const stalled = ideas.filter((i) => myHubs.some((h) => h.id === i.hubId) && i.status === 'InEvaluation' && i.statusSince && ageInDays(i.statusSince) > 21)
        if (stalled.length) tasks.push({ id: 'stalled', title: `Chase ${stalled.length} stalled evaluations`, detail: 'In evaluation for more than 3 weeks', to: '/evaluations?stage=evaluation&stalled=1' })
      }
      break
    case 'Ideator':
    case 'Contributor':
    case 'Voter': {
      for (const i of mine.filter((x) => x.status === 'MoreInfoRequested')) tasks.push({ id: `info-${i.id}`, title: `Respond to the information request on “${i.title}”`, detail: 'Requested by the Decision Maker', to: `/ideas/${i.id}/build`, urgent: true })
      for (const i of mine.filter((x) => x.status === 'Draft')) tasks.push({ id: `dr-${i.id}`, title: `Finish your draft “${i.title || i.id}”`, detail: `Saved ${formatDate(i.updatedAt)}`, to: `/ideas/${i.id}/build` })
      const voting = live.filter((h) => h.visibility === 'Public').slice(0, role === 'Voter' ? 3 : 1)
      for (const h of voting) tasks.push({ id: `vote-${h.id}`, title: `Vote on ideas in ${h.title}`, detail: `${h.ideaCount} ideas · closes ${formatDate(h.schedule.submissionEnd)}`, to: role === 'Voter' || role === 'Ideator' || role === 'Contributor' ? '/voting' : '/discover', urgent: isClosingSoon(h) })
      for (const i of ideas.filter((x) => x.author !== userName && x.contributors.some((c) => c.name === userName))) {
        const open = (i.actionItems ?? []).filter((a) => !a.done && a.owner === userName)
        tasks.unshift({ id: `co-${i.id}`, title: open[0] ? open[0].title : `Review “${i.title}”`, detail: `${i.author} invited you to “${i.title}”`, to: `/studio/${i.id}?tab=collaboration`, urgent: open.length > 0 })
      }
      break
    }
    case 'Evaluator': {
      const queue = ideas.filter((i) => i.status === 'InEvaluation' && (i.evaluators ?? []).includes(userName)).slice(0, 4)
      for (const i of queue) tasks.push({ id: `ev-${i.id}`, title: `Evaluate “${i.title}”`, detail: `${i.evaluationsDone ?? 0} evaluations submitted`, to: `/evaluations/${i.id}`, urgent: Boolean(i.statusSince && ageInDays(i.statusSince) > 21) })
      break
    }
    case 'DecisionMaker': {
      const forDecision = ideas.filter((i) => i.status === 'ForDecision').sort((a, b) => (b.netScore ?? 0) - (a.netScore ?? 0))
      for (const i of forDecision.slice(0, 4)) tasks.push({ id: `dec-${i.id}`, title: `Decide on “${i.title}”`, detail: `Net score ${i.netScore?.toFixed(1) ?? '—'}`, to: `/demand/${i.id}`, urgent: (i.netScore ?? 0) >= 4 })
      const delivering = ideas.filter((i) => i.status === 'InImplementation').length
      if (delivering) tasks.push({ id: 'val', title: `Validate realised value on ${delivering} demands`, detail: 'Monthly value entries are waiting', to: '/portfolio?tab=benefits&stage=implementation' })
      break
    }
    case 'Administrator':
      tasks.push({ id: 'agent', title: 'Review the Finance agent v3 draft', detail: 'Scoring guidance changed', to: '/admin' })
      tasks.push({ id: 'users', title: 'Assign roles to 4 new users', detail: 'Joined this week', to: '/admin' })
      break
  }
  return tasks.slice(0, 5)
}
