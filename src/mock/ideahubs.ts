import { daysAgo } from '../domain/dates'
import { DEFAULT_CRITERIA } from '../domain/ideahub'
import type { FunctionId, HubVisibility, IdeaHub, ThemeId } from '../domain/types'
import { TEMPLATES } from '../services/ai/campaignTemplates'
import { FINANCE_EVALUATOR, RISK_EVALUATOR } from './catalog'

/**
 * Seed IdeaHubs. Dates are relative to APP_TODAY (8 Dec 2026), so statuses stay meaningful:
 * 12 Live (3 closing soon), 2 Scheduled and 8 Closed. Content written by moderators, so no
 * section is marked as AI-generated.
 */

interface Seed {
  id: string
  title: string
  theme: ThemeId
  fn: FunctionId
  /** Days ago submissions opened / closed (negative = future). */
  open: number
  close: number
  participants: number
  ideas: number
  moderator: string
  evaluators: string[]
  objective?: string
  description?: string
  visibility?: HubVisibility
  groups?: string[]
}

const SEEDS: Seed[] = [
  { id: 'IH-0001', title: 'Cost Reduction Challenge 2025', theme: 'operational-excellence', fn: 'manufacturing', open: 400, close: 330, participants: 412, ideas: 64, moderator: 'Priya Sharma', evaluators: ['p-farhan', 'p-rohan', 'p-suresh'] },
  { id: 'IH-0002', title: 'Customer Delight Programme', theme: 'customer-experience', fn: 'customer-service', open: 360, close: 300, participants: 288, ideas: 41, moderator: 'Rahul Verma', evaluators: ['p-aisha', 'p-sneha', 'p-lakshmi'] },
  { id: 'IH-0003', title: 'Green Plants Initiative', theme: 'sustainability', fn: 'manufacturing', open: 330, close: 270, participants: 240, ideas: 37, moderator: 'Priya Sharma', evaluators: ['p-meera', 'p-manish', 'p-rohan'] },
  { id: 'IH-0004', title: 'Digital Shopfloor', theme: 'digital-ai', fn: 'manufacturing', open: 300, close: 240, participants: 205, ideas: 33, moderator: 'Rahul Verma', evaluators: ['p-karthik', 'p-divya', 'p-farhan'] },
  { id: 'IH-0005', title: 'Logistics Reimagined', theme: 'supply-chain', fn: 'logistics', open: 100, close: 40, participants: 260, ideas: 39, moderator: 'Ishaan Malhotra', evaluators: ['p-ananya', 'p-sanjay', 'p-nikhil'] },
  { id: 'IH-0006', title: 'Product Ideas Sprint Q2', theme: 'product-innovation', fn: 'rnd', open: 110, close: 60, participants: 150, ideas: 26, moderator: 'Rahul Verma', evaluators: ['p-arjun', 'p-sneha', 'p-suresh'] },
  { id: 'IH-0007', title: 'Hybrid Work Experience', theme: 'employee-experience', fn: 'hr', open: 270, close: 210, participants: 310, ideas: 44, moderator: 'Priya Sharma', evaluators: ['p-neha', 'p-pooja', 'p-divya'] },
  { id: 'IH-0008', title: 'AI Quick Wins', theme: 'digital-ai', fn: 'it', open: 75, close: 25, participants: 230, ideas: 30, moderator: 'Ishaan Malhotra', evaluators: ['p-karthik', 'p-lakshmi', 'p-divya'] },
  { id: 'IH-0009', title: 'Quality First', theme: 'operational-excellence', fn: 'manufacturing', open: 110, close: -12, participants: 168, ideas: 24, moderator: 'Ishaan Malhotra', evaluators: ['p-suresh', 'p-farhan', 'p-rohan'] },
  { id: 'IH-0010', title: 'Smart Factory 2027', theme: 'operational-excellence', fn: 'manufacturing', open: 95, close: -3, participants: 196, ideas: 27, moderator: 'Priya Sharma', evaluators: ['p-rohan', 'p-karthik', 'p-divya'] },
  {
    id: 'IH-0011',
    title: 'Operational Excellence Hub',
    theme: 'operational-excellence',
    fn: 'manufacturing',
    open: 85,
    close: -5,
    participants: 142,
    ideas: 21,
    moderator: 'Rahul Verma',
    evaluators: ['p-farhan', 'p-suresh', 'p-manish'],
    objective: 'Find ideas that raise productivity and quality on the shop floor and remove waste from everyday processes across our five plants.',
  },
  {
    id: 'IH-0012',
    title: 'Transforming Supply Chain Through AI',
    theme: 'supply-chain',
    fn: 'logistics',
    open: 75,
    close: -30,
    participants: 324,
    ideas: 48,
    moderator: 'Ishaan Malhotra',
    evaluators: ['p-ananya', 'p-sanjay', 'p-vikram', 'p-karthik'],
    objective: 'Identify innovative ideas to reduce supply chain cost, improve visibility and strengthen resilience using AI and data.',
    description:
      'Freight rates are up 14% this year and two supplier disruptions cost us ₹3.2 Cr in expedites. We are inviting everyone who plans, buys, stores or moves goods to propose AI-enabled ideas: better forecasts, smarter routes, real-time visibility and early warning of supplier risk.',
  },
  {
    id: 'IH-0013',
    title: 'Sustainability Innovation Challenge',
    theme: 'sustainability',
    fn: 'manufacturing',
    open: 60,
    close: -45,
    participants: 210,
    ideas: 36,
    moderator: 'Priya Sharma',
    evaluators: ['p-meera', 'p-manish', 'p-ritu'],
    objective: 'Find ideas that cut Scope 1 and 2 emissions, energy use and waste across our operations while keeping costs flat or lower.',
  },
  {
    id: 'IH-0014',
    title: 'Enhance Customer Experience',
    theme: 'customer-experience',
    fn: 'customer-service',
    open: 50,
    close: -40,
    participants: 185,
    ideas: 28,
    moderator: 'Rahul Verma',
    evaluators: ['p-aisha', 'p-lakshmi', 'p-sneha'],
    objective: 'Find ideas that make it easier for customers to buy from us, get support and stay with us, measured by NPS and repeat business.',
  },
  { id: 'IH-0015', title: 'GenAI for the Enterprise', theme: 'digital-ai', fn: 'it', open: 40, close: -60, participants: 276, ideas: 31, moderator: 'Ishaan Malhotra', evaluators: ['p-karthik', 'p-lakshmi', 'p-divya'] },
  { id: 'IH-0016', title: 'Net-Zero Logistics', theme: 'sustainability', fn: 'logistics', open: 30, close: -75, participants: 118, ideas: 14, moderator: 'Priya Sharma', evaluators: ['p-nikhil', 'p-meera', 'p-ananya'] },
  { id: 'IH-0017', title: 'Next-Gen Product Ideas', theme: 'product-innovation', fn: 'rnd', open: 35, close: -55, participants: 134, ideas: 17, moderator: 'Rahul Verma', evaluators: ['p-arjun', 'p-sneha', 'p-suresh'] },
  { id: 'IH-0018', title: 'Future of Work', theme: 'employee-experience', fn: 'hr', open: 25, close: -65, participants: 221, ideas: 19, moderator: 'Priya Sharma', evaluators: ['p-neha', 'p-pooja'] },
  { id: 'IH-0019', title: 'Procurement Savings Sprint', theme: 'supply-chain', fn: 'procurement', open: 20, close: -40, participants: 96, ideas: 12, moderator: 'Rahul Verma', evaluators: ['p-vikram', 'p-ritu', 'p-sanjay'], visibility: 'InviteOnly', groups: ['g-procurement', 'g-finance'] },
  { id: 'IH-0020', title: 'Digital Customer Service', theme: 'customer-experience', fn: 'customer-service', open: 15, close: -70, participants: 88, ideas: 9, moderator: 'Priya Sharma', evaluators: ['p-aisha', 'p-karthik', 'p-lakshmi'] },
  { id: 'IH-0021', title: 'Circular Packaging Challenge', theme: 'sustainability', fn: 'procurement', open: -7, close: -60, participants: 0, ideas: 0, moderator: 'Priya Sharma', evaluators: ['p-ritu', 'p-meera', 'p-vikram'] },
  { id: 'IH-0022', title: 'Data Monetisation', theme: 'digital-ai', fn: 'sales-marketing', open: -21, close: -90, participants: 0, ideas: 0, moderator: 'Rahul Verma', evaluators: ['p-lakshmi', 'p-sneha', 'p-karthik'] },
]

