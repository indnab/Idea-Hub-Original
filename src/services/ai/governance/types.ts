import type { RoleId } from '../../../app/roles'
import type { Citation } from '../platform/types'
import type { AgentConfig, AgentKey, ToolId } from './registry'

export type RunStatus = 'Succeeded' | 'Failed' | 'Blocked' | 'Awaiting approval'

export type ErrorCode = 'TIMEOUT' | 'SCHEMA_INVALID' | 'SOURCE_UNAVAILABLE' | 'RATE_LIMITED' | 'POLICY_BLOCKED' | 'DISABLED'

/** One agent execution: what ran, on what, with which sources, how sure it was and what happened. */
export interface AgentRun {
  id: string
  agent: AgentKey
  agentVersion: string
  /** ISO timestamp */
  at: string
  triggeredBy: string
  role?: RoleId
  trigger: 'User' | 'Scheduled' | 'Event'
  target?: { kind: 'idea' | 'ideahub' | 'knowledge' | 'question'; id: string; title: string }
  tools: ToolId[]
  status: RunStatus
  durationMs: number
  /** 0–1; absent when the run failed before producing output. */
  confidence?: number
  sources: Citation[]
  /** What the agent produced (or tried to do). */
  output: string
  error?: { code: ErrorCode; message: string; handling: string }
  retries: number
  approvalId?: string
  /** Live run in this browser (vs. mock history). */
  live?: boolean
}

export type ApprovalAction = 'post_comment' | 'create_action_item' | 'send_reminder' | 'recommend_decision'

export interface ApprovalRequest {
  id: string
  agent: AgentKey
  runId: string
  at: string
  action: ApprovalAction
  target: { kind: 'idea'; id: string; title: string }
  /** What will happen if approved. */
  proposal: string
  /** Payload for executable actions. */
  payload?: { text?: string; owner?: string; due?: string; recipients?: string[] }
  confidence: number
  sources: Citation[]
  approverRoles: RoleId[]
  status: 'Pending' | 'Approved' | 'Rejected'
  decidedBy?: string
  decidedAt?: string
  reason?: string
}

export type GovEventKind = 'config-change' | 'approval' | 'rejection' | 'blocked' | 'human-override' | 'error-handled'

/** AI governance audit trail entry. */
export interface GovEvent {
  id: string
  at: string
  actor: string
  role?: string
  kind: GovEventKind
  agent?: AgentKey
  detail: string
  /** Record affected, for drill-down. */
  ref?: { kind: 'idea' | 'run' | 'approval' | 'agent'; id: string }
  before?: Partial<AgentConfig>
  after?: Partial<AgentConfig>
}
