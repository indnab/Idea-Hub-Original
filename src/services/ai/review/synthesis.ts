import { estimateImpact } from '../ideaActions'
import { AGENT_BY_ID, type ReviewContext } from './agents'
import { SCORECARD_WEIGHTS, type AgentAssessment, type AgentId, type AgentRisk, type Conflict, type CriterionId, type Recommendation, type ReviewRun, type ScorecardRow, type Synthesis } from './types'

/** Synthesis agent (simulated) and the AI evaluation scorecard. */

const round1 = (n: number) => Math.round(n * 10) / 10
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** BR-AGR-04: Proceed ≥ 3.5 with no open high risk; Refine 2.5–3.4 or with a high risk; otherwise Do not proceed. */
export function recommend(score: number, highRisks: number): Recommendation {
  if (score < 2.5) return 'Do not proceed'
  if (score >= 3.5 && highRisks === 0) return 'Proceed to evaluation'
  return 'Refine before evaluation'
}

const LABEL: Record<AgentId, string> = { strategy: 'Strategy', finance: 'Finance', technology: 'Technology', operations: 'Operations', risk: 'Risk', customer: 'Customer' }

function conflictText(a: AgentAssessment, b: AgentAssessment): string {
  const hi = a.score >= b.score ? a : b
  const lo = hi === a ? b : a
  const pairs: Partial<Record<string, string>> = {
    'finance>operations': 'Finance sees a strong return, but Operations doubts the organisation can absorb the change at the planned pace.',
    'strategy>finance': 'Strategy rates the fit highly, while Finance is not convinced by the numbers yet.',
    'finance>customer': 'Finance likes the savings, but the Customer agent warns that service levels could suffer.',
    'finance>risk': 'The business case looks strong to Finance, while the Risk agent sees unresolved delivery risks.',
    'strategy>technology': 'Strategically attractive, but Technology flags unscoped integration and data work.',
    'technology>operations': 'Technology is confident it can be built; Operations is less sure it will be adopted.',
    'strategy>risk': 'High strategic value, but the Risk agent wants key assumptions tested first.',
  }
  return pairs[`${hi.agentId}>${lo.agentId}`] ?? `${LABEL[hi.agentId]} (${hi.score.toFixed(1)}) is far more positive than ${LABEL[lo.agentId]} (${lo.score.toFixed(1)}): ${lo.summary.charAt(0).toLowerCase()}${lo.summary.slice(1)}`
}

export function buildScorecard(as: AgentAssessment[], ctx: ReviewContext): ScorecardRow[] {
  const s = (id: AgentId) => as.find((a) => a.agentId === id)
  const sc = (ids: AgentId[]) => round1(avg(ids.map((i) => s(i)?.score).filter((x): x is number => x !== undefined)) || 3)
  const t = `${ctx.idea.solution} ${ctx.idea.considerations.join(' ')}`.toLowerCase()
  const scaleBonus = /all plants|across|every site|roll out|scale/.test(t) ? 0.5 : -0.3
  const e = ctx.idea.impact ?? estimateImpact(ctx.idea)
  const rows: [CriterionId, string, AgentId[], number, string][] = [
    ['strategic', 'Strategic fit', ['strategy'], sc(['strategy']), s('strategy')?.summary ?? ''],
    ['impact', 'Business impact', ['finance', 'customer'], round1(avg([s('finance')?.score ?? 3, s('customer')?.score ?? 3, Math.min(5, 2.5 + e.highCr / 2)])), `₹${e.lowCr}–${e.highCr} Cr a year; ${s('customer')?.summary.toLowerCase() ?? ''}`],
    ['financial', 'Financial viability', ['finance'], sc(['finance']), s('finance')?.summary ?? ''],
    ['technical', 'Technical feasibility', ['technology'], sc(['technology']), s('technology')?.summary ?? ''],
    ['operational', 'Operational feasibility', ['operations'], sc(['operations']), s('operations')?.summary ?? ''],
    ['scalability', 'Scalability', ['strategy', 'technology', 'operations'], round1(Math.max(1, Math.min(5, avg([s('strategy')?.score ?? 3, s('technology')?.score ?? 3, s('operations')?.score ?? 3]) + scaleBonus))), scaleBonus > 0 ? 'The plan describes a roll-out beyond the pilot, on a solution that can be reused.' : 'Scale-up beyond the pilot is not described; value at scale is uncertain.'],
    ['risk', 'Risk (higher = lower risk)', ['risk'], sc(['risk']), s('risk')?.summary ?? ''],
  ]
  return rows.map(([id, name, from, aiScore, rationale]) => ({ id, name, weight: SCORECARD_WEIGHTS[id], aiScore: Math.max(1, Math.min(5, aiScore)), rationale, from }))
}

