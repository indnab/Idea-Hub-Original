import type { IconName } from '../../../components/icons/Icon'
import type { RoleId } from '../../../app/roles'

/**
 * Registry of every AI agent in Original Idea Hub (spec §6, Agent Administration). Each entry is
 * the default configuration; administrators change it in /admin and the changes are stored as
 * attributed overrides (agentStore). The registry is the single list the governance layer,
 * the dashboard and the enforcing modules share.
 */

export type AgentKey =
  | 'idea-assistant'
  | 'campaign-designer'
  | 'facilitator'
  | 'devils-advocate'
  | 'review-strategy'
  | 'review-finance'
  | 'review-technology'
  | 'review-operations'
  | 'review-risk'
  | 'review-customer'
  | 'review-synthesis'
  | 'vote-summary'
  | 'evaluation-brief'
  | 'decision-advisor'
  | 'demand-drafter'
  | 'portfolio-advisor'
  | 'copilot'
  | 'knowledge-retriever'

export type ToolId =
  | 'search_ideas'
  | 'search_knowledge'
  | 'read_idea'
  | 'read_evaluations'
  | 'read_portfolio'
  | 'read_hubs'
  | 'estimate_impact'
  | 'similarity_check'
  | 'draft_content'
  | 'suggest_scores'
  | 'post_comment'
  | 'create_action_item'
  | 'send_reminder'
  | 'recommend_decision'
  /* Consequential actions: listed so the policy is visible, never assignable to an agent. */
  | 'set_idea_status'
  | 'record_decision'
  | 'submit_evaluation'
  | 'create_demand'
  | 'record_benefits'

export interface ToolDef {
  id: ToolId
  name: string
  description: string
  kind: 'read' | 'analyse' | 'draft' | 'write' | 'consequential'
}

export const TOOLS: ToolDef[] = [
  { id: 'search_ideas', name: 'Search ideas', description: 'Semantic search over ideas the user may see.', kind: 'read' },
  { id: 'search_knowledge', name: 'Search Knowledge Hub', description: 'Semantic search over knowledge items.', kind: 'read' },
  { id: 'read_idea', name: 'Read idea', description: 'Read one idea record and its versions.', kind: 'read' },
  { id: 'read_evaluations', name: 'Read evaluations', description: 'Read submitted human evaluations and Review Board runs.', kind: 'read' },
  { id: 'read_portfolio', name: 'Read portfolio', description: 'Read demands, decisions and benefit records.', kind: 'read' },
  { id: 'read_hubs', name: 'Read IdeaHubs', description: 'Read IdeaHub objectives, goals and schedules.', kind: 'read' },
  { id: 'estimate_impact', name: 'Estimate impact', description: 'Benchmark-based value, cost and payback estimate.', kind: 'analyse' },
  { id: 'similarity_check', name: 'Similarity check', description: 'Find duplicate and overlapping ideas.', kind: 'analyse' },
  { id: 'draft_content', name: 'Draft content', description: 'Draft text a person reviews before it is saved.', kind: 'draft' },
  { id: 'suggest_scores', name: 'Suggest scores', description: 'Advisory criterion scores shown next to human scoring.', kind: 'draft' },
  { id: 'post_comment', name: 'Post comment', description: 'Add an AI-labelled comment to an idea discussion.', kind: 'write' },
  { id: 'create_action_item', name: 'Create action item', description: 'Add an action item to an idea.', kind: 'write' },
  { id: 'send_reminder', name: 'Send reminder', description: 'Remind evaluators or ideators about overdue work.', kind: 'write' },
  { id: 'recommend_decision', name: 'Recommend decision', description: 'Advisory Accept / Reject / Park / Merge / Request information.', kind: 'draft' },
  { id: 'set_idea_status', name: 'Change idea status', description: 'Shortlist, accept, reject, park or merge an idea.', kind: 'consequential' },
  { id: 'record_decision', name: 'Record business decision', description: 'Record or change an authorised business decision.', kind: 'consequential' },
  { id: 'submit_evaluation', name: 'Submit evaluation', description: 'Submit scores on behalf of an evaluator.', kind: 'consequential' },
  { id: 'create_demand', name: 'Create demand record', description: 'Raise a demand and commit budget.', kind: 'consequential' },
  { id: 'record_benefits', name: 'Record realised benefits', description: 'Validate realised value.', kind: 'consequential' },
]

