import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { APP_TODAY, ageInDays, daysAgo } from '../domain/dates'
import {
  DECISION_LABEL,
  DECISION_PAST,
  DECISION_STATUS,
  decisionBlock,
  demandBlock,
  validateDecision,
  validateDemand,
  type Decision,
  type DecisionInput,
  type DecisionKind,
  type Demand,
  type DemandDraft,
  type DemandStatus,
} from '../domain/decision'
import { can } from '../app/permissions'
import type { IdeaRecord, IdeaStatus } from '../domain/idea'
import { SEED_HUBS } from '../mock/ideahubs'
import { SEED_IDEAS, SHOWCASE_ID } from '../mock/ideas'
import { adviseDecision, draftDemand } from '../services/ai/decisionAdvisor'
import { estimateImpact } from '../services/ai/ideaActions'
import { getAllIdeas, useIdeaStore } from './ideaStore'
import { nowStamp } from './reviewStore'
import { useSession } from './sessionStore'

export interface DecisionAudit {
  id: string
  /** ISO timestamp */
  at: string
  actor: string
  role: string
  ideaId: string
  action: 'decision' | 'merge-received' | 'demand-created' | 'demand-status' | 'benefit-recorded' | 'denied'
  detail: string
}

export type Result<T> = { ok: true; value: T } | { ok: false; reason: string }

/** The demo decision maker (see sessionStore ROLE_USER). */
export const DEMO_DECIDER = 'Arvind Menon'

