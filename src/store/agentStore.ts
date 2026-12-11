import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { can } from '../app/permissions'
import { APP_TODAY, daysAgo } from '../domain/dates'
import { SEED_GOVERNANCE } from '../mock/agentRuns'
import { authorise, validateConfig, type AgentAction } from '../services/ai/governance/policy'
import { AGENT_BY_KEY, type AgentConfig, type AgentKey } from '../services/ai/governance/registry'
import type { AgentRun, ApprovalRequest, GovEvent } from '../services/ai/governance/types'
import type { Citation } from '../services/ai/platform/types'
import { uid, useIdeaStore } from './ideaStore'
import { useSession } from './sessionStore'

export type Result<T> = { ok: true; value: T } | { ok: false; reason: string }

const stamp = () => `${APP_TODAY}T${new Date().toTimeString().slice(0, 8)}`
let seq = 0
const id = (p: string) => `${p}-${Date.now().toString(36)}-${++seq}`

interface Override extends AgentConfig {
  changedBy: string
  changedAt: string
}

interface AgentGovState {
  /** Attributed configuration changes; the registry holds the defaults. */
  overrides: Partial<Record<AgentKey, Override>>
  /** Runs, approvals and events created in this browser (mock history is merged in by selectors). */
  runs: AgentRun[]
  approvals: ApprovalRequest[]
  approvalUpdates: Record<string, Pick<ApprovalRequest, 'status' | 'decidedBy' | 'decidedAt' | 'reason'>>
  events: GovEvent[]
  updateConfig: (agent: AgentKey, next: AgentConfig, reason: string) => Result<AgentConfig>
  logRun: (run: Omit<AgentRun, 'id' | 'at' | 'agentVersion' | 'live'>) => AgentRun
  /** Every agent action goes through here: policy check, then run, approval request or block. */
  attempt: (agent: AgentKey, action: AgentAction, opts: { target: { kind: 'idea'; id: string; title: string }; confidence: number; sources: Citation[]; proposal: string; payload?: ApprovalRequest['payload'] }) => { outcome: 'allowed' | 'needs-approval' | 'blocked'; run: AgentRun; approval?: ApprovalRequest; reason?: string }
  decide: (approvalId: string, decision: 'Approved' | 'Rejected', reason: string) => Result<ApprovalRequest>
}

/** Effective configuration: registry defaults plus the latest administrator override. */
export function configOf(agent: AgentKey, overrides = useAgentStore.getState().overrides): AgentConfig {
  const o = overrides[agent]
  const d = AGENT_BY_KEY[agent].defaults
  return o ? { enabled: o.enabled, tools: o.tools, scopes: o.scopes, roles: o.roles, approval: o.approval, minConfidence: o.minConfidence } : d
}

export function allApprovals(s: Pick<AgentGovState, 'approvals' | 'approvalUpdates'> = useAgentStore.getState()): ApprovalRequest[] {
  return [...SEED_GOVERNANCE.approvals, ...s.approvals].map((a) => (s.approvalUpdates[a.id] ? { ...a, ...s.approvalUpdates[a.id] } : a))
}

