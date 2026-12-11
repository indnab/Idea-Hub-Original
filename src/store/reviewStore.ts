import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { APP_TODAY, daysAgo } from '../domain/dates'
import { versionsOf } from '../domain/idea'
import { SEED_HUBS } from '../mock/ideahubs'
import { SEED_IDEAS, SHOWCASE_DATES, SHOWCASE_ID } from '../mock/ideas'
import { AGENTS, AGENT_BY_ID, SIMULATED_ANALYSIS } from '../services/ai/review/agents'
import { buildScorecard, synthesise } from '../services/ai/review/synthesis'
import type { AuditEntry, CriterionId, Recommendation, ReviewRun } from '../services/ai/review/types'

/** A timestamp on the prototype's fixed date, with the real time of day (audit entries need order). */
export function nowStamp(): string {
  return `${APP_TODAY}T${new Date().toTimeString().slice(0, 8)}`
}

let seq = 0
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${++seq}`

interface ReviewState {
  /** Append-only: runs are never edited except for the human-override layer. */
  runs: ReviewRun[]
  audit: AuditEntry[]
  addRun: (run: ReviewRun, extra?: Omit<AuditEntry, 'id'>[]) => void
  log: (e: Omit<AuditEntry, 'id' | 'at'>) => void
  overrideScore: (runId: string, criterion: CriterionId, score: number | null, reason: string, actor: string, label: string) => void
  overrideRecommendation: (runId: string, recommendation: Recommendation | null, reason: string, actor: string) => void
}

/** A completed review on the control tower idea, so the board has history to show. */
function seedRuns(): { runs: ReviewRun[]; audit: AuditEntry[] } {
  const idea = SEED_IDEAS.find((i) => i.title === 'AI-enabled Logistics Control Tower')
  if (!idea) return { runs: [], audit: [] }
  const hub = SEED_HUBS.find((h) => h.id === idea.hubId)
  const ctx = { idea, hub, all: SEED_IDEAS }
  const assessments = AGENTS.map((a) => ({ agentId: a.id, agentVersion: a.version, durationMs: 2400 + a.steps.length * 300, ...SIMULATED_ANALYSIS[a.id](ctx) }))
  const at = daysAgo(Math.max(2, 30))
  const run: ReviewRun = {
    id: 'RV-seed-0001',
    ideaId: idea.id,
    ideaVersion: versionsOf(idea).at(-1)!.no,
    startedAt: `${at}T10:14:05`,
    completedAt: `${at}T10:14:19`,
    triggeredBy: 'Ananya Iyer',
    provider: 'Simulated agents (prototype)',
    assessments,
    failed: [],
    synthesis: synthesise(assessments, [], ctx),
    scorecard: buildScorecard(assessments, ctx),
    overrides: {
      technical: { score: 4.5, reason: 'Four of the top five carriers already have APIs (confirmed in the action item).', by: 'Karthik Reddy', at: `${at}T15:40:11` },
    },
  }
  const runs: ReviewRun[] = [run]
  const audit: AuditEntry[] = [
    { id: 'au-s1', at: run.startedAt, actor: run.triggeredBy, ideaId: idea.id, runId: run.id, action: 'run-started', detail: `Started an AI assessment of version ${run.ideaVersion}` },
    { id: 'au-s2', at: run.completedAt, actor: 'System', ideaId: idea.id, runId: run.id, action: 'run-completed', detail: `6 agents completed · overall ${run.synthesis!.overallScore.toFixed(1)} · ${run.synthesis!.recommendation}` },
    { id: 'au-s3', at: run.overrides.technical!.at, actor: 'Karthik Reddy', ideaId: idea.id, runId: run.id, action: 'score-override', detail: `Technical feasibility ${run.scorecard.find((r) => r.id === 'technical')!.aiScore.toFixed(1)} → 4.5: ${run.overrides.technical!.reason}` },
  ]
  // The showcase idea: a clean run on its submitted version, no overrides.
  const sc = SEED_IDEAS.find((i) => i.id === SHOWCASE_ID)
  if (sc) {
    const sctx = { idea: sc, hub: SEED_HUBS.find((h) => h.id === sc.hubId), all: SEED_IDEAS }
    const sa = AGENTS.map((a) => ({ agentId: a.id, agentVersion: a.version, durationMs: 2100 + a.steps.length * 280, ...SIMULATED_ANALYSIS[a.id](sctx) }))
    const d = SHOWCASE_DATES.reviewed
    const srun: ReviewRun = { id: 'RV-seed-0002', ideaId: sc.id, ideaVersion: versionsOf(sc).at(-1)!.no, startedAt: `${d}T11:02:10`, completedAt: `${d}T11:02:24`, triggeredBy: 'Priya Sharma', provider: 'Simulated agents (prototype)', assessments: sa, failed: [], synthesis: synthesise(sa, [], sctx), scorecard: buildScorecard(sa, sctx), overrides: {} }
    runs.push(srun)
    audit.push(
      { id: 'au-sc1', at: srun.startedAt, actor: 'Priya Sharma', ideaId: sc.id, runId: srun.id, action: 'run-started', detail: `Started an AI assessment of version ${srun.ideaVersion}` },
      { id: 'au-sc2', at: srun.completedAt, actor: 'System', ideaId: sc.id, runId: srun.id, action: 'run-completed', detail: `6 agents completed · overall ${srun.synthesis!.overallScore.toFixed(1)} · ${srun.synthesis!.recommendation}` },
    )
  }
  return { runs, audit }
}

const SEED = seedRuns()
export const SEED_REVIEW = SEED.runs[0]

export const useReviewStore = create<ReviewState>()(
  persist(
    (set) => ({
      runs: SEED.runs,
      audit: SEED.audit,
      addRun: (run, extra = []) => set((s) => ({ runs: [...s.runs, run], audit: [...s.audit, ...extra.map((e) => ({ ...e, id: uid('au') }))] })),
      log: (e) => set((s) => ({ audit: [...s.audit, { ...e, id: uid('au'), at: nowStamp() }] })),
      overrideScore: (runId, criterion, score, reason, actor, label) =>
        set((s) => {
          const run = s.runs.find((r) => r.id === runId)
          if (!run) return s
          const row = run.scorecard.find((r) => r.id === criterion)
          const before = run.overrides[criterion]?.score ?? row?.aiScore
          const overrides = { ...run.overrides }
          if (score === null) delete overrides[criterion]
          else overrides[criterion] = { score, reason, by: actor, at: nowStamp() }
          const entry: AuditEntry = {
            id: uid('au'),
            at: nowStamp(),
            actor,
            ideaId: run.ideaId,
            runId,
            action: score === null ? 'score-override-removed' : 'score-override',
            detail: score === null ? `${label}: override removed, back to AI ${row?.aiScore.toFixed(1)}` : `${label} ${before?.toFixed(1)} → ${score.toFixed(1)}: ${reason}`,
          }
          return { runs: s.runs.map((r) => (r.id === runId ? { ...r, overrides } : r)), audit: [...s.audit, entry] }
        }),
      overrideRecommendation: (runId, recommendation, reason, actor) =>
        set((s) => {
          const run = s.runs.find((r) => r.id === runId)
          if (!run) return s
          const before = run.recommendationOverride?.recommendation ?? run.synthesis?.recommendation
          const entry: AuditEntry = {
            id: uid('au'),
            at: nowStamp(),
            actor,
            ideaId: run.ideaId,
            runId,
            action: recommendation ? 'recommendation-override' : 'recommendation-override-removed',
            detail: recommendation ? `Recommendation “${before}” → “${recommendation}”: ${reason}` : `Recommendation override removed, back to AI “${run.synthesis?.recommendation}”`,
          }
          return {
            runs: s.runs.map((r) => (r.id === runId ? { ...r, recommendationOverride: recommendation ? { recommendation, reason, by: actor, at: nowStamp() } : undefined } : r)),
            audit: [...s.audit, entry],
          }
        }),
    }),
    {
      name: 'innovation-hub-reviews',
      version: 2,
      // v2 adds the showcase run; keep the user's runs and audit.
      migrate: (old) => {
        const prev = (old ?? {}) as { runs?: ReviewRun[]; audit?: AuditEntry[] }
        const runs = prev.runs ?? []
        const audit = prev.audit ?? []
        return { runs: [...SEED.runs.filter((r) => !runs.some((x) => x.id === r.id)), ...runs], audit: [...SEED.audit.filter((a) => !audit.some((x) => x.id === a.id)), ...audit] }
      },
    },
  ),
)

export { AGENT_BY_ID }
