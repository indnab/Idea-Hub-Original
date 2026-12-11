import type { IconName } from '../components/icons/Icon'
import type { Capability } from './permissions'
import type { RoleId } from './roles'

/**
 * Single source of truth for navigation. The sidebar, the router, global search and the
 * route guard all read this list, so a module is added or re-permissioned in one place.
 */

export type NavId =
  | 'overview'
  | 'discover'
  | 'ideahubs'
  | 'ideas'
  | 'studio'
  | 'voting'
  | 'evaluations'
  | 'demand'
  | 'portfolio'
  | 'knowledge'
  | 'copilot'
  | 'admin'

export type NavGroup = 'Workspace' | 'Evaluate & decide' | 'Insights' | 'Platform'

export interface ModuleAction {
  label: string
  icon?: IconName
  capability: Capability
  variant?: 'primary' | 'secondary' | 'ai' | 'ai-soft'
  /** Route the action opens. Every action must lead somewhere real. */
  to: string
}

export interface NavItem {
  id: NavId
  path: string
  label: string
  icon: IconName
  group: NavGroup
  /** Roles that see the item and may open the page. */
  roles: RoleId[]
  /** Page description under the title. */
  description: string
  /** What the module will do (from the product spec); shown while the page is a placeholder. */
  planned: string[]
  /** Page-level actions, filtered by the current role's capabilities. */
  actions: ModuleAction[]
  /** Marks AI-first modules with the AI accent in the sidebar. */
  ai?: boolean
}

