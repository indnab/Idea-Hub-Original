import type { CriterionId, ReviewRun, ScorecardRow } from '../services/ai/review/types'
import type { IdeaRecord } from './idea'
import type { Criterion } from './types'

/** Human evaluation (spec §9.6 BR-EVL-01..07). */

export type EvaluationStatus = 'Assigned' | 'InProgress' | 'Completed'

export interface CriterionEntry {
  /** 1–5 integer once entered (BR-EVL-02). */
  score?: number
  comment: string
  /** The AI suggestion shown when the evaluator scored (kept for the audit trail). */
  aiSuggestion?: number
}

export interface Evaluation {
  id: string
  ideaId: string
  hubId: string
  evaluator: string
  status: EvaluationStatus
  /** Criteria frozen when the evaluation was assigned, so later config changes don't alter it. */
  criteria: Criterion[]
  entries: Record<string, CriterionEntry>
  overallComment: string
  conflictDeclared: boolean
  weightedScore?: number
  assignedAt: string
  due: string
  startedAt?: string
  submittedAt?: string
}

/** Minimum completed evaluations before an idea moves to For Decision (BR-EVL-04). */
export const MIN_EVALUATIONS = 2

/** Evaluator weighted score = Σ(score × weight) ÷ 100, to 2 dp (BR-EVL-03). Uses only scored criteria. */
export function weighted(criteria: Criterion[], entries: Record<string, CriterionEntry>): number | null {
  const scored = criteria.filter((c) => entries[c.id]?.score !== undefined)
  if (!scored.length) return null
  const w = scored.reduce((n, c) => n + c.weight, 0)
  return Math.round((scored.reduce((n, c) => n + (entries[c.id]!.score as number) * c.weight, 0) / w) * 100) / 100
}

/** Net score = mean of submitted weighted scores, to 1 dp. */
export function netScore(evals: Evaluation[]): number | undefined {
  const done = evals.filter((e) => e.status === 'Completed' && e.weightedScore !== undefined)
  if (!done.length) return undefined
  return Math.round((done.reduce((n, e) => n + (e.weightedScore as number), 0) / done.length) * 10) / 10
}

/** Maps an IdeaHub criterion (which a moderator may have renamed or added) to the AI scorecard. */
export function scorecardKey(name: string): CriterionId | null {
  const n = name.toLowerCase()
  if (n.includes('strateg')) return 'strategic'
  if (n.includes('financ')) return 'financial'
  if (n.includes('technical') || n.includes('technolog')) return 'technical'
  if (n.includes('operation')) return 'operational'
  if (n.includes('scal')) return 'scalability'
  if (n.includes('risk')) return 'risk'
  if (n.includes('impact') || n.includes('market') || n.includes('customer') || n.includes('people') || n.includes('environment')) return 'impact'
  return null
}

export interface AiSuggestion {
  score: number
  rationale: string
  source: 'review' | 'fresh'
}

/** AI suggestion per criterion: whole number for the evaluator form, from the scorecard rows. */
export function suggestionsFor(criteria: Criterion[], rows: ScorecardRow[], source: AiSuggestion['source']): Record<string, AiSuggestion | undefined> {
  const out: Record<string, AiSuggestion | undefined> = {}
  for (const c of criteria) {
    const key = scorecardKey(c.name)
    const row = key ? rows.find((r) => r.id === key) : undefined
    out[c.id] = row ? { score: Math.max(1, Math.min(5, Math.round(row.aiScore))), rationale: row.rationale, source } : undefined
  }
  return out
}

export interface EvalProblem {
  criterionId?: string
  message: string
}

/** Validation before submit (spec ERR-08, §8.3 S-12). */
export function validate(e: Evaluation, suggestions: Record<string, AiSuggestion | undefined>): EvalProblem[] {
  const out: EvalProblem[] = []
  for (const c of e.criteria) {
    const en = e.entries[c.id]
    if (en?.score === undefined) {
      out.push({ criterionId: c.id, message: `Score “${c.name}”` })
      continue
    }
    const comment = en.comment.trim()
    if (en.score <= 2 && comment.length < 10) out.push({ criterionId: c.id, message: `Explain the low score for “${c.name}” (at least 10 characters)` })
    const ai = suggestions[c.id]
    if (ai && Math.abs(en.score - ai.score) >= 2 && comment.length < 10) out.push({ criterionId: c.id, message: `Your score for “${c.name}” differs from the AI suggestion by ${Math.abs(en.score - ai.score)}; add a short reason` })
  }
  if (e.overallComment.trim().length < 20) out.push({ message: 'Add an overall comment (at least 20 characters)' })
  if (!e.conflictDeclared) out.push({ message: 'Confirm you have no conflict of interest' })
  return out
}

/** Conflict of interest: authors and contributors cannot evaluate their own idea (BR-EVL-06). */
export function hasConflict(idea: IdeaRecord, evaluator: string): boolean {
  return idea.author === evaluator || idea.contributors.some((c) => c.name === evaluator)
}

export type { ReviewRun }
