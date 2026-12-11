import type { RoleId } from './roles'

/**
 * Capabilities from the permission matrix in docs/product-specification.md §2.3.
 * Client-side only in the prototype; production must enforce them on the server (BR-SEC-01).
 */
export type Capability =
  | 'opportunity.propose'
  | 'opportunity.manage'
  | 'ideahub.create'
  | 'ideahub.manage'
  | 'idea.submit'
  | 'idea.edit'
  | 'idea.enrich'
  | 'idea.comment'
  | 'contributor.invite'
  | 'idea.vote'
  | 'idea.shortlist'
  | 'agentReview.trigger'
  | 'evaluation.score'
  | 'decision.make'
  | 'demand.manage'
  | 'value.record'
  | 'portfolio.viewEnterprise'
  | 'knowledge.manage'
  | 'agents.manage'
  | 'admin.manage'
  | 'audit.view'

const ALL_ROLES: Capability[] = ['idea.comment']

const ROLE_CAPABILITIES: Record<RoleId, Capability[]> = {
  Moderator: [
    'opportunity.propose', 'opportunity.manage', 'ideahub.create', 'ideahub.manage', 'idea.submit', 'idea.edit',
    'idea.enrich', 'contributor.invite', 'idea.shortlist', 'agentReview.trigger', 'portfolio.viewEnterprise', 'audit.view',
  ],
  Ideator: ['opportunity.propose', 'idea.submit', 'idea.edit', 'idea.enrich', 'contributor.invite', 'idea.vote'],
  Contributor: ['idea.edit', 'idea.enrich', 'idea.vote'],
  Voter: ['opportunity.propose', 'idea.submit', 'idea.vote'],
  Evaluator: ['opportunity.propose', 'idea.submit', 'evaluation.score', 'agentReview.trigger'],
  DecisionMaker: [
    'opportunity.propose', 'opportunity.manage', 'idea.submit', 'decision.make', 'demand.manage', 'value.record',
    'portfolio.viewEnterprise', 'audit.view',
  ],
  Administrator: [
    'opportunity.propose', 'opportunity.manage', 'ideahub.create', 'ideahub.manage', 'idea.submit', 'idea.edit',
    'idea.enrich', 'contributor.invite', 'idea.shortlist', 'agentReview.trigger', 'demand.manage', 'value.record',
    'portfolio.viewEnterprise', 'knowledge.manage', 'agents.manage', 'admin.manage', 'audit.view',
  ],
}

export function can(role: RoleId, capability: Capability): boolean {
  return ALL_ROLES.includes(capability) || ROLE_CAPABILITIES[role].includes(capability)
}
