import { daysAgo } from '../../domain/dates'
import { canBeMergeTarget, type DecisionKind, type DemandDraft, type DemandPhase, type DemandPriority } from '../../domain/decision'
import { DUPLICATE_THRESHOLD, type IdeaRecord } from '../../domain/idea'
import type { IdeaHub } from '../../domain/types'
import { PEOPLE } from '../../mock/catalog'
import { estimateImpact } from './ideaActions'
import { SIMULATED_ANALYSIS } from './review/agents'
import type { AgentRisk, ReviewRun } from './review/types'
import { mostSimilar } from './similarity'

/**
 * SIMULATED decision advisor (spec AI-14) and demand drafter (AI-15).
 * Rule-based and deterministic so the demo is repeatable. A language model would replace
 * `adviseDecision` and `draftDemand` behind the same signatures; the UI labels all output as
 * advisory and a person makes every decision.
 */

export interface DecisionAdvice {
  recommendation: DecisionKind
  /** 0–1 */
  confidence: number
  rationale: string
  /** Why, in short bullet points. */
  factors: string[]
  financial: { lowCr: number; highCr: number; costLowCr: number; costHighCr: number; paybackMonths: [number, number]; source: 'idea' | 'estimate' }
  feasibility: { score: number; band: 'Low' | 'Medium' | 'High'; source: 'evaluators' | 'review' | 'estimate' }
  risks: AgentRisk[]
  riskLevel: 'High' | 'Medium' | 'Low'
  mergeCandidate?: { id: string; title: string; score: number }
  /** Spread between the highest and lowest submitted evaluation. */
  evaluatorSpread?: number
}

export interface AdviceContext {
  idea: IdeaRecord
  hub?: IdeaHub
  all: IdeaRecord[]
  run?: ReviewRun
  /** Weighted scores of submitted evaluations. */
  evaluationScores: number[]
}

const round1 = (n: number) => Math.round(n * 10) / 10
const clamp01 = (n: number) => Math.round(Math.max(0.3, Math.min(0.95, n)) * 100) / 100
const months = ([lo, hi]: [number, number]) => (lo === hi ? `${lo} month${lo === 1 ? '' : 's'}` : `${lo}–${hi} months`)
const band = (s: number): 'Low' | 'Medium' | 'High' => (s >= 3.8 ? 'High' : s >= 2.8 ? 'Medium' : 'Low')

const cache = new WeakMap<IdeaRecord[], Map<string, DecisionAdvice>>()

/** Memoised per idea state and per idea list, so tables can call it for every row. */
export function adviseDecision(ctx: AdviceContext): DecisionAdvice {
  const { idea, run, evaluationScores } = ctx
  const key = `${idea.id}|${idea.version}|${idea.status}|${idea.netScore}|${run?.id ?? ''}|${evaluationScores.join(',')}`
  let byList = cache.get(ctx.all)
  if (!byList) cache.set(ctx.all, (byList = new Map()))
  const hit = byList.get(key)
  if (hit) return hit
  const advice = compute(ctx)
  byList.set(key, advice)
  return advice
}

