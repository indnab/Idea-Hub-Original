/** Domain types (product spec §5). */

export type ThemeId = 'supply-chain' | 'sustainability' | 'customer-experience' | 'operational-excellence' | 'digital-ai' | 'product-innovation' | 'employee-experience'

export type FunctionId = 'manufacturing' | 'procurement' | 'logistics' | 'sales-marketing' | 'finance' | 'it' | 'rnd' | 'hr' | 'customer-service'

export interface Theme {
  id: ThemeId
  name: string
}

export interface BusinessFunction {
  id: FunctionId
  name: string
}

/** Someone who can evaluate or moderate. */
export interface Person {
  id: string
  name: string
  title: string
  fn: FunctionId
  /** Themes the person is an expert in. */
  expertise: ThemeId[]
  /** One line describing the expertise, shown as the AI's reason. */
  speciality: string
}

/** Community group that can be invited to an IdeaHub. */
export interface CommunityGroup {
  id: string
  name: string
  members: number
  fn?: FunctionId
}

/** What a participant may do in an IdeaHub. */
export type ParticipantRole = 'Voter' | 'Ideator' | 'Both'

/** How people are added to an IdeaHub's community. */
export interface CommunityPlan {
  individuals: { personId: string; role: ParticipantRole }[]
  /** Distribution list ids */
  lists: { listId: string; role: ParticipantRole }[]
  /** One row per person; rows with the same `group` form a group. */
  groupRows: { id: string; group: string; personId: string; role: ParticipantRole }[]
}

export interface DistributionList {
  id: string
  name: string
  members: number
}

/* ---------- IdeaHub (campaign) ---------- */

/** Stored lifecycle. The displayed status (Scheduled, Live, Closed) is derived from the schedule. */
export type HubLifecycle = 'Draft' | 'Launched'
export type HubStatus = 'Draft' | 'Scheduled' | 'Live' | 'Closed'
export type HubVisibility = 'Public' | 'InviteOnly'

export interface HubSchedule {
  /** ISO dates, '' when not set. */
  submissionStart: string
  submissionEnd: string
  votingEnd: string
  evaluationEnd: string
  decisionDate: string
}

export interface SuccessMetric {
  id: string
  name: string
  target: string
}

export interface Criterion {
  id: string
  name: string
  /** Whole percent; all weights total 100 (BR-EVL-01). */
  weight: number
}

/** A scored question in an evaluation stage. */
export interface StageParameter {
  id: string
  name: string
  /** Scoring scale, e.g. '1-5'. */
  scale: string
  /** Whole percent; a stage's parameters total 100. */
  weight: number
}

/** One stage of evaluation, with its own dates, evaluators and scoring parameters. */
export interface EvalStage {
  id: string
  name: string
  /** Whole percent of the overall result; all stage weights total 100. */
  weight: number
  /** ISO dates, '' when not set. */
  start: string
  end: string
  /** Person ids of the evaluators assigned to this stage. */
  evaluatorIds: string[]
  parameters: StageParameter[]
}

/** Sections the AI Campaign Designer can generate; each needs moderator approval before launch. */
export type AiSection = 'objective' | 'description' | 'themes' | 'goals' | 'metrics' | 'schedule' | 'participants' | 'evaluators' | 'criteria'
export type AiReview = 'pending' | 'approved'

export interface IdeaHub {
  id: string
  title: string
  objective: string
  description: string
  theme: ThemeId | ''
  fn: FunctionId | ''
  focusAreas: string[]
  goals: string[]
  metrics: SuccessMetric[]
  schedule: HubSchedule
  visibility: HubVisibility
  /** CommunityGroup ids */
  groups: string[]
  /** People, distribution lists and custom groups with their roles. Absent on older drafts. */
  community?: CommunityPlan
  welcome: string
  /** Cover image as a resized data URL. Absent when none was uploaded. */
  coverImage?: string
  /** Marks an intrapreneurship IdeaHub. How it differs from other IdeaHubs is decided later. */
  isIntrapreneurship?: boolean
  /** Person ids */
  evaluators: string[]
  criteria: Criterion[]
  /** Optional multi-stage evaluation plan. Absent on older drafts. */
  stages?: EvalStage[]
  lifecycle: HubLifecycle
  /** Set when a moderator closes the IdeaHub early. */
  closedAt?: string
  closedReason?: string
  participants: number
  ideaCount: number
  moderator: string
  createdAt: string
  updatedAt: string
  launchedAt?: string
  /** Review state of AI-generated sections. A section absent here was written by a person. */
  ai: Partial<Record<AiSection, AiReview>>
  /** Why the AI recommended a group or evaluator (id → reason). */
  aiReasons?: Record<string, string>
}

/* ---------- Opportunity (spec §4.1) ---------- */

export type OpportunitySource = 'Employee' | 'AI insight' | 'Knowledge Hub' | 'Leadership'

export interface Opportunity {
  id: string
  title: string
  theme: ThemeId
  fn: FunctionId
  source: OpportunitySource
  status: 'Open' | 'Converted'
  createdAt: string
  /** ₹ crore a year */
  valueLowCr: number
  valueHighCr: number
}
