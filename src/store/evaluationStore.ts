import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { APP_TODAY, daysAgo } from '../domain/dates'
import { hasConflict, MIN_EVALUATIONS, netScore, weighted, type Evaluation } from '../domain/evaluation'
import type { IdeaRecord } from '../domain/idea'
import type { IdeaHub } from '../domain/types'
import { PERSON_BY_ID } from '../mock/catalog'
import { SEED_HUBS } from '../mock/ideahubs'
import { SEED_IDEAS, SHOWCASE_DATES, SHOWCASE_ID } from '../mock/ideas'
import { useIdeaStore } from './ideaStore'

let seq = 0
const uid = () => `EV-${Date.now().toString(36)}-${++seq}`

/** The demo evaluator persona (see sessionStore ROLE_USER). */
export const DEMO_EVALUATOR = 'Lakshmi Krishnan'

function newEvaluation(idea: IdeaRecord, hub: IdeaHub, evaluator: string, id = uid()): Evaluation {
  return {
    id,
    ideaId: idea.id,
    hubId: hub.id,
    evaluator,
    status: 'Assigned',
    criteria: hub.criteria.map((c) => ({ ...c })),
    entries: {},
    overallComment: '',
    conflictDeclared: false,
    assignedAt: APP_TODAY,
    due: hub.schedule.evaluationEnd > APP_TODAY ? hub.schedule.evaluationEnd : daysAgo(-10),
  }
}

/**
 * Seed: the demo evaluator has a queue in AI Quick Wins (where she is a listed evaluator):
 * ideas in evaluation are assigned (one already started), ideas for decision are completed.
 */
function seed(): Evaluation[] {
  const hub = SEED_HUBS.find((h) => h.id === 'IH-0008')
  if (!hub) return []
  const out: Evaluation[] = []
  const ideas = SEED_IDEAS.filter((i) => i.hubId === hub.id && !hasConflict(i, DEMO_EVALUATOR))
  ideas
    .filter((i) => i.status === 'InEvaluation')
    .forEach((i, n) => {
      const e = newEvaluation(i, hub, DEMO_EVALUATOR, `EV-seed-${i.id}`)
      e.assignedAt = i.statusSince ?? daysAgo(20)
      e.due = daysAgo(-10)
      if (n === 0) {
        e.status = 'InProgress'
        e.startedAt = daysAgo(3)
        e.entries = { [e.criteria[0].id]: { score: 4, comment: 'Clear link to the GenAI roadmap.' }, [e.criteria[1].id]: { score: 3, comment: '' } }
      }
      out.push(e)
    })
  ideas
    .filter((i) => i.status === 'ForDecision')
    .forEach((i) => {
      const e = newEvaluation(i, hub, DEMO_EVALUATOR, `EV-seed-${i.id}`)
      const base = Math.round(i.netScore ?? 3.5)
      e.status = 'Completed'
      e.assignedAt = daysAgo(30)
      e.startedAt = daysAgo(26)
      e.submittedAt = daysAgo(24)
      e.conflictDeclared = true
      e.entries = Object.fromEntries(e.criteria.map((c, k) => [c.id, { score: Math.max(1, Math.min(5, base + ((k % 3) - 1) * (k % 2))), comment: '' }]))
      e.overallComment = 'Solid case with a clear pilot. Integration effort is the main uncertainty.'
      e.weightedScore = weighted(e.criteria, e.entries) ?? undefined
      out.push(e)
    })
  // The showcase idea: three submitted evaluations in Cost Reduction Challenge 2025.
  const sc = SEED_IDEAS.find((i) => i.id === SHOWCASE_ID)
  const scHub = SEED_HUBS.find((h) => h.id === sc?.hubId)
  if (sc && scHub) {
    const notes: [string, number[], string, Record<number, string>][] = [
      ['Farhan Ali', [5, 5, 4, 4, 4, 4], 'Clear savings logic and a low-risk pilot. The planner override keeps operations in control.', {}],
      ['Suresh Babu', [4, 5, 4, 5, 4, 4], 'Technically simple on our MES; the on-time guardrail answers the quality concern.', {}],
      ['Kavita Rao', [4, 4, 5, 4, 4, 3], 'Payback under six months on a Finance-checked tariff baseline. Warm-up energy is the main uncertainty.', { 5: 'Warm-up energy for the furnaces could reduce the saving; the validation step covers it.' }],
    ]
    notes.forEach(([name, scores, overall, comments], n) => {
      const e = newEvaluation(sc, scHub, name, `EV-seed-sc-${n + 1}`)
      e.status = 'Completed'
      e.assignedAt = SHOWCASE_DATES.evaluation
      e.startedAt = SHOWCASE_DATES.evaluation
      e.submittedAt = SHOWCASE_DATES.evaluated
      e.due = scHub.schedule.evaluationEnd
      e.conflictDeclared = true
      e.entries = Object.fromEntries(e.criteria.map((c, k) => [c.id, { score: scores[k] ?? 4, comment: comments[k] ?? '' }]))
      e.overallComment = overall
      e.weightedScore = weighted(e.criteria, e.entries) ?? undefined
      out.push(e)
    })
  }
  return out
}