function compute({ idea, hub, all, run, evaluationScores }: AdviceContext): DecisionAdvice {
  // The idea's own estimate first; otherwise the AI benchmark, scaled to the value already recorded
  // on the idea so every screen (decision pack, demand, portfolio) shows the same figure.
  const raw = idea.impact ?? estimateImpact(idea)
  const mid = (raw.lowCr + raw.highCr) / 2
  const k = !idea.impact && idea.potentialCr !== undefined && mid > 0 ? idea.potentialCr / mid : 1
  const r2 = (n: number) => Math.round(n * k * 100) / 100
  const e = { ...raw, lowCr: r2(raw.lowCr), highCr: r2(raw.highCr), costLowCr: r2(raw.costLowCr), costHighCr: r2(raw.costHighCr) }
  const financial = { lowCr: e.lowCr, highCr: e.highCr, costLowCr: e.costLowCr, costHighCr: e.costHighCr, paybackMonths: e.paybackMonths, source: idea.impact || k !== 1 ? ('idea' as const) : ('estimate' as const) }

  const tech = run?.scorecard.find((r) => r.id === 'technical')?.aiScore
  const ops = run?.scorecard.find((r) => r.id === 'operational')?.aiScore
  const feasScore = idea.feasibility ?? (tech && ops ? round1((tech + ops) / 2) : 3)
  const feasibility = { score: feasScore, band: band(feasScore), source: idea.feasibility !== undefined ? ('evaluators' as const) : tech ? ('review' as const) : ('estimate' as const) }

  const rawRisks = run?.synthesis?.implementationRisks ?? SIMULATED_ANALYSIS.risk({ idea, hub, all }).risks
  const order = { High: 0, Medium: 1, Low: 2 }
  const risks = [...rawRisks].sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 3)
  const highs = rawRisks.filter((r) => r.severity === 'High').length
  const riskLevel: DecisionAdvice['riskLevel'] = highs >= 2 ? 'High' : highs === 1 || rawRisks.length >= 3 ? 'Medium' : 'Low'

  const peers = all.filter((o) => o.hubId === idea.hubId && canBeMergeTarget(o, idea))
  const top = mostSimilar(idea, peers, 1)[0]
  const mergeCandidate = top && top.score >= DUPLICATE_THRESHOLD ? { id: top.idea.id, title: top.idea.title, score: top.score } : undefined

  const spread = evaluationScores.length >= 2 ? round1(Math.max(...evaluationScores) - Math.min(...evaluationScores)) : undefined
  const net = idea.netScore
  const valueText = `₹${e.lowCr}–${e.highCr} Cr a year`
  const factors: string[] = []
  if (net !== undefined) factors.push(`Net evaluation score ${net.toFixed(1)} / 5${idea.evaluationsDone ? ` from ${idea.evaluationsDone} evaluation${idea.evaluationsDone > 1 ? 's' : ''}` : ''}.`)
  factors.push(`Potential value ${valueText}${financial.source === 'estimate' ? ' (AI estimate)' : ''}; payback ${months(e.paybackMonths)}.`)
  factors.push(`${feasibility.band} feasibility (${feasScore.toFixed(1)}).`)
  factors.push(highs ? `${highs} high-severity risk${highs > 1 ? 's' : ''} open.` : 'No high-severity risks open.')
  if (spread !== undefined && spread >= 1.5) factors.push(`Evaluators disagree: scores differ by ${spread.toFixed(1)}.`)
  if (mergeCandidate) factors.push(`${Math.round(mergeCandidate.score * 100)}% similar to ${mergeCandidate.id} “${mergeCandidate.title}”.`)

  let recommendation: DecisionKind
  let rationale: string
  if (net === undefined) {
    recommendation = 'RequestInfo'
    rationale = 'There is no net evaluation score yet, so the case cannot be judged. Ask for the evaluation to be completed or the missing evidence.'
  } else if (mergeCandidate) {
    recommendation = 'Merge'
    rationale = `This idea overlaps strongly with ${mergeCandidate.id}. Merging keeps one stronger case and avoids funding the same work twice.`
  } else if (spread !== undefined && spread >= 1.5) {
    recommendation = 'RequestInfo'
    rationale = `Evaluators disagree by ${spread.toFixed(1)} points. Ask the ideator to address the points the lowest-scoring evaluator raised before deciding.`
  } else if (net >= 4) {
    // Human evaluators carry the most weight: a strong score is accepted, with open risks as conditions.
    recommendation = 'Accept'
    rationale =
      highs >= 2
        ? `Strong evaluation (${net.toFixed(1)}) with ${valueText} of potential value. Accept with conditions: resolve the ${highs} high-severity risks in the first phase, before the pilot spends money.`
        : `Strong evaluation (${net.toFixed(1)}) with ${valueText} of potential value and ${highs ? 'one manageable high risk' : 'no high risks'}. Accept and raise a demand with the risks as conditions.`
  } else if (net >= 3.5) {
    if (highs >= 2) {
      recommendation = 'RequestInfo'
      rationale = `A promising score (${net.toFixed(1)}), but ${highs} high-severity risks are open. Ask for mitigations before committing budget.`
    } else if (feasScore < 3) {
      recommendation = 'Park'
      rationale = `Worth doing (${net.toFixed(1)}), but feasibility is low today (${feasScore.toFixed(1)}). Park it and revisit when the dependencies are in place.`
    } else {
      recommendation = 'Accept'
      rationale = `A solid case (${net.toFixed(1)}) at ${valueText}. Accept with a pilot-first plan and clear success measures.`
    }
  } else if (net >= 3) {
    recommendation = 'Park'
    rationale = `A middling score (${net.toFixed(1)}). Not a priority against stronger ideas now; park it and revisit next planning cycle.`
  } else {
    recommendation = 'Reject'
    rationale = `A weak evaluation (${net.toFixed(1)}) that the potential value does not offset. Reject, and share the evaluators’ main concerns with the ideator.`
  }

  const confidence = clamp01(0.5 + Math.min(3, idea.evaluationsDone ?? 0) * 0.08 + (run ? 0.1 : 0) - (spread ?? 0) * 0.1 - (financial.source === 'estimate' ? 0.05 : 0))
  return { recommendation, confidence, rationale, factors, financial, feasibility, risks, riskLevel, mergeCandidate, evaluatorSpread: spread }
}