export const useAgentStore = create<AgentGovState>()(
  persist(
    (set, get) => ({
      overrides: {},
      runs: [],
      approvals: [],
      approvalUpdates: {},
      events: [],
      updateConfig: (agent, next, reason) => {
        const { role, user } = useSession.getState()
        if (!can(role, 'agents.manage')) {
          set((s) => ({ events: [...s.events, { id: id('GE'), at: stamp(), actor: user.name, role, kind: 'blocked', agent, detail: `Attempted to change ${AGENT_BY_KEY[agent].name} without the agents.manage permission.` }] }))
          return { ok: false, reason: 'Only an Administrator can change agent configuration.' }
        }
        const problems = validateConfig(next, reason)
        if (problems.length) return { ok: false, reason: problems.join(' ') }
        const before = configOf(agent, get().overrides)
        const changed = (Object.keys(next) as (keyof AgentConfig)[]).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(before[k]))
        if (!changed.length) return { ok: false, reason: 'Nothing changed.' }
        const pickKeys = (c: AgentConfig) => Object.fromEntries(changed.map((k) => [k, c[k]])) as Partial<AgentConfig>
        set((s) => ({
          overrides: { ...s.overrides, [agent]: { ...next, changedBy: user.name, changedAt: stamp() } },
          events: [...s.events, { id: id('GE'), at: stamp(), actor: user.name, role, kind: 'config-change', agent, detail: `Changed ${changed.join(', ')}. Reason: ${reason.trim()}`, before: pickKeys(before), after: pickKeys(next), ref: { kind: 'agent', id: agent } }],
        }))
        return { ok: true, value: next }
      },
      logRun: (run) => {
        const full: AgentRun = { ...run, id: id('RUN'), at: stamp(), agentVersion: AGENT_BY_KEY[run.agent].version, live: true }
        set((s) => ({ runs: [...s.runs, full].slice(-500) }))
        return full
      },
      attempt: (agent, action, opts) => {
        const { role, user } = useSession.getState()
        const cfg = configOf(agent, get().overrides)
        const auth = authorise(agent, cfg, action)
        const base: AgentRun = { id: id('RUN'), at: stamp(), agent, agentVersion: AGENT_BY_KEY[agent].version, triggeredBy: user.name, role, trigger: 'User', target: opts.target, tools: [action.tool], status: 'Succeeded', durationMs: 60, confidence: opts.confidence, sources: opts.sources, output: opts.proposal, retries: 0, live: true }
        if (auth.outcome === 'blocked') {
          const run: AgentRun = { ...base, status: 'Blocked', error: { code: 'POLICY_BLOCKED', message: auth.reason, handling: 'Action refused, nothing changed.' } }
          set((s) => ({ runs: [...s.runs, run], events: [...s.events, { id: id('GE'), at: run.at, actor: 'Policy engine', kind: 'blocked', agent, detail: auth.reason, ref: { kind: 'idea', id: opts.target.id } }] }))
          return { outcome: 'blocked', run, reason: auth.reason }
        }
        if (auth.outcome === 'needs-approval' && action.kind === 'write') {
          const approval: ApprovalRequest = { id: id('AP'), agent, runId: base.id, at: base.at, action: action.tool, target: opts.target, proposal: opts.proposal, payload: opts.payload, confidence: opts.confidence, sources: opts.sources, approverRoles: auth.approverRoles, status: 'Pending' }
          const run: AgentRun = { ...base, status: 'Awaiting approval', approvalId: approval.id, output: `${opts.proposal} (waiting for a person)` }
          set((s) => ({ runs: [...s.runs, run], approvals: [...s.approvals, approval] }))
          return { outcome: 'needs-approval', run, approval }
        }
        set((s) => ({ runs: [...s.runs, base] }))
        return { outcome: 'allowed', run: base }
      },
      decide: (approvalId, decision, reason) => {
        const { role, user } = useSession.getState()
        const a = allApprovals(get()).find((x) => x.id === approvalId)
        if (!a) return { ok: false, reason: 'Approval request not found.' }
        if (a.status !== 'Pending') return { ok: false, reason: `Already ${a.status.toLowerCase()}.` }
        if (!a.approverRoles.includes(role)) {
          set((s) => ({ events: [...s.events, { id: id('GE'), at: stamp(), actor: user.name, role, kind: 'blocked', agent: a.agent, detail: `Attempted to ${decision === 'Approved' ? 'approve' : 'reject'} ${a.id} without the approver role (${a.approverRoles.join(', ')}).`, ref: { kind: 'approval', id: a.id } }] }))
          return { ok: false, reason: `Only ${a.approverRoles.join(' or ')} can decide this request.` }
        }
        if (decision === 'Rejected' && reason.trim().length < 10) return { ok: false, reason: 'Give a reason for rejecting (at least 10 characters).' }
        const agentName = AGENT_BY_KEY[a.agent].name
        if (decision === 'Approved') {
          // The approved write runs through the normal store, attributed to the person who approved it.
          const ideas = useIdeaStore.getState()
          if (a.action === 'post_comment' && a.payload?.text)
            ideas.mutate(a.target.id, (i) => ({ ...i, comments: [...(i.comments ?? []), { id: uid('c'), author: `${agentName} (AI)`, text: a.payload!.text!, at: APP_TODAY, ai: a.agent === 'devils-advocate' ? 'devils-advocate' : 'facilitator' }] }), { actor: user.name, activity: { kind: 'comment', text: `approved an AI comment from ${agentName}` } })
          if (a.action === 'create_action_item' && a.payload?.text)
            ideas.mutate(a.target.id, (i) => ({ ...i, actionItems: [...(i.actionItems ?? []), { id: uid('ai'), title: a.payload!.text!, owner: a.payload!.owner ?? i.author, due: a.payload!.due ?? daysAgo(-14), done: false, createdBy: user.name, at: APP_TODAY, source: `${agentName} (AI), approved by ${user.name}` }] }), { actor: user.name, activity: { kind: 'action', text: `approved an AI-proposed action item from ${agentName}: “${a.payload!.text}”` } })
        }
        const update = { status: decision, decidedBy: user.name, decidedAt: stamp(), reason: reason.trim() || undefined }
        const effect = decision === 'Rejected' ? 'Nothing was changed.' : a.action === 'recommend_decision' ? 'Recorded as advice for the decision pack; the decision itself is still made in Ideas for Demand.' : a.action === 'send_reminder' ? `Reminder sent to ${a.payload?.recipients?.join(', ') ?? 'the evaluators'}.` : 'Applied to the idea and attributed to you.'
        set((s) => ({
          approvalUpdates: { ...s.approvalUpdates, [a.id]: update },
          events: [...s.events, { id: id('GE'), at: update.decidedAt, actor: user.name, role, kind: decision === 'Approved' ? 'approval' : 'rejection', agent: a.agent, detail: `${decision} ${agentName}: ${a.proposal} on ${a.target.id}. ${effect}${update.reason ? ` Reason: ${update.reason}` : ''}`, ref: { kind: 'approval', id: a.id } }],
        }))
        return { ok: true, value: { ...a, ...update } }
      },
    }),
    { name: 'innovation-hub-agents', version: 1 },
  ),
)

