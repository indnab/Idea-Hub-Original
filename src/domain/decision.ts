import { can } from '../app/permissions'
import type { RoleId } from '../app/roles'
import { APP_TODAY } from './dates'
import { IDEA_STATUS_LABEL, type IdeaRecord, type IdeaStatus } from './idea'

/**
 * Business decisions on evaluated ideas, and the demand records raised from accepted ideas
 * (spec §4.3, BR-DEC-01..06). Pure rules shared by the store, the UI and tests.
 * Client-side in the prototype; production must enforce them on the server (BR-SEC-01).
 */

export type DecisionKind = 'Accept' | 'Reject' | 'Park' | 'RequestInfo' | 'Merge'

export const DECISION_KINDS: DecisionKind[] = ['Accept', 'Reject', 'Park', 'RequestInfo', 'Merge']

export const DECISION_LABEL: Record<DecisionKind, string> = {
  Accept: 'Accept',
  Reject: 'Reject',
  Park: 'Park',
  RequestInfo: 'Request information',
  Merge: 'Merge',
}

/** Past tense, for history and activity lines. */
export const DECISION_PAST: Record<DecisionKind, string> = {
  Accept: 'accepted the idea',
  Reject: 'rejected the idea',
  Park: 'parked the idea',
  RequestInfo: 'requested more information',
  Merge: 'merged the idea',
}

export const DECISION_STATUS: Record<DecisionKind, IdeaStatus> = {
  Accept: 'Accepted',
  Reject: 'Rejected',
  Park: 'Parked',
  RequestInfo: 'MoreInfoRequested',
  Merge: 'Merged',
}

/** Ideas a Decision Maker can decide on. Parked ideas can be revisited. */
export const DECIDABLE: IdeaStatus[] = ['ForDecision', 'Parked']

/** Ideas shown in the decision workspace: evaluated and beyond. */
export const EVALUATED_STATUSES: IdeaStatus[] = ['ForDecision', 'MoreInfoRequested', 'Accepted', 'Rejected', 'Parked', 'Merged', 'InImplementation', 'Implemented']

/** Ideas another idea can be merged into: still alive in the pipeline. */
const MERGE_TARGET: IdeaStatus[] = ['Submitted', 'Shortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested', 'Parked', 'Accepted']

export const MIN_RATIONALE = 30

export interface Decision {
  id: string
  ideaId: string
  kind: DecisionKind
  rationale: string
  by: string
  /** ISO date */
  at: string
  fromStatus: IdeaStatus
  toStatus: IdeaStatus
  /** What the AI advised when the decision was made, so the audit shows agreement or override. */
  aiRecommendation?: DecisionKind
  netScore?: number
  /** Merge: the surviving idea. */
  mergedInto?: string
  /** Park: when to revisit. */
  reviewOn?: string
  /** Request information: when the ideator should respond. */
  respondBy?: string
}

export interface DecisionInput {
  ideaId: string
  kind: DecisionKind
  rationale: string
  mergedInto?: string
  reviewOn?: string
  respondBy?: string
  aiRecommendation?: DecisionKind
}

export type Block = { ok: true } | { ok: false; reason: string }

/** BR-DEC-01: only Business Decision Makers decide, never on their own ideas, and only on ideas awaiting a decision. */
export function decisionBlock(role: RoleId, user: string, idea: IdeaRecord | undefined): Block {
  if (!can(role, 'decision.make')) return { ok: false, reason: 'Only a Business Decision Maker can make business decisions. You can view the decision workspace.' }
  if (!idea) return { ok: false, reason: 'Idea not found.' }
  if (idea.author === user || idea.contributors.some((c) => c.name === user)) return { ok: false, reason: 'You can’t decide on an idea you wrote or contribute to (conflict of interest).' }
  if (!DECIDABLE.includes(idea.status)) {
    const why: Partial<Record<IdeaStatus, string>> = {
      MoreInfoRequested: 'Waiting for the ideator to send the requested information.',
      Accepted: 'Already accepted.',
      Rejected: 'Already rejected; the decision is final.',
      Merged: 'Merged into another idea; decide on that idea instead.',
      InImplementation: 'Already in implementation.',
      Implemented: 'Already implemented.',
    }
    return { ok: false, reason: why[idea.status] ?? `Not ready for a decision (${IDEA_STATUS_LABEL[idea.status].toLowerCase()}). Evaluation must be closed first.` }
  }
  return { ok: true }
}

