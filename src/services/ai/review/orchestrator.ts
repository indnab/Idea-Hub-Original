import { AGENTS, type ReviewContext } from './agents'
import type { ReviewProvider } from './provider'
import type { AgentAssessment, AgentId, ReviewEvent, ScorecardRow, Synthesis } from './types'

export interface OrchestratorResult {
  assessments: AgentAssessment[]
  failed: AgentId[]
  synthesis: Synthesis | null
  scorecard: ScorecardRow[]
}

/**
 * Runs the six agents in parallel (staggered activation), then the synthesis agent.
 * Emits events for the live dashboard. A failing agent never stops the others (spec ERR-13).
 */
export async function runReview(
  provider: ReviewProvider,
  ctx: ReviewContext,
  onEvent: (e: ReviewEvent) => void,
  signal: AbortSignal,
  only?: AgentId[],
  keep: AgentAssessment[] = [],
): Promise<OrchestratorResult> {
  const agents = AGENTS.filter((a) => !only || only.includes(a.id))
  agents.forEach((a) => onEvent({ type: 'agent-queued', agentId: a.id }))
  const results = await Promise.all(
    agents.map(async (a, i) => {
      await new Promise((r) => setTimeout(r, 180 * i))
      try {
        const assessment = await provider.runAgent(a.id, ctx, (progress, step) => onEvent({ type: 'agent-progress', agentId: a.id, progress, step }), signal)
        onEvent({ type: 'agent-done', assessment })
        return assessment
      } catch (err) {
        if ((err as Error).name === 'AbortError') throw err
        onEvent({ type: 'agent-failed', agentId: a.id, error: (err as Error).message })
        return null
      }
    }),
  )
  const fresh = results.filter((r): r is AgentAssessment => Boolean(r))
  const assessments = [...keep.filter((k) => !fresh.some((f) => f.agentId === k.agentId)), ...fresh]
  const failed = AGENTS.map((a) => a.id).filter((id) => !assessments.some((x) => x.agentId === id))
  onEvent({ type: 'synthesis-started' })
  const { synthesis, scorecard } = await provider.synthesise(assessments, failed, ctx)
  onEvent({ type: 'synthesis-done', synthesis, scorecard })
  return { assessments, failed, synthesis, scorecard }
}