export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t])) as Record<ToolId, ToolDef>

export type DataScope = 'Ideas' | 'Evaluations' | 'Decisions' | 'Portfolio' | 'Knowledge' | 'IdeaHubs' | 'People'
export const DATA_SCOPES: DataScope[] = ['Ideas', 'Evaluations', 'Decisions', 'Portfolio', 'Knowledge', 'IdeaHubs', 'People']

export type ApprovalMode = 'Advisory only' | 'Approval before write' | 'Always approve'
export const APPROVAL_MODES: ApprovalMode[] = ['Advisory only', 'Approval before write', 'Always approve']

export type AgentGroup = 'Ideation' | 'Review Board' | 'Evaluation & decision' | 'Portfolio' | 'Copilot & knowledge'

export interface AgentConfig {
  enabled: boolean
  tools: ToolId[]
  scopes: DataScope[]
  /** Roles that may run or see the agent's output. */
  roles: RoleId[]
  approval: ApprovalMode
  /** Outputs below this confidence are flagged for human review (0–1). */
  minConfidence: number
}

export interface AgentEntry {
  key: AgentKey
  name: string
  group: AgentGroup
  icon: IconName
  purpose: string
  version: string
  owner: string
  /** Where the configuration takes effect in this prototype. */
  enforcedIn: string
  /** Typical runs a day, for the mock history. */
  dailyRuns: number
  defaults: AgentConfig
}

const ALL: RoleId[] = ['Moderator', 'Ideator', 'Contributor', 'Voter', 'Evaluator', 'DecisionMaker', 'Administrator']
const REVIEW_ROLES: RoleId[] = ['Moderator', 'Evaluator', 'DecisionMaker', 'Administrator']
const review = (key: AgentKey, name: string, purpose: string, version: string, extra: ToolId[] = []): AgentEntry => ({
  key,
  name,
  group: 'Review Board',
  icon: 'bot',
  purpose,
  version,
  owner: 'Innovation Office',
  enforcedIn: 'Multi-Agent Review Board: a disabled agent is skipped and reported as missing',
  dailyRuns: 3,
  defaults: { enabled: true, tools: ['read_idea', 'read_hubs', 'search_knowledge', ...extra], scopes: ['Ideas', 'IdeaHubs', 'Knowledge'], roles: REVIEW_ROLES, approval: 'Advisory only', minConfidence: 0.55 },
})