/* ---------- Hooks ---------- */

export function useAgentConfig(agent: AgentKey): AgentConfig {
  const overrides = useAgentStore((s) => s.overrides)
  return useMemo(() => configOf(agent, overrides), [agent, overrides])
}

/** Whether an agent may run for the current role (enabled and allowed). */
export function useAgentAvailable(agent: AgentKey): { ok: boolean; reason?: string } {
  const cfg = useAgentConfig(agent)
  const role = useSession((s) => s.role)
  if (!cfg.enabled) return { ok: false, reason: `${AGENT_BY_KEY[agent].name} is disabled by an administrator.` }
  if (!cfg.roles.includes(role)) return { ok: false, reason: `${AGENT_BY_KEY[agent].name} is not available to your role.` }
  return { ok: true }
}

export function agentAvailable(agent: AgentKey, role = useSession.getState().role): { ok: boolean; reason?: string } {
  const cfg = configOf(agent)
  if (!cfg.enabled) return { ok: false, reason: `${AGENT_BY_KEY[agent].name} is disabled by an administrator.` }
  if (!cfg.roles.includes(role)) return { ok: false, reason: `${AGENT_BY_KEY[agent].name} is not available to your role.` }
  return { ok: true }
}

export function useAllRuns(): AgentRun[] {
  const live = useAgentStore((s) => s.runs)
  // Mock history predates this session, so live runs always come first, newest first.
  return useMemo(() => [...[...live].reverse(), ...[...SEED_GOVERNANCE.runs].sort((a, b) => b.at.localeCompare(a.at))], [live])
}

export function useAllApprovals(): ApprovalRequest[] {
  const approvals = useAgentStore((s) => s.approvals)
  const updates = useAgentStore((s) => s.approvalUpdates)
  return useMemo(() => allApprovals({ approvals, approvalUpdates: updates }).sort((a, b) => b.at.localeCompare(a.at)), [approvals, updates])
}

export function useGovEvents(): GovEvent[] {
  const events = useAgentStore((s) => s.events)
  return useMemo(() => [...SEED_GOVERNANCE.events, ...events].sort((a, b) => b.at.localeCompare(a.at)), [events])
}

export function useAgentOverrides() {
  return useAgentStore((s) => s.overrides)
}

