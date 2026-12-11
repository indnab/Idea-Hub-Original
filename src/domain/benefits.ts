import { can } from '../app/permissions'
import type { RoleId } from '../app/roles'
import { APP_TODAY } from './dates'
import type { Demand } from './decision'
import type { IdeaRecord } from './idea'

/**
 * Benefits realisation for accepted ideas (spec §4.4, BR-VAL-01..05). Pure functions, so the
 * portfolio KPIs, the benefits table and the drill-down all compute values the same way.
 * Money is ₹ crore a year throughout: expected = the idea's potential value, actual = its
 * realised value (the single source used by every dashboard).
 */

export interface KpiPlan {
  name: string
  unit: string
  /** Which way is better. */
  direction: 'lower' | 'higher'
  baseline: number
  target: number
  /** 'idea' when taken from the idea's own success metric. */
  source: 'idea' | 'template'
}

export interface BenefitEntry {
  id: string
  ideaId: string
  /** ISO timestamp */
  at: string
  by: string
  actualKpi: number
  /** ₹ crore a year, annualised run-rate */
  actualSavingsCr: number
  note: string
}

export type BenefitStatus = 'Not started' | 'On track' | 'At risk' | 'Behind' | 'Achieved'

export interface BenefitRow {
  idea: IdeaRecord
  demand?: Demand
  kpi: KpiPlan
  /** Undefined until delivery has started. */
  actualKpi?: number
  expectedCr: number
  actualCr: number
  /** actual ÷ expected savings (0–n; above 1 means ahead of the business case). */
  realization: number
  /** Share of the KPI gap (baseline → target) closed so far. */
  kpiProgress: number
  /** Share of the demand timeline elapsed today. */
  elapsed: number
  status: BenefitStatus
  lastUpdate?: string
  entries: BenefitEntry[]
}

export const DELIVERING = ['InImplementation', 'Implemented'] as const

/** Deterministic 0–1 from an id, so seed KPIs are stable across reloads. */
function unit01(id: string, salt = 0): number {
  let h = 2166136261 ^ salt
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** KPI templates per innovation category: [name, unit, direction, baseline range, improvement range]. */
const TEMPLATE: Record<string, [string, string, 'lower' | 'higher', [number, number], [number, number]]> = {
  'Cost reduction': ['Cost per unit', '₹', 'lower', [420, 1800], [0.08, 0.2]],
  'Process improvement': ['Cycle time', 'hours', 'lower', [18, 96], [0.2, 0.4]],
  'Digital transformation': ['Transactions automated', '%', 'higher', [12, 40], [0.35, 0.5]],
  'Customer experience': ['On-time delivery', '%', 'higher', [78, 88], [0.06, 0.1]],
  Sustainability: ['CO₂ emissions', 't / yr', 'lower', [1200, 9000], [0.12, 0.3]],
  'New product or service': ['Customer adoption', '%', 'higher', [0, 5], [0.25, 0.4]],
  'Business model': ['Recurring revenue share', '%', 'higher', [4, 12], [0.1, 0.2]],
}

/**
 * Baseline and target KPI from the approved business case. Uses the idea's first success metric
 * when its target is numeric ("≥ 95%" absolute, "-35%" relative to an indexed baseline of 100);
 * otherwise a category template with a stable, idea-specific baseline.
 */
export function kpiPlan(idea: IdeaRecord): KpiPlan {
  const m = idea.metrics.find((x) => x.name.trim() && /\d/.test(x.target))
  if (m) {
    const abs = m.target.match(/[≥>]=?\s*(\d+(?:\.\d+)?)\s*%/)
    const rel = m.target.match(/([-+−])\s*(\d+(?:\.\d+)?)\s*%/)
    if (abs) {
      const target = Number(abs[1])
      return { name: m.name, unit: '%', direction: 'higher', baseline: r1(Math.max(0, target - 8 - unit01(idea.id) * 10)), target, source: 'idea' }
    }
    if (rel) {
      const pct = Number(rel[2]) / 100
      const down = rel[1] !== '+'
      return { name: `${m.name} (index)`, unit: 'index', direction: down ? 'lower' : 'higher', baseline: 100, target: r1(down ? 100 * (1 - pct) : 100 * (1 + pct)), source: 'idea' }
    }
  }
  const [name, unitName, direction, [b0, b1], [g0, g1]] = TEMPLATE[idea.category] ?? TEMPLATE['Process improvement']
  const baseline = r1(b0 + (b1 - b0) * unit01(idea.id, 1))
  const gain = g0 + (g1 - g0) * unit01(idea.id, 2)
  const target = direction === 'lower' ? r1(baseline * (1 - gain)) : r1(unitName === '%' ? Math.min(99, baseline + Math.max(5, (100 - baseline) * gain)) : baseline * (1 + gain))
  return { name, unit: unitName, direction, baseline, target, source: 'template' }
}

const DAY = 86_400_000
const ms = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)

