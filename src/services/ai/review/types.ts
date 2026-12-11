import type { IconName } from '../../../components/icons/Icon'

/** Multi-Agent Review Board types (spec §5.2 Agent, AgentReview, AgentFinding; BR-AGR-01..06). */

export type AgentId = 'strategy' | 'finance' | 'technology' | 'operations' | 'risk' | 'customer'

export interface AgentDefinition {
  id: AgentId
  name: string
  icon: IconName
  purpose: string
  /** Instructions given to the agent (the system prompt for a real model). */
  instructions: string
  /** Steps shown while the agent runs. */
  steps: string[]
  version: string
}

export type AgentStatus = 'Idle' | 'Queued' | 'Running' | 'Done' | 'Failed'
export type Severity = 'High' | 'Medium' | 'Low'

export interface AgentFinding {
  text: string
  /** Idea field, knowledge item or similar idea the finding rests on. */
  evidence?: string
  tone: 'positive' | 'neutral' | 'negative'
}

export interface AgentRisk {
  text: string
  severity: Severity
}

export interface AgentAssessment {
  agentId: AgentId
  agentVersion: string
  /** 1–5 for the agent's own dimension. */
  score: number
  /** 0–1 */
  confidence: number
  summary: string
  findings: AgentFinding[]
  risks: AgentRisk[]
  recommendations: string[]
  durationMs: number
}

export type Recommendation = 'Proceed to evaluation' | 'Refine before evaluation' | 'Do not proceed'

export interface Conflict {
  agents: [AgentId, AgentId]
  text: string
}

export interface Synthesis {
  overallScore: number
  recommendation: Recommendation
  rationale: string
  strengths: string[]
  weaknesses: string[]
  conflicts: Conflict[]
  missing: string[]
  implementationRisks: AgentRisk[]
  nextSteps: string[]
}

export type CriterionId = 'strategic' | 'impact' | 'financial' | 'technical' | 'operational' | 'scalability' | 'risk'

export interface ScorecardRow {
  id: CriterionId
  name: string
  weight: number
  aiScore: number
  rationale: string
  /** Agents the AI score is based on. */
  from: AgentId[]
}

export interface ScoreOverride {
  score: number
  reason: string
  by: string
  at: string
}

export interface RecommendationOverride {
  recommendation: Recommendation
  reason: string
  by: string
  at: string
}

/** One complete, immutable AI review of one idea version. Human overrides are layered on top. */
export interface ReviewRun {
  id: string
  ideaId: string
  ideaVersion: number
  startedAt: string
  completedAt: string
  triggeredBy: string
  provider: string
  assessments: AgentAssessment[]
  /** Agents that failed and were not retried. */
  failed: AgentId[]
  synthesis: Synthesis | null
  scorecard: ScorecardRow[]
  overrides: Partial<Record<CriterionId, ScoreOverride>>
  recommendationOverride?: RecommendationOverride
}

export interface AuditEntry {
  id: string
  at: string
  actor: string
  ideaId: string
  runId: string
  action: 'run-started' | 'run-completed' | 'agent-failed' | 'agent-retried' | 'score-override' | 'score-override-removed' | 'recommendation-override' | 'recommendation-override-removed'
  detail: string
}

/** Live progress events from a provider while a review runs. */
export type ReviewEvent =
  | { type: 'agent-queued'; agentId: AgentId }
  | { type: 'agent-progress'; agentId: AgentId; progress: number; step: string }
  | { type: 'agent-done'; assessment: AgentAssessment }
  | { type: 'agent-failed'; agentId: AgentId; error: string }
  | { type: 'synthesis-started' }
  | { type: 'synthesis-done'; synthesis: Synthesis; scorecard: ScorecardRow[] }

export const SCORECARD_WEIGHTS: Record<CriterionId, number> = { strategic: 20, impact: 20, financial: 15, technical: 15, operational: 10, scalability: 10, risk: 10 }