export function weightedScore(rows: ScorecardRow[], overrides: ReviewRun['overrides'] = {}): number {
  const total = rows.reduce((n, r) => n + r.weight, 0)
  return Math.round((rows.reduce((n, r) => n + (overrides[r.id]?.score ?? r.aiScore) * r.weight, 0) / total) * 100) / 100
}

export function synthesise(as: AgentAssessment[], failed: AgentId[], ctx: ReviewContext): Synthesis {
  const { idea } = ctx
  // BR-AGR-03: with 2 or more failed agents there is no overall score.
  const overall = failed.length >= 2 ? 0 : round1(avg(as.map((a) => a.score)))
  const allRisks = as.flatMap((a) => a.risks.map((r) => ({ ...r, agent: a.agentId })))
  const highs = allRisks.filter((r) => r.severity === 'High')
  const recommendation: Recommendation = failed.length >= 2 ? 'Refine before evaluation' : recommend(overall, highs.length)

  const strengths = as
    .filter((a) => a.score >= 3.8)
    .sort((a, b) => b.score - a.score)
    .flatMap((a) => a.findings.filter((f) => f.tone === 'positive').slice(0, 1).map((f) => `${LABEL[a.agentId]}: ${f.text}`))
    .slice(0, 4)
  const weaknesses = [
    ...as.filter((a) => a.score < 3).map((a) => `${LABEL[a.agentId]} (${a.score.toFixed(1)}): ${a.summary}`),
    ...highs.filter((h) => !as.find((a) => a.agentId === h.agent && a.score < 3)).map((h) => `${LABEL[h.agent]}: ${h.text}`),
  ].slice(0, 4)

  const conflicts: Conflict[] = []
  for (let i = 0; i < as.length; i++)
    for (let j = i + 1; j < as.length; j++) if (Math.abs(as[i].score - as[j].score) >= 1.2) conflicts.push({ agents: [as[i].agentId, as[j].agentId], text: conflictText(as[i], as[j]) })
  conflicts.sort((a, b) => Math.abs(as.find((x) => x.agentId === b.agents[0])!.score - as.find((x) => x.agentId === b.agents[1])!.score) - Math.abs(as.find((x) => x.agentId === a.agents[0])!.score - as.find((x) => x.agentId === a.agents[1])!.score))

  const missing: string[] = []
  if (!idea.impact) missing.push('A saved business impact estimate')
  if (idea.assistant.spendCr === undefined && !/₹\s?\d/.test(idea.problem)) missing.push('The actual baseline spend (only a benchmark is available)')
  if (!idea.metrics.some((m) => /\d/.test(m.target))) missing.push('Success metrics with numeric targets')
  if (!idea.rootCause) missing.push('A root cause for the problem')
  if (!(idea.attachments ?? []).length) missing.push('Supporting evidence (data extract, business case or pilot plan) as attachments')
  if (!idea.contributors.some((c) => /finance|controller/i.test(c.title ?? ''))) missing.push('Input from finance on the numbers')
  for (const f of failed) missing.push(`${AGENT_BY_ID[f].name} assessment (the agent did not complete)`)

  const implementationRisks: AgentRisk[] = allRisks
    .filter((r) => ['technology', 'operations', 'risk'].includes(r.agent))
    .sort((a, b) => ({ High: 0, Medium: 1, Low: 2 })[a.severity] - ({ High: 0, Medium: 1, Low: 2 })[b.severity])
    .slice(0, 4)
    .map(({ severity, text }) => ({ severity, text }))

  const nextSteps = Array.from(
    new Set([
      // The weakest areas first: every review gets concrete steps, even a strong one.
      ...[...as].sort((a, b) => a.score - b.score).slice(0, Math.max(2, as.filter((a) => a.score < 3.5).length)).flatMap((a) => a.recommendations.slice(0, 1)),
      ...(recommendation === 'Proceed to evaluation' ? ['Assign evaluators and score the idea against the criteria.'] : ['Address the weaknesses above, then re-run the AI assessment.']),
      ...(conflicts.length ? [`Resolve the ${LABEL[conflicts[0].agents[0]]}–${LABEL[conflicts[0].agents[1]]} disagreement in the evaluation discussion.`] : []),
    ]),
  ).slice(0, 5)

  const rationale =
    failed.length >= 2
      ? `${failed.length} agents did not complete, so there is no overall score (BR-AGR-03). Retry them before relying on this review.`
      : `Average of ${as.length} agent scores is ${overall.toFixed(1)} with ${highs.length} high-severity risk${highs.length === 1 ? '' : 's'}. ${recommendation === 'Proceed to evaluation' ? 'The idea is ready for human evaluation.' : recommendation === 'Refine before evaluation' ? 'The idea is promising but should be strengthened first.' : 'The idea is not strong enough to evaluate as it stands.'}`

  return { overallScore: overall, recommendation, rationale, strengths, weaknesses, conflicts: conflicts.slice(0, 3), missing: missing.slice(0, 6), implementationRisks, nextSteps }
}