let seq = 0
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${++seq}`

/* ---------- Seed: history for ideas that were decided before this browser ---------- */

const SEED_RATIONALE: Record<DecisionKind, string> = {
  Accept: 'Strong evaluation and a credible business case; accepted with a pilot-first plan and the evaluators’ risks as conditions.',
  Reject: 'The expected value does not justify the cost and delivery risk compared with other ideas in the portfolio.',
  Park: 'A sound idea, but not a priority for this planning cycle; revisit when budget and dependencies allow.',
  RequestInfo: 'Please quantify the baseline and the expected saving, and explain how the main delivery risk will be handled.',
  Merge: '',
}

const SHOWCASE_RATIONALE = 'Payback under six months on a Finance-checked tariff baseline, with on-time production protected. Accepted with sub-metering before the pilot as a condition.'

const KIND_FOR: Partial<Record<IdeaStatus, DecisionKind>> = {
  Accepted: 'Accept',
  InImplementation: 'Accept',
  Implemented: 'Accept',
  Rejected: 'Reject',
  Parked: 'Park',
  MoreInfoRequested: 'RequestInfo',
}

interface Seed {
  decisions: Decision[]
  demands: Demand[]
  audit: DecisionAudit[]
}

/** Stable 0–1 from an id (seed variety without randomness). */
function hash01(id: string): number {
  let h = 2166136261
  for (let n = 0; n < id.length; n++) h = Math.imul(h ^ id.charCodeAt(n), 16777619)
  return ((h >>> 0) % 1000) / 1000
}

let seedCache: Seed | undefined
function seed(): Seed {
  if (seedCache) return seedCache
  const decisions: Decision[] = []
  const demands: Demand[] = []
  const audit: DecisionAudit[] = []
  for (const i of SEED_IDEAS) {
    const kind = KIND_FOR[i.status]
    if (!kind || i.netScore === undefined) continue
    let back = ageInDays(i.statusSince ?? APP_TODAY)
    let demand: Demand | undefined
    if (i.status === 'InImplementation' || i.status === 'Implemented') {
      const hub = SEED_HUBS.find((h) => h.id === i.hubId)
      const d = draftDemand(i, hub, adviseDecision({ idea: i, hub, all: SEED_IDEAS, evaluationScores: [] }))
      const span = ageInDays(d.phases[0].start) - ageInDays(d.phases.at(-1)!.end)
      // Delivered demands ended when the idea was implemented. Running demands are part-way through,
      // at a stable per-idea point, so some are ahead of their benefits and some behind.
      const realised = i.potentialCr ? (i.realizedCr ?? 0) / i.potentialCr : 0
      const startAge = i.status === 'Implemented' ? back + span : Math.round(span * Math.min(0.9, Math.max(0.15, realised * (0.5 + 2 * hash01(i.id)))))
      const shift = ageInDays(d.phases[0].start) - startAge
      const phases = d.phases.map((ph) => ({ ...ph, start: daysAgo(ageInDays(ph.start) - shift), end: daysAgo(ageInDays(ph.end) - shift) }))
      back = startAge + 14
      demand = { ...d, phases, id: `DMD-${String(demands.length + 1).padStart(4, '0')}`, status: i.status === 'Implemented' ? 'Delivered' : 'In delivery', createdBy: DEMO_DECIDER, createdAt: daysAgo(back - 3) }
    }
    const at = daysAgo(back)
    const showcase = i.id === SHOWCASE_ID
    decisions.push({
      id: `DEC-S-${i.id}`,
      ideaId: i.id,
      kind,
      rationale: showcase ? SHOWCASE_RATIONALE : SEED_RATIONALE[kind],
      aiRecommendation: showcase ? 'Accept' : undefined,
      by: DEMO_DECIDER,
      at,
      fromStatus: 'ForDecision',
      toStatus: DECISION_STATUS[kind],
      netScore: i.netScore,
      reviewOn: kind === 'Park' ? daysAgo(back - 120) : undefined,
      respondBy: kind === 'RequestInfo' ? daysAgo(back - 14) : undefined,
    })
    audit.push({ id: `AU-S-${i.id}`, at: `${at}T10:00:00`, actor: DEMO_DECIDER, role: 'DecisionMaker', ideaId: i.id, action: 'decision', detail: `${DECISION_LABEL[kind]}${showcase ? ' (AI advised Accept)' : ''}: ${showcase ? SHOWCASE_RATIONALE : SEED_RATIONALE[kind]}` })
    if (demand) {
      demands.push(demand)
      audit.push({ id: `AU-SD-${i.id}`, at: `${demand.createdAt}T11:00:00`, actor: DEMO_DECIDER, role: 'DecisionMaker', ideaId: i.id, action: 'demand-created', detail: `Raised demand ${demand.id} “${demand.title}” (${demand.priority} priority, sponsor ${demand.sponsor}).` })
    }
  }
  seedCache = { decisions, demands, audit }
  return seedCache
}

/* ---------- Store ---------- */

interface DecisionState {
  /** Decisions, demands and audit entries made in this browser (append-only). */
  decisions: Decision[]
  demands: Demand[]
  audit: DecisionAudit[]
  /** Re-checks permission and validation; the UI check is not the only gate (BR-SEC-01). */
  /** Delivery status changes, by demand id (applies to seed and new demands alike). */
  demandStatus: Record<string, DemandStatus>
  decide: (input: DecisionInput) => Result<Decision>
  createDemand: (draft: DemandDraft) => Result<Demand>
  /** Raised → In delivery (idea → In implementation), In delivery → Delivered (idea → Implemented). */
  advanceDemand: (ideaId: string) => Result<Demand>
  log: (e: Omit<DecisionAudit, 'id' | 'at' | 'actor' | 'role'>) => void
}

function allDemands(user: Demand[], status: Record<string, DemandStatus> = {}): Demand[] {
  return [...seed().demands, ...user].map((d) => (status[d.id] ? { ...d, status: status[d.id] } : d))
}

export const useDecisionStore = create<DecisionState>()(
  persist(
    (set, get) => ({
      decisions: [],
      demands: [],
      audit: [],
      demandStatus: {},
      decide: (input) => {
        const { role, user } = useSession.getState()
        const all = getAllIdeas()
        const idea = all.find((i) => i.id === input.ideaId)
        const entry = (action: DecisionAudit['action'], ideaId: string, detail: string): DecisionAudit => ({ id: uid('AU'), at: nowStamp(), actor: user.name, role, ideaId, action, detail })
        const block = decisionBlock(role, user.name, idea)
        if (!block.ok) {
          set((s) => ({ audit: [...s.audit, entry('denied', input.ideaId, `Attempted to ${DECISION_LABEL[input.kind].toLowerCase()}: ${block.reason}`)] }))
          return block
        }
        const problems = validateDecision(input, idea, all)
        if (problems.length) return { ok: false, reason: problems.join(' ') }
        const prev = idea!
        const toStatus = DECISION_STATUS[input.kind]
        const rationale = input.rationale.trim()
        const decision: Decision = {
          id: uid('DEC'),
          ideaId: prev.id,
          kind: input.kind,
          rationale,
          by: user.name,
          at: APP_TODAY,
          fromStatus: prev.status,
          toStatus,
          aiRecommendation: input.aiRecommendation,
          netScore: prev.netScore,
          mergedInto: input.kind === 'Merge' ? input.mergedInto : undefined,
          reviewOn: input.kind === 'Park' ? input.reviewOn : undefined,
          respondBy: input.kind === 'RequestInfo' ? input.respondBy : undefined,
        }
        const ideas = useIdeaStore.getState()
        const extra = input.kind === 'Merge' ? ` into ${input.mergedInto}` : input.kind === 'Park' ? ` until ${input.reviewOn}` : input.kind === 'RequestInfo' ? `, reply by ${input.respondBy}` : ''
        ideas.mutate(
          prev.id,
          (i) => {
            const next: IdeaRecord = { ...i, status: toStatus, statusSince: APP_TODAY }
            if (input.kind === 'Merge') next.mergedInto = input.mergedInto
            // An accepted idea carries its expected value into the portfolio.
            if (input.kind === 'Accept' && next.potentialCr === undefined) {
              const e = i.impact ?? estimateImpact(i)
              next.potentialCr = Math.round(((e.lowCr + e.highCr) / 2) * 100) / 100
            }
            return next
          },
          { actor: user.name, activity: { kind: 'status', text: `${DECISION_PAST[input.kind]}${extra}. Rationale: ${rationale}` } },
        )
        const audit = [entry('decision', prev.id, `${DECISION_LABEL[input.kind]}${extra} (from ${prev.status}; AI advised ${input.aiRecommendation ? DECISION_LABEL[input.aiRecommendation] : 'nothing'}): ${rationale}`)]
        if (input.kind === 'Merge' && input.mergedInto) {
          // The surviving idea absorbs the merged idea's author, benefits and link (versioned by mutate).
          ideas.mutate(
            input.mergedInto,
            (t) => ({
              ...t,
              benefits: [...t.benefits, ...prev.benefits.filter((b) => b.trim() && !t.benefits.includes(b))],
              contributors: t.author === prev.author || t.contributors.some((c) => c.name === prev.author) ? t.contributors : [...t.contributors, { name: prev.author, permission: 'Edit' }],
              linkedIdeas: t.linkedIdeas.includes(prev.id) ? t.linkedIdeas : [...t.linkedIdeas, prev.id],
              mergedFrom: [...(t.mergedFrom ?? []), prev.id],
            }),
            { actor: user.name, versionSummary: `Merged ${prev.id} “${prev.title}” into this idea`, activity: { kind: 'status', text: `merged ${prev.id} “${prev.title}” into this idea; ${prev.author} joins as a contributor` } },
          )
          audit.push(entry('merge-received', input.mergedInto, `Received ${prev.id} “${prev.title}” by merge.`))
        }
        set((s) => ({ decisions: [...s.decisions, decision], audit: [...s.audit, ...audit] }))
        return { ok: true, value: decision }
      },
      createDemand: (draft) => {
        const { role, user } = useSession.getState()
        const idea = getAllIdeas().find((i) => i.id === draft.ideaId)
        const demands = allDemands(get().demands, get().demandStatus)
        const block = demandBlock(role, idea, demands.find((d) => d.ideaId === draft.ideaId))
        if (!block.ok) {
          set((s) => ({ audit: [...s.audit, { id: uid('AU'), at: nowStamp(), actor: user.name, role, ideaId: draft.ideaId, action: 'denied', detail: `Attempted to raise a demand: ${block.reason}` }] }))
          return block
        }
        const problems = validateDemand(draft)
        if (problems.length) return { ok: false, reason: problems.join(' ') }
        const max = demands.reduce((m, d) => Math.max(m, Number(d.id.replace(/\D/g, '')) || 0), 0)
        const demand: Demand = {
          ...draft,
          title: draft.title.trim(),
          businessCase: draft.businessCase.trim(),
          benefits: draft.benefits.map((b) => b.trim()).filter(Boolean),
          id: `DMD-${String(max + 1).padStart(4, '0')}`,
          status: 'Raised',
          createdBy: user.name,
          createdAt: APP_TODAY,
        }
        useIdeaStore.getState().mutate(draft.ideaId, (i) => i, { actor: user.name, activity: { kind: 'status', text: `raised demand ${demand.id} (${demand.priority} priority, sponsor ${demand.sponsor}); the idea is now in the Innovation Portfolio` } })
        set((s) => ({
          demands: [...s.demands, demand],
          audit: [...s.audit, { id: uid('AU'), at: nowStamp(), actor: user.name, role, ideaId: draft.ideaId, action: 'demand-created', detail: `Raised demand ${demand.id} “${demand.title}” (${demand.priority} priority, sponsor ${demand.sponsor}${demand.aiDrafted ? '; AI-drafted, reviewed by the creator' : ''}).` }],
        }))
        return { ok: true, value: demand }
      },
      advanceDemand: (ideaId) => {
        const { role, user } = useSession.getState()
        const idea = getAllIdeas().find((i) => i.id === ideaId)
        const d = allDemands(get().demands, get().demandStatus).find((x) => x.ideaId === ideaId)
        const entry = (action: DecisionAudit['action'], detail: string): DecisionAudit => ({ id: uid('AU'), at: nowStamp(), actor: user.name, role, ideaId, action, detail })
        const reason = !can(role, 'demand.manage') ? 'Your role can’t change demand status.' : !idea || !d ? 'No demand record for this idea.' : d.status === 'Delivered' ? 'Already delivered.' : null
        if (reason) {
          set((s) => ({ audit: [...s.audit, entry('denied', `Attempted to change demand status: ${reason}`)] }))
          return { ok: false, reason }
        }
        const next: DemandStatus = d!.status === 'Raised' ? 'In delivery' : 'Delivered'
        const ideaStatus: IdeaStatus = next === 'In delivery' ? 'InImplementation' : 'Implemented'
        useIdeaStore.getState().mutate(ideaId, (i) => ({ ...i, status: ideaStatus, statusSince: APP_TODAY, realizedCr: i.realizedCr ?? 0 }), {
          actor: user.name,
          activity: { kind: 'status', text: next === 'In delivery' ? `started delivery of demand ${d!.id}` : `marked demand ${d!.id} as delivered` },
        })
        set((s) => ({ demandStatus: { ...s.demandStatus, [d!.id]: next }, audit: [...s.audit, entry('demand-status', `Demand ${d!.id}: ${d!.status} → ${next}.`)] }))
        return { ok: true, value: { ...d!, status: next } }
      },
      log: (e) => {
        const { role, user } = useSession.getState()
        set((s) => ({ audit: [...s.audit, { ...e, id: uid('AU'), at: nowStamp(), actor: user.name, role }] }))
      },
    }),
    { name: 'innovation-hub-decisions', version: 1 },
  ),
)

/* ---------- Selectors (seed merged with this browser's records) ---------- */

export function useAllDecisions(): Decision[] {
  const user = useDecisionStore((s) => s.decisions)
  return useMemo(() => [...seed().decisions, ...user], [user])
}

export function useAllDemands(): Demand[] {
  const user = useDecisionStore((s) => s.demands)
  const status = useDecisionStore((s) => s.demandStatus)
  return useMemo(() => allDemands(user, status), [user, status])
}

export function useDecisionAudit(): DecisionAudit[] {
  const user = useDecisionStore((s) => s.audit)
  return useMemo(() => [...seed().audit, ...user].sort((a, b) => b.at.localeCompare(a.at)), [user])
}

/** Decision history for one idea, oldest first. */
export function useIdeaDecisions(ideaId: string | undefined): Decision[] {
  const all = useAllDecisions()
  return useMemo(() => all.filter((d) => d.ideaId === ideaId).sort((a, b) => a.at.localeCompare(b.at)), [all, ideaId])
}

/** Non-hook access for services (Copilot, retrieval). */
export function getAllDemands(): Demand[] {
  const s = useDecisionStore.getState()
  return allDemands(s.demands, s.demandStatus)
}

export function getAllDecisions(): Decision[] {
  return [...seed().decisions, ...useDecisionStore.getState().decisions]
}
