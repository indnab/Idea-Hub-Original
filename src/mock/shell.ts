import type { NavId } from '../app/navigation'
import type { RoleId } from '../app/roles'
import { SEED_IDEAS, SHARED_IDEA } from './ideas'

const countIn = (hubId: string, status: string) => SEED_IDEAS.filter((i) => i.hubId === hubId && i.status === status).length

/** Sample records for global search and notifications. IdeaHubs come from the campaign store. */

export type SearchKind = 'IdeaHub' | 'Idea' | 'Knowledge' | 'Opportunity'

export interface SearchRecord {
  id: string
  kind: SearchKind
  title: string
  subtitle: string
  /** Page the result opens; results are hidden when the role cannot open it. */
  nav: NavId
  keywords: string
}

export const SEARCH_RECORDS: SearchRecord[] = [
  { id: 'OPP-0007', kind: 'Opportunity', title: 'Reduce inbound freight cost', subtitle: 'Open · Supply Chain', nav: 'discover', keywords: 'freight cost transport' },
]

export interface NotificationRecord {
  id: string
  title: string
  body: string
  time: string
  nav: NavId
  roles: RoleId[]
  ai?: boolean
}

export const NOTIFICATIONS: NotificationRecord[] = [
  { id: 'n1', title: 'Voting opens today', body: 'Transforming Supply Chain Through AI is open for voting. You have 10 votes.', time: '10 min ago', nav: 'voting', roles: ['Ideator', 'Contributor', 'Voter'] },
  { id: 'n2', title: 'You were invited as a contributor', body: `Priya Sharma invited you to “${SHARED_IDEA?.title ?? 'an idea'}” with edit access.`, time: '2 days ago', nav: 'studio', roles: ['Contributor', 'Ideator'] },
  { id: 'n3', title: 'AI review complete', body: 'All 6 agents finished reviewing “AI-enabled Logistics Control Tower” in Logistics Reimagined. Overall 4.3 / 5, proceed to evaluation.', time: '2 h ago', nav: 'evaluations', roles: ['Moderator', 'Evaluator'], ai: true },
  { id: 'n4', title: 'Evaluations due in AI Quick Wins', body: `${countIn('IH-0008', 'InEvaluation')} ideas are in evaluation; the window closes on 18 Dec 2026.`, time: '3 h ago', nav: 'evaluations', roles: ['Evaluator'] },
  { id: 'n5', title: `${countIn('IH-0005', 'ForDecision')} ideas ready for decision`, body: 'Logistics Reimagined · top net scores 4.5, 4.2 and 3.8.', time: '5 h ago', nav: 'demand', roles: ['DecisionMaker'] },
  { id: 'n6', title: 'Smart Factory 2027 closes in 3 days', body: '27 ideas submitted · AI flagged possible duplicates to review before shortlisting.', time: 'Yesterday', nav: 'voting', roles: ['Moderator'], ai: true },
  { id: 'n7', title: 'Your idea is ready for decision', body: '“Intelligent Procurement & Sourcing” scored 4.2 and is with the Decision Maker.', time: 'Yesterday', nav: 'ideas', roles: ['Ideator'] },
  { id: 'n8', title: 'Finance agent v3 is a draft', body: 'Review and publish the updated scoring guidance.', time: '2 days ago', nav: 'admin', roles: ['Administrator'] },
  { id: 'n9', title: 'New IdeaHub you may like', body: 'Sustainability Innovation Challenge matches your function.', time: '2 days ago', nav: 'discover', roles: ['Moderator', 'Ideator', 'Contributor', 'Voter', 'Evaluator', 'DecisionMaker', 'Administrator'] },
  { id: 'n10', title: 'Realised value awaiting validation', body: `${SEED_IDEAS.filter((i) => i.status === 'InImplementation').length} demands in delivery are due a monthly benefits update.`, time: '3 days ago', nav: 'portfolio', roles: ['DecisionMaker', 'Administrator'] },
]