/* ---------- Demand drafting ---------- */

const SENIOR = /^(VP|Head|Director|Chief|Plant Head)|Director|Head of/
export const SPONSORS: string[] = ['Arvind Menon', ...PEOPLE.filter((p) => SENIOR.test(p.title)).map((p) => p.name)]

function sponsorFor(idea: IdeaRecord): string {
  const senior = PEOPLE.filter((p) => SENIOR.test(p.title) && p.name !== idea.author)
  return senior.find((p) => p.fn === idea.fn && /^VP|Chief|Director/.test(p.title))?.name ?? senior.find((p) => p.fn === idea.fn)?.name ?? 'Arvind Menon'
}

export function priorityFor(net: number | undefined, highCr: number, riskLevel: DecisionAdvice['riskLevel']): DemandPriority {
  const n = net ?? 3
  if (n >= 4.4 && highCr >= 3 && riskLevel !== 'High') return 'Critical'
  if (n >= 4) return 'High'
  if (n >= 3.5) return 'Medium'
  return 'Low'
}

/** Pilot-first plan; phase lengths grow with the one-off cost. Starts two weeks from today. */
function phasesFor(costHighCr: number): DemandPhase[] {
  const weeks = costHighCr >= 1.5 ? [6, 12, 24] : costHighCr >= 0.6 ? [4, 10, 16] : [3, 8, 10]
  const names = ['Discovery and design', 'Pilot', 'Scale-up and handover']
  let cursor = -14
  return names.map((name, n) => {
    const start = daysAgo(cursor)
    const end = daysAgo(cursor - weeks[n] * 7 + 1)
    cursor -= weeks[n] * 7
    return { id: `ph-${n + 1}`, name, start, end }
  })
}

/** Objectives a demand can align to: the IdeaHub's objective and goals. */
export function objectivesFor(hub?: IdeaHub): string[] {
  return hub ? [hub.objective, ...hub.goals].filter(Boolean) : []
}

export function draftDemand(idea: IdeaRecord, hub: IdeaHub | undefined, advice: DecisionAdvice): DemandDraft {
  const f = advice.financial
  const first = (s: string) => (s.split(/(?<=\.)\s/)[0] ?? s).trim()
  const businessCase = [
    first(idea.problem),
    first(idea.solution),
    `Expected value ₹${f.lowCr}–${f.highCr} Cr a year for a one-off cost of ₹${f.costLowCr}–${f.costHighCr} Cr (payback ${months(f.paybackMonths)}).`,
    idea.netScore !== undefined ? `Evaluated at ${idea.netScore.toFixed(1)} / 5 and accepted by the Decision Maker.` : '',
    advice.risks[0] ? `Main risk to manage: ${advice.risks[0].text.charAt(0).toLowerCase()}${advice.risks[0].text.slice(1)}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const objectives = objectivesFor(hub)
  return {
    ideaId: idea.id,
    hubId: idea.hubId,
    title: idea.title,
    businessCase,
    benefits: [...idea.benefits.filter((b) => b.trim()), ...idea.metrics.filter((m) => m.name.trim()).map((m) => `${m.name}: ${m.target}`)].slice(0, 6),
    objective: objectives[0] ?? '',
    sponsor: sponsorFor(idea),
    priority: priorityFor(idea.netScore, f.highCr, advice.riskLevel),
    phases: phasesFor(f.costHighCr),
    expectedValueCr: Math.round(((idea.potentialCr ?? (f.lowCr + f.highCr) / 2) || 0) * 100) / 100,
    costCr: Math.round(((f.costLowCr + f.costHighCr) / 2) * 100) / 100,
    aiDrafted: true,
  }
}
