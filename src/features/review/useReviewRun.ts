import { useCallback, useEffect, useRef, useState } from 'react'
import { versionsOf, type IdeaRecord } from '../../domain/idea'
import type { IdeaHub } from '../../domain/types'
import { AGENTS } from '../../services/ai/review/agents'
import { runReview } from '../../services/ai/review/orchestrator'
import { getProvider, type SimulationOptions } from '../../services/ai/review/provider'
import type { AgentAssessment, AgentId, AgentStatus, ReviewRun } from '../../services/ai/review/types'
import { nowStamp, useReviewStore } from '../../store/reviewStore'
import { agentAvailable, useAgentStore } from '../../store/agentStore'
import { REVIEW_AGENT_KEY } from '../../services/ai/governance/registry'

export interface LiveAgent {
  status: AgentStatus
  progress: number
  step: string
  error?: string
}

const idle = (): Record<AgentId, LiveAgent> => Object.fromEntries(AGENTS.map((a) => [a.id, { status: 'Idle', progress: 0, step: '' }])) as Record<AgentId, LiveAgent>

/**
 * Drives one live AI assessment: agent states for the dashboard, then a stored, immutable
 * ReviewRun with audit entries. Retry re-runs only the failed agents and stores a new run.
 */
export function useReviewRun(idea: IdeaRecord | undefined, hub: IdeaHub | undefined, all: IdeaRecord[], actor: string) {
  const addRun = useReviewStore((s) => s.addRun)
  const [live, setLive] = useState<Record<AgentId, LiveAgent>>(idle)
  const [phase, setPhase] = useState<'idle' | 'agents' | 'synthesis' | 'done'>('idle')
  const [partial, setPartial] = useState<AgentAssessment[]>([])
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])

  const start = useCallback(
    async (opts: SimulationOptions & { only?: AgentId[]; keep?: AgentAssessment[] } = {}) => {
      if (!idea) return
      abort.current?.abort()
      const ctrl = new AbortController()
      abort.current = ctrl
      const provider = getProvider(opts)
      const startedAt = nowStamp()
      const runId = `RV-${Date.now().toString(36)}`
      setPhase('agents')
      setPartial(opts.keep ?? [])
      // Governance: agents disabled by an administrator, or not allowed for this role, don't run.
      const blocked = AGENTS.filter((a) => !agentAvailable(REVIEW_AGENT_KEY[a.id]).ok)
      const only = (opts.only ?? AGENTS.map((a) => a.id)).filter((id) => !blocked.some((b) => b.id === id))
      setLive((l) => {
        const next = idle()
        for (const a of opts.keep ?? []) next[a.agentId] = { status: 'Done', progress: 100, step: 'Kept from the previous run' }
        for (const b of blocked) next[b.id] = { status: 'Failed', progress: 0, step: 'Not run', error: agentAvailable(REVIEW_AGENT_KEY[b.id]).reason }
        return opts.only ? { ...l, ...Object.fromEntries(Object.entries(next).filter(([k]) => !opts.only!.includes(k as AgentId))) } : next
      })
      const gov = useAgentStore.getState()
      const target = { kind: 'idea' as const, id: idea.id, title: idea.title }
      const t0 = performance.now()
      try {
        const result = await runReview(
          provider,
          { idea, hub, all },
          (e) => {
            if (e.type === 'agent-queued') setLive((l) => ({ ...l, [e.agentId]: { status: 'Queued', progress: 0, step: 'Waiting to start' } }))
            if (e.type === 'agent-progress') setLive((l) => ({ ...l, [e.agentId]: { status: 'Running', progress: e.progress, step: e.step } }))
            if (e.type === 'agent-done') {
              setLive((l) => ({ ...l, [e.assessment.agentId]: { status: 'Done', progress: 100, step: 'Done' } }))
              setPartial((p) => [...p.filter((x) => x.agentId !== e.assessment.agentId), e.assessment])
            }
            if (e.type === 'agent-failed') setLive((l) => ({ ...l, [e.agentId]: { status: 'Failed', progress: l[e.agentId].progress, step: 'Failed', error: e.error } }))
            if (e.type === 'synthesis-started') setPhase('synthesis')
          },
          ctrl.signal,
          only,
          opts.keep,
        )
        const ms = Math.round(performance.now() - t0)
        for (const a of result.assessments.filter((x) => only.includes(x.agentId)))
          gov.logRun({ agent: REVIEW_AGENT_KEY[a.agentId], triggeredBy: actor, trigger: 'User', target, tools: ['read_idea', 'read_hubs', 'search_knowledge'], status: 'Succeeded', durationMs: a.durationMs || ms, confidence: a.confidence, sources: [{ kind: 'idea', id: idea.id, title: idea.title, to: `/ideas/${idea.id}` }], output: a.summary, retries: 0 })
        for (const f of result.failed.filter((x) => only.includes(x) || blocked.some((b) => b.id === x))) {
          const off = blocked.some((b) => b.id === f)
          gov.logRun({ agent: REVIEW_AGENT_KEY[f], triggeredBy: actor, trigger: 'User', target, tools: [], status: off ? 'Blocked' : 'Failed', durationMs: off ? 0 : ms, sources: [], output: 'No assessment.', error: off ? { code: 'DISABLED', message: agentAvailable(REVIEW_AGENT_KEY[f]).reason ?? 'Disabled', handling: 'Skipped and reported as missing information; the synthesis does not guess its score.' } : { code: 'TIMEOUT', message: 'The agent did not complete.', handling: 'Reported as missing information; retry is available on the Review Board.' }, retries: 0 })
        }
        if (result.synthesis) gov.logRun({ agent: 'review-synthesis', triggeredBy: actor, trigger: 'Event', target, tools: ['read_evaluations', 'suggest_scores'], status: 'Succeeded', durationMs: ms, confidence: result.assessments.length ? Math.round((result.assessments.reduce((n, a) => n + a.confidence, 0) / result.assessments.length) * 100) / 100 : undefined, sources: [{ kind: 'idea', id: idea.id, title: idea.title, to: `/ideas/${idea.id}` }], output: `${result.synthesis.overallScore ? `Overall ${result.synthesis.overallScore.toFixed(1)}` : 'No overall score'} · ${result.synthesis.recommendation}`, retries: 0 })
        const run: ReviewRun = {
          id: runId,
          ideaId: idea.id,
          ideaVersion: versionsOf(idea).at(-1)!.no,
          startedAt,
          completedAt: nowStamp(),
          triggeredBy: actor,
          provider: provider.label,
          assessments: result.assessments,
          failed: result.failed,
          synthesis: result.synthesis,
          scorecard: result.scorecard,
          overrides: {},
        }
        const base = { actor, ideaId: idea.id, runId }
        addRun(run, [
          { ...base, at: startedAt, action: opts.only ? 'agent-retried' : 'run-started', detail: opts.only ? `Retried ${opts.only.length} agent${opts.only.length > 1 ? 's' : ''} on version ${run.ideaVersion}` : `Started an AI assessment of version ${run.ideaVersion} (${provider.label})` },
          ...result.failed.map((f) => ({ ...base, actor: 'System', at: run.completedAt, action: 'agent-failed' as const, detail: `${AGENTS.find((a) => a.id === f)!.name} ${blocked.some((b) => b.id === f) ? 'was not run (disabled by an administrator)' : 'did not complete'}` })),
          { ...base, actor: 'System', at: run.completedAt, action: 'run-completed', detail: `${result.assessments.length} agents completed · ${result.synthesis && result.synthesis.overallScore ? `overall ${result.synthesis.overallScore.toFixed(1)}` : 'no overall score'} · ${result.synthesis?.recommendation}` },
        ])
        setPhase('done')
        return run
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setPhase('idle')
        return undefined
      }
    },
    [idea, hub, all, actor, addRun],
  )

  const reset = () => {
    setPhase('idle')
    setLive(idle())
    setPartial([])
  }

  return { live, phase, partial, start, reset, running: phase === 'agents' || phase === 'synthesis' }
}
