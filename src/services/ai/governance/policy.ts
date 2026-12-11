import type { RoleId } from '../../../app/roles'
import { AGENT_BY_KEY, TOOL_BY_ID, type AgentConfig, type AgentKey, type ToolId } from './registry'

/**
 * AI governance policy (spec §6.4, BR-AI-05..08). Pure functions used by the agent store, the
 * admin UI and tests:
 *   - agents are advisory: they never approve, reject, shortlist or merge ideas, never record or
 *     change a business decision, never submit evaluations, raise demands or record benefits
 *   - writes an agent proposes (comments, action items, reminders) wait at a human approval
 *     checkpoint unless the agent is configured as advisory-only, in which case it cannot write
 *   - an agent acts only while enabled, with tools assigned to it, for roles allowed to use it
 */

/** Consequential tools stay with people. They can't be assigned, whatever the configuration says. */
export const CONSEQUENTIAL: ToolId[] = ['set_idea_status', 'record_decision', 'submit_evaluation', 'create_demand', 'record_benefits']

export const GUARDRAILS: { id: string; rule: string; enforcement: string }[] = [
  { id: 'G1', rule: 'Agents cannot approve, reject, shortlist, park or merge ideas.', enforcement: 'Status-changing tools are not assignable; attempts are blocked and logged. Only people with the decision or moderation capability change status.' },
  { id: 'G2', rule: 'Agents cannot record or modify an authorised business decision.', enforcement: 'The decision store accepts decisions only from a signed-in Business Decision Maker; agent recommendations are stored as advice next to the human decision.' },
  { id: 'G3', rule: 'Agents cannot submit evaluations, raise demands or record realised benefits.', enforcement: 'Those actions check the person’s role in their own store; agents have no path to them.' },
  { id: 'G4', rule: 'Every agent write waits for human approval unless the agent is advisory-only.', enforcement: 'Writes become approval requests. The approver must hold the matching capability; rejection needs a reason.' },
  { id: 'G5', rule: 'Every AI output is attributed, scored for confidence and logged.', enforcement: 'Execution logs record agent version, sources, confidence, duration and errors. Outputs below the agent’s confidence threshold are flagged for review.' },
  { id: 'G6', rule: 'Failures never fall through to an automatic outcome.', enforcement: 'A failed agent is retried once, then reported as missing information; the process waits for a person.' },
]

export type AgentAction =
  | { kind: 'tool'; tool: ToolId; detail: string }
  /** Attempts to change state; always routed through the policy. */
  | { kind: 'write'; tool: 'post_comment' | 'create_action_item' | 'send_reminder' | 'recommend_decision'; detail: string }
  | { kind: 'consequential'; tool: ToolId; detail: string }

export type Authorisation = { outcome: 'allowed' } | { outcome: 'needs-approval'; approverRoles: RoleId[] } | { outcome: 'blocked'; reason: string }

/** Who may approve an agent's proposed write. */
export const APPROVERS: Record<'post_comment' | 'create_action_item' | 'send_reminder' | 'recommend_decision', RoleId[]> = {
  post_comment: ['Moderator', 'Administrator'],
  create_action_item: ['Moderator', 'Administrator'],
  send_reminder: ['Moderator', 'Administrator'],
  recommend_decision: ['DecisionMaker'],
}

export function authorise(agent: AgentKey, config: AgentConfig, action: AgentAction, requestedBy?: RoleId): Authorisation {
  const name = AGENT_BY_KEY[agent].name
  if (action.kind === 'consequential' || CONSEQUENTIAL.includes(action.tool)) return { outcome: 'blocked', reason: `${name} tried to “${TOOL_BY_ID[action.tool].name.toLowerCase()}”. Consequential decisions stay with people (policy G1–G3).` }
  if (!config.enabled) return { outcome: 'blocked', reason: `${name} is disabled by an administrator.` }
  if (requestedBy && !config.roles.includes(requestedBy)) return { outcome: 'blocked', reason: `${name} is not available to the ${requestedBy} role.` }
  if (!config.tools.includes(action.tool)) return { outcome: 'blocked', reason: `${name} has no permission to use “${TOOL_BY_ID[action.tool].name}”.` }
  if (action.kind === 'write') {
    if (config.approval === 'Advisory only') return { outcome: 'blocked', reason: `${name} is advisory-only and cannot write.` }
    return { outcome: 'needs-approval', approverRoles: APPROVERS[action.tool] }
  }
  if (config.approval === 'Always approve' && TOOL_BY_ID[action.tool].kind !== 'read') return { outcome: 'needs-approval', approverRoles: ['Administrator'] }
  return { outcome: 'allowed' }
}

/** Validation for configuration changes made in /admin. */
export function validateConfig(next: AgentConfig, reason: string): string[] {
  const out: string[] = []
  const bad = next.tools.filter((t) => CONSEQUENTIAL.includes(t))
  if (bad.length) out.push(`${bad.map((t) => TOOL_BY_ID[t].name).join(', ')} can’t be given to an agent: consequential decisions stay with people.`)
  if (!next.roles.length) out.push('Allow at least one role, or disable the agent.')
  if (!next.scopes.length) out.push('Give the agent at least one data scope, or disable it.')
  if (!(next.minConfidence >= 0.3 && next.minConfidence <= 0.95)) out.push('Confidence threshold must be between 30% and 95%.')
  if (next.tools.some((t) => TOOL_BY_ID[t].kind === 'write') && next.approval === 'Advisory only') out.push('Advisory-only agents can’t hold write tools. Remove them or require approval.')
  if (reason.trim().length < 10) out.push('Give a reason for the change (at least 10 characters) for the audit trail.')
  return out
}

export type ConfidenceBand = 'High' | 'Medium' | 'Low'
export function confidenceBand(c: number): ConfidenceBand {
  return c >= 0.75 ? 'High' : c >= 0.5 ? 'Medium' : 'Low'
}