const EVERYONE: RoleId[] = ['Moderator', 'Ideator', 'Contributor', 'Voter', 'Evaluator', 'DecisionMaker', 'Administrator']

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    path: '/',
    label: 'Overview',
    icon: 'dashboard',
    group: 'Workspace',
    roles: EVERYONE,
    description: 'Your view of innovation performance, pipeline and tasks.',
    planned: ['KPI tiles: active IdeaHubs, ideas submitted, under evaluation, accepted, potential and realised value', 'Innovation pipeline', 'Ideas by theme and value vs feasibility charts', 'AI insights', 'My tasks'],
    actions: [],
  },
  {
    id: 'discover',
    path: '/discover',
    label: 'Discover Opportunities',
    icon: 'compass',
    group: 'Workspace',
    roles: EVERYONE,
    description: 'Browse and join live IdeaHubs, and explore open business opportunities.',
    planned: ['Search and filter IdeaHubs by theme, function and status', 'Join public IdeaHubs', 'Opportunity backlog', 'Convert an opportunity into an IdeaHub', 'Recommended for you'],
    actions: [
      { label: 'Create IdeaHub', icon: 'plus', capability: 'ideahub.create', variant: 'primary', to: '/ideahubs/new' },
    ],
  },
  {
    id: 'ideahubs',
    path: '/ideahubs',
    label: 'My IdeaHubs',
    icon: 'layers',
    group: 'Workspace',
    roles: ['Moderator', 'Administrator'],
    description: 'Create and run innovation campaigns.',
    planned: ['IdeaHubs you moderate, with phase and next deadline', 'AI Campaign Designer: Information, Schedule, Community, Evaluation, Review', 'AI suggestions for objectives, goals and success metrics', 'Participation and progress dashboard'],
    actions: [
      { label: 'Draft with AI', capability: 'ideahub.create', variant: 'ai-soft', to: '/ideahubs/new?ai=1' },
      { label: 'New IdeaHub', icon: 'plus', capability: 'ideahub.create', variant: 'primary', to: '/ideahubs/new' },
    ],
  },
  {
    id: 'ideas',
    path: '/ideas',
    label: 'My Ideas',
    icon: 'lightbulb',
    group: 'Workspace',
    roles: EVERYONE,
    description: 'Ideas you authored or contribute to.',
    planned: ['Your ideas with status, readiness and next action', 'Conversational AI Idea Builder', 'Duplicate check before submission', 'Respond to requests for more information'],
    actions: [{ label: 'Create idea with AI', capability: 'idea.submit', variant: 'ai', to: '/ideas/new' }],
  },
  {
    id: 'studio',
    path: '/studio',
    label: 'Collaboration Studio',
    icon: 'users',
    group: 'Workspace',
    roles: ['Moderator', 'Ideator', 'Contributor', 'Administrator'],
    description: 'Enrich ideas with AI and co-develop them with contributors.',
    planned: ['AI enrichment: improve, research similar ideas, alternatives, challenge assumptions, impact estimate, executive summary', 'Comments and @mentions', 'Attachments', 'Version history with compare and restore'],
    actions: [
      { label: 'Create idea with AI', capability: 'idea.submit', variant: 'ai', to: '/ideas/new' },
    ],
  },
  {
    id: 'voting',
    path: '/voting',
    label: 'Voting',
    icon: 'vote',
    group: 'Evaluate & decide',
    roles: ['Moderator', 'Ideator', 'Contributor', 'Voter', 'Administrator'],
    description: 'Review, rate and shortlist ideas with AI summaries.',
    planned: ['My Voting and All Ideas', 'AI summary and impact indicators on every idea', 'Vote budget per IdeaHub', 'Shortlist view for Moderators with AI duplicate flags'],
    actions: [
      { label: 'Open shortlist', icon: 'checkCircle', capability: 'idea.shortlist', variant: 'primary', to: '/voting?tab=results' },
    ],
  },
  {
    id: 'evaluations',
    path: '/evaluations',
    label: 'Evaluations',
    icon: 'clipboardCheck',
    group: 'Evaluate & decide',
    roles: ['Moderator', 'Evaluator', 'Administrator'],
    description: 'Score shortlisted ideas with weighted criteria and AI specialist agents.',
    planned: ['Assigned, In progress and Completed queues', 'Weighted criteria scoring (1–5)', 'AI Evaluation Brief', 'Multi-Agent Review Board: Strategy, Finance, Technology, Operations, Risk, Customer'],
    actions: [

    ],
  },
  {
    id: 'demand',
    path: '/demand',
    label: 'Ideas for Demand',
    icon: 'briefcase',
    group: 'Evaluate & decide',
    roles: ['DecisionMaker', 'Administrator'],
    description: 'Accept, reject, park or request more information, and create demand records.',
    planned: ['For Decision, Accepted, Rejected and Parked', 'Net score and AI recommendation per idea', 'Decision pack', 'Demand records with milestones and value'],
    actions: [{ label: 'Review decisions', icon: 'briefcase', capability: 'decision.make', variant: 'primary', to: '/demand?tab=decision' }],
  },
  {
    id: 'portfolio',
    path: '/portfolio',
    label: 'Innovation Portfolio',
    icon: 'pieChart',
    group: 'Insights',
    roles: ['Moderator', 'Ideator', 'Contributor', 'Evaluator', 'DecisionMaker', 'Administrator'],
    description: 'Track the portfolio, value realisation and AI recommendations.',
    planned: ['Total ideas, approved, potential and realised value', 'Value vs feasibility bubble chart', 'Portfolio by status', 'AI Portfolio Advisor', 'Planned vs realised value tracker'],
    actions: [
      { label: 'Record value', icon: 'rupee', capability: 'value.record', variant: 'secondary', to: '/portfolio?tab=benefits' },
      { label: 'View recommendations', capability: 'portfolio.viewEnterprise', variant: 'ai-soft', to: '/portfolio?tab=advisor' },
    ],
  },
  {
    id: 'knowledge',
    path: '/knowledge',
    label: 'Knowledge Hub',
    icon: 'book',
    group: 'Insights',
    roles: EVERYONE,
    description: 'Historical ideas, initiatives, lessons learned, research and best practices.',
    planned: ['Search across ideas, initiatives and lessons learned', 'Categories: Historical Ideas, Completed Initiatives, Lessons Learned, Business Cases, Best Practices, Technology Trends', 'Recommended for you'],
    actions: [],
  },
  {
    id: 'copilot',
    path: '/copilot',
    label: 'AI Copilot',
    icon: 'sparkles',
    group: 'Insights',
    roles: EVERYONE,
    description: 'Ask about ideas, campaigns, evaluations and the portfolio.',
    planned: ['Answers with citations, limited to data you may see', 'Context-aware on every page', 'Actions only after you confirm'],
    actions: [],
    ai: true,
  },
  {
    id: 'admin',
    path: '/admin',
    label: 'Administration',
    icon: 'settings',
    group: 'Platform',
    // Administrators manage; Moderators and Decision Makers (audit.view) see governance read-only and act on their approvals.
    roles: ['Moderator', 'DecisionMaker', 'Administrator'],
    description: 'AI agent administration and governance: configuration, approvals, execution logs and audit.',
    planned: ['Users and roles', 'Themes and functions', 'Evaluation criteria templates', 'Agent Administration: instructions, knowledge sources, guardrails, versions', 'Audit log'],
    actions: [
      { label: 'Manage AI agents', icon: 'bot', capability: 'agents.manage', variant: 'secondary', to: '/admin?tab=agents' },
    ],
  },
]

export const NAV_GROUPS: NavGroup[] = ['Workspace', 'Evaluate & decide', 'Insights', 'Platform']

export const NAV_BY_ID = Object.fromEntries(NAV_ITEMS.map((n) => [n.id, n])) as Record<NavId, NavItem>

export function navForRole(role: RoleId): NavItem[] {
  return NAV_ITEMS.filter((n) => n.roles.includes(role))
}

export function canOpen(role: RoleId, id: NavId): boolean {
  return NAV_BY_ID[id].roles.includes(role)
}

/** The role's main "create" action in the top bar. */
export const PRIMARY_ACTION: Record<RoleId, { label: string; icon: IconName; to: string } | null> = {
  Moderator: { label: 'New IdeaHub', icon: 'plus', to: '/ideahubs/new' },
  Ideator: { label: 'Submit idea', icon: 'plus', to: '/ideas/new' },
  Contributor: { label: 'Open studio', icon: 'users', to: '/studio' },
  Voter: { label: 'Vote now', icon: 'vote', to: '/voting' },
  Evaluator: { label: 'My evaluations', icon: 'clipboardCheck', to: '/evaluations' },
  DecisionMaker: { label: 'Review decisions', icon: 'briefcase', to: '/demand' },
  Administrator: { label: 'Admin console', icon: 'settings', to: '/admin' },
}