function build(s: Seed, i: number): IdeaHub {
  const t = TEMPLATES[s.theme]
  const submissionEnd = daysAgo(s.close)
  return {
    id: s.id,
    title: s.title,
    objective: s.objective ?? t.objective[i % t.objective.length],
    description: s.description ?? t.description,
    theme: s.theme,
    fn: s.fn,
    focusAreas: t.focusAreas.slice(i % 3, (i % 3) + 4),
    goals: t.goals.slice(0, 3),
    metrics: t.metrics.slice(0, 4).map((m, j) => ({ id: `${s.id}-m${j}`, ...m })),
    schedule: {
      submissionStart: daysAgo(s.open),
      submissionEnd,
      votingEnd: daysAgo(s.close - 14),
      evaluationEnd: daysAgo(s.close - 35),
      decisionDate: daysAgo(s.close - 49),
    },
    visibility: s.visibility ?? 'Public',
    groups: s.groups ?? t.groups.slice(0, 3),
    welcome: '',
    // Finance and risk specialists sit on some panels only, so their load varies like real people's.
    evaluators: [...s.evaluators, ...(i % 3 === 0 ? [FINANCE_EVALUATOR] : []), ...(i % 4 === 1 ? [RISK_EVALUATOR] : [])],
    criteria: (t.criteria.length ? t.criteria : DEFAULT_CRITERIA).map((c, j) => ({ id: `${s.id}-c${j}`, name: c.name, weight: c.weight })),
    lifecycle: 'Launched',
    participants: s.participants,
    ideaCount: s.ideas,
    moderator: s.moderator,
    createdAt: daysAgo(s.open + 14),
    updatedAt: daysAgo(Math.max(s.open, 0)),
    launchedAt: daysAgo(Math.max(s.open + 7, 0)),
    ai: {},
  }
}

export const SEED_HUBS: IdeaHub[] = SEEDS.map(build)