export function canBeMergeTarget(target: IdeaRecord, source: IdeaRecord): boolean {
  return target.id !== source.id && MERGE_TARGET.includes(target.status) && target.mergedInto === undefined
}

/** BR-DEC-02: every decision needs a rationale; some kinds need more. Returns the problems, empty when valid. */
export function validateDecision(input: DecisionInput, idea: IdeaRecord | undefined, all: IdeaRecord[], today = APP_TODAY): string[] {
  const out: string[] = []
  if (input.rationale.trim().length < MIN_RATIONALE) out.push(`Give a decision rationale of at least ${MIN_RATIONALE} characters.`)
  if (input.kind === 'Merge') {
    const target = all.find((i) => i.id === input.mergedInto)
    if (!target) out.push('Choose the idea to merge into.')
    else if (idea && !canBeMergeTarget(target, idea)) out.push(`${target.id} can’t take a merge (${IDEA_STATUS_LABEL[target.status].toLowerCase()}).`)
  }
  if (input.kind === 'Park' && !(input.reviewOn && input.reviewOn > today)) out.push('Set a future date to revisit the parked idea.')
  if (input.kind === 'RequestInfo' && !(input.respondBy && input.respondBy > today)) out.push('Set a future date for the ideator to respond by.')
  return out
}

/* ---------- Demand records ---------- */

export type DemandPriority = 'Critical' | 'High' | 'Medium' | 'Low'
export const DEMAND_PRIORITIES: DemandPriority[] = ['Critical', 'High', 'Medium', 'Low']

export type DemandStatus = 'Raised' | 'In delivery' | 'Delivered'

export interface DemandPhase {
  id: string
  name: string
  start: string
  end: string
}

export interface Demand {
  id: string
  ideaId: string
  hubId: string
  title: string
  businessCase: string
  benefits: string[]
  objective: string
  sponsor: string
  priority: DemandPriority
  phases: DemandPhase[]
  /** ₹ crore a year, from the accepted idea. */
  expectedValueCr: number
  /** ₹ crore one-off. */
  costCr?: number
  status: DemandStatus
  createdBy: string
  createdAt: string
  /** The draft came from the (simulated) AI and was reviewed by the creator. */
  aiDrafted: boolean
}

export type DemandDraft = Omit<Demand, 'id' | 'status' | 'createdBy' | 'createdAt'>

/** BR-DEC-05: accepted ideas, one demand each. */
export function demandBlock(role: RoleId, idea: IdeaRecord | undefined, existing: Demand | undefined): Block {
  if (!can(role, 'demand.manage')) return { ok: false, reason: 'Your role can’t raise demand records.' }
  if (!idea) return { ok: false, reason: 'Idea not found.' }
  if (existing) return { ok: false, reason: `Demand ${existing.id} already exists for this idea.` }
  if (idea.status !== 'Accepted') return { ok: false, reason: 'Only accepted ideas are eligible for demand creation.' }
  return { ok: true }
}

export function validateDemand(d: DemandDraft, today = APP_TODAY): string[] {
  const out: string[] = []
  const t = d.title.trim().length
  if (t < 5 || t > 120) out.push('Demand title must be 5–120 characters.')
  if (d.businessCase.trim().length < 80) out.push('Business case must be at least 80 characters.')
  if (!d.benefits.some((b) => b.trim())) out.push('Add at least one expected benefit.')
  if (!d.objective.trim()) out.push('Choose the strategic objective.')
  if (!d.sponsor.trim()) out.push('Choose a sponsor.')
  if (!DEMAND_PRIORITIES.includes(d.priority)) out.push('Choose a priority.')
  if (!d.phases.length) out.push('Add at least one implementation phase.')
  d.phases.forEach((p, n) => {
    const label = p.name.trim() || `Phase ${n + 1}`
    if (!p.name.trim()) out.push(`Name phase ${n + 1}.`)
    if (!p.start || !p.end) out.push(`${label}: set start and end dates.`)
    else if (p.end < p.start) out.push(`${label}: end date is before the start date.`)
    if (n === 0 && p.start && p.start < today) out.push(`${label}: can’t start in the past.`)
    const prev = d.phases[n - 1]
    if (prev && p.start && prev.start && p.start < prev.start) out.push(`${label}: starts before the previous phase.`)
  })
  return out
}