/** Share of the demand's planned timeline elapsed today (0–1). */
export function elapsedShare(d: Demand | undefined, today = APP_TODAY): number {
  if (!d?.phases.length) return 0
  const start = ms(d.phases[0].start)
  const end = ms(d.phases.at(-1)!.end) + DAY
  return Math.max(0, Math.min(1, (ms(today) - start) / Math.max(DAY, end - start)))
}

export function benefitRow(idea: IdeaRecord, demand: Demand | undefined, entries: BenefitEntry[]): BenefitRow {
  const kpi = kpiPlan(idea)
  const mine = entries.filter((e) => e.ideaId === idea.id).sort((a, b) => a.at.localeCompare(b.at))
  const last = mine.at(-1)
  const delivering = (DELIVERING as readonly string[]).includes(idea.status)
  const expectedCr = idea.potentialCr ?? 0
  const actualCr = idea.realizedCr ?? 0
  const realization = expectedCr > 0 ? actualCr / expectedCr : 0
  // Seed ideas without a recorded entry: the KPI moved in line with the savings realised.
  const actualKpi = last ? last.actualKpi : delivering ? r1(kpi.baseline + (kpi.target - kpi.baseline) * Math.min(1.2, realization)) : undefined
  const gap = kpi.target - kpi.baseline
  const kpiProgress = actualKpi === undefined || gap === 0 ? 0 : (actualKpi - kpi.baseline) / gap
  const elapsed = idea.status === 'Implemented' ? 1 : elapsedShare(demand)
  let status: BenefitStatus
  if (!delivering) status = 'Not started'
  // Delivered ideas within 15% of the business case count as achieved.
  else if (realization >= 1 || (idea.status === 'Implemented' && realization >= 0.85)) status = 'Achieved'
  else if (realization >= elapsed * 0.8) status = 'On track'
  else if (realization >= elapsed * 0.5) status = 'At risk'
  else status = 'Behind'
  return { idea, demand, kpi, actualKpi, expectedCr, actualCr, realization, kpiProgress, elapsed, status, lastUpdate: last?.at ?? (delivering ? idea.statusSince : undefined), entries: mine }
}

export interface ActualsInput {
  ideaId: string
  actualKpi: number
  actualSavingsCr: number
  note: string
}

/** BR-VAL-02: value is recorded by authorised roles, on ideas in delivery, with evidence. */
export function recordBlock(role: RoleId, idea: IdeaRecord | undefined): { ok: true } | { ok: false; reason: string } {
  if (!can(role, 'value.record')) return { ok: false, reason: 'Your role can’t record realised benefits.' }
  if (!idea) return { ok: false, reason: 'Idea not found.' }
  if (!(DELIVERING as readonly string[]).includes(idea.status)) return { ok: false, reason: 'Benefits are recorded once delivery has started.' }
  return { ok: true }
}

export function validateActuals(a: ActualsInput, expectedCr: number): string[] {
  const out: string[] = []
  if (!Number.isFinite(a.actualKpi)) out.push('Enter the actual KPI value.')
  if (!Number.isFinite(a.actualSavingsCr) || a.actualSavingsCr < 0) out.push('Actual savings must be zero or more.')
  else if (expectedCr > 0 && a.actualSavingsCr > expectedCr * 3) out.push('Actual savings are more than three times the business case; check the figure.')
  if (a.note.trim().length < 10) out.push('Add the evidence or source (at least 10 characters).')
  return out
}

export function formatKpi(v: number | undefined, unit: string): string {
  if (v === undefined) return '—'
  const n = Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-IN') : String(r1(v))
  return unit === '%' ? `${n}%` : unit === '₹' ? `₹${n}` : unit === 'index' ? n : `${n} ${unit}`
}