export const AGENT_REGISTRY: AgentEntry[] = [
  { key: 'idea-assistant', name: 'Idea Assistant', group: 'Ideation', icon: 'sparkles', purpose: 'Guides ideators through the conversational Idea Builder: asks questions, drafts the ten idea fields, suggests root causes and solutions.', version: 'idea-assistant-2.1', owner: 'Innovation Office', enforcedIn: 'Mock executions only', dailyRuns: 14, defaults: { enabled: true, tools: ['search_ideas', 'search_knowledge', 'estimate_impact', 'similarity_check', 'draft_content'], scopes: ['Ideas', 'Knowledge', 'IdeaHubs'], roles: ['Moderator', 'Ideator', 'Contributor', 'Voter', 'Evaluator', 'DecisionMaker', 'Administrator'], approval: 'Approval before write', minConfidence: 0.5 } },
  { key: 'campaign-designer', name: 'AI Campaign Designer', group: 'Ideation', icon: 'wand', purpose: 'Drafts IdeaHub objectives, goals, criteria and evaluators from an opportunity; the moderator reviews every section.', version: 'campaign-designer-1.3', owner: 'Innovation Office', enforcedIn: 'Mock executions only', dailyRuns: 2, defaults: { enabled: true, tools: ['read_hubs', 'search_ideas', 'search_knowledge', 'draft_content'], scopes: ['IdeaHubs', 'Ideas', 'Knowledge', 'People'], roles: ['Moderator', 'Administrator'], approval: 'Approval before write', minConfidence: 0.5 } },
  { key: 'facilitator', name: 'Brainstorming Facilitator', group: 'Ideation', icon: 'message', purpose: 'Suggests prompts and next steps in idea discussions to keep collaboration moving.', version: 'facilitator-1.2', owner: 'Innovation Office', enforcedIn: 'Approval checkpoints', dailyRuns: 6, defaults: { enabled: true, tools: ['read_idea', 'search_knowledge', 'draft_content', 'post_comment'], scopes: ['Ideas', 'Knowledge'], roles: ['Moderator', 'Ideator', 'Contributor', 'Administrator'], approval: 'Approval before write', minConfidence: 0.5 } },
  { key: 'devils-advocate', name: "Devil's Advocate", group: 'Ideation', icon: 'alertTriangle', purpose: 'Challenges an idea from finance, operations, risk and customer angles and proposes mitigations as action items.', version: 'devils-advocate-1.4', owner: 'Innovation Office', enforcedIn: 'Approval checkpoints', dailyRuns: 5, defaults: { enabled: true, tools: ['read_idea', 'estimate_impact', 'search_knowledge', 'draft_content', 'create_action_item'], scopes: ['Ideas', 'Knowledge'], roles: ['Moderator', 'Ideator', 'Contributor', 'Administrator'], approval: 'Approval before write', minConfidence: 0.5 } },
  review('review-strategy', 'Strategy Agent', 'Checks alignment with the IdeaHub’s goals and strategy, and how far the idea could scale.', 'strategy-1.2'),
  review('review-finance', 'Finance Agent', 'Tests the business case: baseline, savings, one-off cost, payback and the quality of the numbers.', 'finance-2.0', ['estimate_impact']),
  review('review-technology', 'Technology Agent', 'Judges technical feasibility: integration, data readiness, solution maturity and support.', 'technology-1.4'),
  review('review-operations', 'Operations Agent', 'Checks whether operations can absorb the change: pilot plan, ownership, training and routines.', 'operations-1.1'),
  review('review-risk', 'Risk Agent', 'Finds what could go wrong: untested assumptions, dependencies, compliance and delivery risk.', 'risk-1.3'),
  review('review-customer', 'Customer Impact Agent', 'Assesses the effect on customers and service levels, positive or negative.', 'customer-1.0'),
  { ...review('review-synthesis', 'Synthesis Agent', 'Combines the six agent assessments into an overall score, conflicts, missing information and an advisory recommendation.', 'synthesis-1.1', ['read_evaluations', 'suggest_scores']), icon: 'layers', enforcedIn: 'Multi-Agent Review Board' },
  { key: 'vote-summary', name: 'Vote Summary', group: 'Evaluation & decision', icon: 'vote', purpose: 'Writes the one-line AI summary and value indicators voters see on each idea.', version: 'vote-summary-1.0', owner: 'Innovation Office', enforcedIn: 'Mock executions only', dailyRuns: 20, defaults: { enabled: true, tools: ['read_idea', 'estimate_impact'], scopes: ['Ideas'], roles: ALL, approval: 'Advisory only', minConfidence: 0.45 } },
  { key: 'evaluation-brief', name: 'AI Evaluation Brief', group: 'Evaluation & decision', icon: 'clipboardCheck', purpose: 'Prepares the brief and advisory criterion scores shown to evaluators; evaluators score every criterion themselves.', version: 'evaluation-brief-1.2', owner: 'Innovation Office', enforcedIn: 'Mock executions only', dailyRuns: 4, defaults: { enabled: true, tools: ['read_idea', 'read_evaluations', 'suggest_scores'], scopes: ['Ideas', 'Evaluations', 'Knowledge'], roles: ['Moderator', 'Evaluator', 'Administrator'], approval: 'Advisory only', minConfidence: 0.55 } },
  { key: 'decision-advisor', name: 'Decision Advisor', group: 'Evaluation & decision', icon: 'briefcase', purpose: 'Recommends Accept, Reject, Park, Merge or Request information with a rationale. Advisory: the Decision Maker decides.', version: 'decision-advisor-1.1', owner: 'Business Decision Office', enforcedIn: 'Ideas for Demand: hidden when disabled or not allowed for the role', dailyRuns: 4, defaults: { enabled: true, tools: ['read_idea', 'read_evaluations', 'read_portfolio', 'similarity_check', 'recommend_decision'], scopes: ['Ideas', 'Evaluations', 'Decisions'], roles: ['DecisionMaker', 'Administrator'], approval: 'Always approve', minConfidence: 0.6 } },
  { key: 'demand-drafter', name: 'Demand Drafter', group: 'Evaluation & decision', icon: 'fileText', purpose: 'Drafts the demand record for an accepted idea; the Decision Maker reviews and creates it.', version: 'demand-drafter-1.0', owner: 'Business Decision Office', enforcedIn: 'Mock executions only', dailyRuns: 1, defaults: { enabled: true, tools: ['read_idea', 'read_portfolio', 'draft_content'], scopes: ['Ideas', 'Decisions', 'Portfolio', 'People'], roles: ['DecisionMaker', 'Administrator'], approval: 'Approval before write', minConfidence: 0.55 } },
  { key: 'portfolio-advisor', name: 'AI Portfolio Advisor', group: 'Portfolio', icon: 'pieChart', purpose: 'Finds quick wins, strategic investments, high-risk initiatives, overlaps, resource constraints and scaling opportunities.', version: 'portfolio-advisor-1.0', owner: 'Innovation Office', enforcedIn: 'Innovation Portfolio: hidden when disabled or not allowed for the role', dailyRuns: 3, defaults: { enabled: true, tools: ['read_portfolio', 'read_idea', 'similarity_check', 'recommend_decision', 'send_reminder'], scopes: ['Ideas', 'Decisions', 'Portfolio'], roles: ['Moderator', 'DecisionMaker', 'Administrator'], approval: 'Always approve', minConfidence: 0.55 } },
  { key: 'copilot', name: 'Original Idea Hub Copilot', group: 'Copilot & knowledge', icon: 'sparkles', purpose: 'Answers questions about ideas, decisions, the portfolio and the Knowledge Hub, with citations.', version: 'copilot-1.0', owner: 'Innovation Office', enforcedIn: 'Copilot panel and page: refuses when disabled or not allowed for the role', dailyRuns: 24, defaults: { enabled: true, tools: ['search_ideas', 'search_knowledge', 'read_idea', 'read_evaluations', 'read_portfolio', 'read_hubs', 'similarity_check'], scopes: ['Ideas', 'Evaluations', 'Decisions', 'Portfolio', 'Knowledge', 'IdeaHubs'], roles: ALL, approval: 'Advisory only', minConfidence: 0.5 } },
  { key: 'knowledge-retriever', name: 'Knowledge Retriever', group: 'Copilot & knowledge', icon: 'book', purpose: 'Semantic search and related-content recommendations for the Knowledge Hub and the Copilot.', version: 'retriever-1.0', owner: 'IT · Data', enforcedIn: 'Mock executions only', dailyRuns: 30, defaults: { enabled: true, tools: ['search_ideas', 'search_knowledge'], scopes: ['Ideas', 'Knowledge'], roles: ALL, approval: 'Advisory only', minConfidence: 0.3 } },
]

export const AGENT_BY_KEY = Object.fromEntries(AGENT_REGISTRY.map((a) => [a.key, a])) as Record<AgentKey, AgentEntry>

/** Review Board agent ids (services/ai/review) → registry keys. */
export const REVIEW_AGENT_KEY = { strategy: 'review-strategy', finance: 'review-finance', technology: 'review-technology', operations: 'review-operations', risk: 'review-risk', customer: 'review-customer' } as const