interface EvaluationState {
  evaluations: Evaluation[]
  /** Assigns the IdeaHub's evaluators (and the demo evaluator) to an idea, skipping conflicts. */
  assign: (idea: IdeaRecord, hub: IdeaHub) => number
  save: (e: Evaluation) => void
  /** Locks the evaluation, then updates the idea's progress, net score and status (BR-EVL-04). */
  submit: (e: Evaluation, actor: string) => { movedToDecision: boolean; net?: number }
  /** Moderator closes evaluation with at least one submitted evaluation (BR-EVL-04). */
  closeEvaluation: (ideaId: string, actor: string) => { ok: boolean; net?: number; reason?: string }
  /** Moderator reopens a submitted evaluation once, with a reason (BR-EVL-05). */
  reopen: (id: string, reason: string, actor: string) => void
}

export const useEvaluationStore = create<EvaluationState>()(
  persist(
    (set, get) => ({
      evaluations: seed(),
      assign: (idea, hub) => {
        const existing = get().evaluations.filter((e) => e.ideaId === idea.id).map((e) => e.evaluator)
        const names = Array.from(new Set([...hub.evaluators.map((id) => PERSON_BY_ID[id]?.name).filter(Boolean), DEMO_EVALUATOR])) as string[]
        const fresh = names.filter((n) => !existing.includes(n) && !hasConflict(idea, n)).map((n) => newEvaluation(idea, hub, n))
        set((s) => ({ evaluations: [...s.evaluations, ...fresh] }))
        useIdeaStore.getState().mutate(idea.id, (i) => ({ ...i, evaluators: Array.from(new Set([...(i.evaluators ?? []), ...fresh.map((f) => f.evaluator)])), evaluationsDone: i.evaluationsDone ?? 0 }), {
          actor: 'System',
          activity: { kind: 'status', text: `assigned ${fresh.length} evaluators: ${fresh.map((f) => f.evaluator).join(', ')}` },
        })
        return fresh.length
      },
      save: (e) => set((s) => ({ evaluations: s.evaluations.map((x) => (x.id === e.id ? { ...e, status: e.status === 'Assigned' ? 'InProgress' : e.status, startedAt: e.startedAt ?? APP_TODAY } : x)) })),
      submit: (e, actor) => {
        const done: Evaluation = { ...e, status: 'Completed', submittedAt: APP_TODAY, startedAt: e.startedAt ?? APP_TODAY, weightedScore: weighted(e.criteria, e.entries) ?? undefined }
        const all = get().evaluations.map((x) => (x.id === e.id ? done : x))
        set({ evaluations: all })
        const forIdea = all.filter((x) => x.ideaId === e.ideaId)
        const completed = forIdea.filter((x) => x.status === 'Completed')
        const net = netScore(forIdea)
        const needed = Math.min(MIN_EVALUATIONS, forIdea.length)
        const store = useIdeaStore.getState()
        const idea = store.ideas.find((i) => i.id === e.ideaId) ?? SEED_IDEAS.find((i) => i.id === e.ideaId)
        const movedToDecision = Boolean(idea && idea.status === 'InEvaluation' && completed.length >= needed)
        store.mutate(e.ideaId, (i) => ({ ...i, evaluationsDone: completed.length, netScore: net ?? i.netScore, status: movedToDecision ? 'ForDecision' : i.status, statusSince: movedToDecision ? APP_TODAY : i.statusSince }), {
          actor,
          activity: { kind: 'status', text: movedToDecision ? `submitted an evaluation (${done.weightedScore?.toFixed(2)}); ${completed.length} of ${forIdea.length} done, so the idea moved to For decision with net score ${net?.toFixed(1)}` : `submitted an evaluation (${done.weightedScore?.toFixed(2)}); ${completed.length} of ${forIdea.length} done` },
        })
        return { movedToDecision, net }
      },
      closeEvaluation: (ideaId, actor) => {
        const forIdea = get().evaluations.filter((x) => x.ideaId === ideaId)
        const completed = forIdea.filter((x) => x.status === 'Completed')
        if (!completed.length) return { ok: false, reason: 'At least one evaluation must be submitted first.' }
        const net = netScore(forIdea)
        // Unstarted evaluations are withdrawn; the idea goes to the Decision Maker.
        set((s) => ({ evaluations: s.evaluations.filter((x) => !(x.ideaId === ideaId && x.status === 'Assigned')) }))
        useIdeaStore.getState().mutate(ideaId, (i) => ({ ...i, status: 'ForDecision', statusSince: APP_TODAY, netScore: net ?? i.netScore, evaluationsDone: completed.length }), {
          actor,
          activity: { kind: 'status', text: `closed evaluation with ${completed.length} of ${forIdea.length} evaluations; net score ${net?.toFixed(1)}, sent for decision` },
        })
        return { ok: true, net }
      },
      reopen: (id, reason, actor) => {
        const e = get().evaluations.find((x) => x.id === id)
        if (!e) return
        set((s) => ({ evaluations: s.evaluations.map((x) => (x.id === id ? { ...x, status: 'InProgress', submittedAt: undefined } : x)) }))
        useIdeaStore.getState().mutate(e.ideaId, (i) => i, { actor, activity: { kind: 'status', text: `reopened ${e.evaluator}'s evaluation: ${reason}` } })
      },
    }),
    {
      name: 'innovation-hub-evaluations',
      version: 2,
      // v2 adds the showcase evaluations; keep the user's evaluations.
      migrate: (old, from) => {
        const prev = (old ?? {}) as { evaluations?: Evaluation[] }
        if (from < 1 || !prev.evaluations) return { evaluations: seed() }
        return { evaluations: [...seed().filter((e) => !prev.evaluations!.some((x) => x.id === e.id)), ...prev.evaluations] }
      },
    },
  ),
)
