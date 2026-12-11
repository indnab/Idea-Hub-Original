import { APP_TODAY } from './dates'
import type { FunctionId, SuccessMetric, ThemeId } from './types'

/* ---------- Types ---------- */

export const INNOVATION_CATEGORIES = [
  'Cost reduction',
  'Process improvement',
  'Digital transformation',
  'Customer experience',
  'Sustainability',
  'New product or service',
  'Business model',
] as const
export type InnovationCategory = (typeof INNOVATION_CATEGORIES)[number]

export type IdeaStatus =
  | 'Draft'
  | 'Submitted'
  | 'NotShortlisted'
  | 'Shortlisted'
  | 'InEvaluation'
  | 'ForDecision'
  | 'MoreInfoRequested'
  | 'Accepted'
  | 'Rejected'
  | 'Parked'
  /** Folded into a similar idea by the Decision Maker (see `mergedInto`). */
  | 'Merged'
  | 'InImplementation'
  | 'Implemented'
  | 'Withdrawn'

/** The ten structured fields the Idea Builder produces, plus where the idea is submitted. */
export interface IdeaContent {
  title: string
  problem: string
  challenges: string[]
  rootCause: string
  solution: string
  benefits: string[]
  fn: FunctionId | ''
  category: InnovationCategory | ''
  metrics: SuccessMetric[]
  considerations: string[]
  theme: ThemeId | ''
  hubId: string
}

export type IdeaField = keyof Omit<IdeaContent, 'theme' | 'hubId'>

export const FIELD_LABEL: Record<IdeaField, string> = {
  title: 'Idea title',
  problem: 'Problem statement',
  challenges: 'Current-state challenges',
  rootCause: 'Root cause',
  solution: 'Proposed solution',
  benefits: 'Expected benefits',
  fn: 'Business function',
  category: 'Innovation category',
  metrics: 'Success metrics',
  considerations: 'Implementation considerations',
}

export const IDEA_FIELDS = Object.keys(FIELD_LABEL) as IdeaField[]

export interface ImpactEstimate {
  /** ₹ crore per year */
  lowCr: number
  highCr: number
  costLowCr: number
  costHighCr: number
  paybackMonths: [number, number]
  confidence: 'Low' | 'Medium' | 'High'
  baselineCr: number
  baselineSource: 'you' | 'benchmark'
  savingPct: [number, number]
  method: string
  kpis: string[]
}

export interface Contributor {
  name: string
  title?: string
  permission: 'Comment' | 'Edit'
}

/* ---------- Conversation ---------- */

export interface SimilarIdea {
  id: string
  title: string
  status: IdeaStatus
  hubId: string
  similarity: number
  note: string
}

export interface Alternative {
  id: string
  title: string
  summary: string
  pros: string[]
  cons: string[]
  effort: 'Low' | 'Medium' | 'High'
  savingPct: [number, number]
}

export interface Assumption {
  id: string
  assumption: string
  challenge: string
  evidence: string
  test: string
}

export interface Improvement {
  id: string
  field: IdeaField
  reason: string
  before: string
  after: string
}

export type ChatBlock =
  | { kind: 'text'; text: string }
  | { kind: 'updates'; fields: IdeaField[] }
  | { kind: 'similar'; items: SimilarIdea[]; knowledge: { id: string; title: string; kind: string }[] }
  | { kind: 'hub'; hubId: string; reason: string }
  | { kind: 'improve'; items: Improvement[] }
  | { kind: 'alternatives'; items: Alternative[] }
  | { kind: 'assumptions'; items: Assumption[] }
  | { kind: 'impact'; estimate: ImpactEstimate }
  | { kind: 'summary'; text: string }

export interface ChatMessage {
  id: string
  from: 'ai' | 'user'
  blocks: ChatBlock[]
  /** Suggested replies / follow-up questions. */
  chips?: string[]
  /** Item ids (or block keys) the user applied from this message. */
  applied?: string[]
}

export type AssistantStage = 'problem' | 'context' | 'challenges' | 'rootCause' | 'solution' | 'benefits' | 'metrics' | 'considerations' | 'hub' | 'done'

/** What the assistant has learned so far; persisted so a draft can resume its conversation. */
export interface AssistantState {
  stage: AssistantStage
  domainId: string
  /** Where the problem sits, in the user's words, e.g. "our manufacturing supply chain". */
  scope: string
  /** Annual spend the user mentioned (₹ crore). */
  spendCr?: number
  /** Sub-area, e.g. "outbound deliveries". */
  segment?: string
  /** Root cause the assistant proposed and is waiting to confirm. */
  proposedRootCause?: string
  /** Solution pattern the assistant proposed or the user chose. */
  solutionId?: string
  proposedSolutionId?: string
  proposedHubId?: string
  turn: number
}

export type FieldOrigin = 'ai' | 'edited'

export interface IdeaRecord extends IdeaContent {
  /** '' until the first save (then IDEA-nnnn, BR-IDE-04). */
  id: string
  status: IdeaStatus
  author: string
  createdAt: string
  updatedAt: string
  submittedAt?: string
  statusSince?: string
  version: number
  contributors: Contributor[]
  conversation: ChatMessage[]
  assistant: AssistantState
  /** Fields drafted by the AI ('ai') or drafted then changed by a person ('edited'). */
  origin: Partial<Record<IdeaField, FieldOrigin>>
  impact?: ImpactEstimate
  executiveSummary?: string
  /** Similar ideas the author linked as related. */
  linkedIdeas: string[]
  /** Duplicate check done: the author confirmed the idea is different, or linked matches. */
  duplicateReviewed: boolean
  /** Author confirmed they reviewed the AI-drafted content (BR-AI-01). */
  aiContentReviewed: boolean
  netScore?: number
  votes: number
  /** ₹ crore: confirmed expected value (accepted ideas) or estimate. */
  potentialCr?: number
  /** ₹ crore: validated realised value to date. */
  realizedCr?: number
  /** 1–5: evaluator average, or AI estimate before evaluation. */
  feasibility?: number
  /** 1–5 */
  impactScore?: number
  /** Completed / assigned evaluations. */
  evaluationsDone?: number
  evaluators?: string[]
  /** Set by the generator: concept family, used to find consolidation candidates. */
  concept?: string
  comments?: IdeaComment[]
  actionItems?: ActionItem[]
  attachments?: Attachment[]
  versions?: IdeaVersion[]
  activity?: ActivityEntry[]
  /** Set when this idea was merged into another (status Merged). */
  mergedInto?: string
  /** Ideas merged into this one. */
  mergedFrom?: string[]
}

export function emptyIdea(author: string, hubId = ''): IdeaRecord {
  return {
    id: '',
    title: '',
    problem: '',
    challenges: [],
    rootCause: '',
    solution: '',
    benefits: [],
    fn: '',
    category: '',
    metrics: [],
    considerations: [],
    theme: '',
    hubId,
    status: 'Draft',
    author,
    createdAt: APP_TODAY,
    updatedAt: APP_TODAY,
    version: 0,
    contributors: [],
    conversation: [],
    assistant: { stage: 'problem', domainId: '', scope: '', turn: 0 },
    origin: {},
    linkedIdeas: [],
    duplicateReviewed: false,
    aiContentReviewed: false,
    votes: 0,
  }
}

/* ---------- Status display ---------- */

export const IDEA_STATUS_LABEL: Record<IdeaStatus, string> = {
  Draft: 'Draft',
  Submitted: 'Submitted',
  NotShortlisted: 'Not shortlisted',
  Shortlisted: 'Shortlisted',
  InEvaluation: 'In evaluation',
  ForDecision: 'For decision',
  MoreInfoRequested: 'More info requested',
  Accepted: 'Accepted',
  Rejected: 'Rejected',
  Parked: 'Parked',
  Merged: 'Merged',
  InImplementation: 'In implementation',
  Implemented: 'Implemented',
  Withdrawn: 'Withdrawn',
}

/** Lifecycle steps shown on the idea page (spec §4.3). */
export const IDEA_JOURNEY: { label: string; statuses: IdeaStatus[] }[] = [
  { label: 'Draft', statuses: ['Draft'] },
  { label: 'Submitted', statuses: ['Submitted', 'NotShortlisted', 'Withdrawn'] },
  { label: 'Shortlisted', statuses: ['Shortlisted'] },
  { label: 'Evaluation', statuses: ['InEvaluation', 'ForDecision', 'MoreInfoRequested'] },
  { label: 'Decision', statuses: ['Accepted', 'Rejected', 'Parked', 'Merged'] },
  { label: 'Implementation', statuses: ['InImplementation', 'Implemented'] },
]

export function journeyIndex(status: IdeaStatus): number {
  return IDEA_JOURNEY.findIndex((s) => s.statuses.includes(status))
}

/* ---------- Ids ---------- */

export function nextIdeaId(existing: { id: string }[]): string {
  const max = existing.reduce((m, i) => Math.max(m, Number(i.id.replace(/\D/g, '')) || 0), 0)
  return `IDEA-${String(max + 1).padStart(4, '0')}`
}

/* ---------- Readiness (spec BR-IDE-03) ---------- */

export interface IdeaCheck {
  id: string
  label: string
  ok: boolean
  /** Required to submit (others only lower the readiness score). */
  required: boolean
  step: number
  detail?: string
}

export const DUPLICATE_THRESHOLD = 0.8

export function ideaChecks(idea: IdeaRecord, opts: { hubOpen: boolean; topSimilarity: number }): IdeaCheck[] {
  const hasNumber = (s: string) => /\d/.test(s)
  const aiDrafted = Object.values(idea.origin).some(Boolean)
  return [
    { id: 'title', label: 'Clear title (5–120 characters)', ok: idea.title.trim().length >= 5 && idea.title.trim().length <= 120, required: true, step: 2 },
    { id: 'problem', label: 'Problem statement (at least 30 characters)', ok: idea.problem.trim().length >= 30, required: true, step: 2 },
    { id: 'challenges', label: 'At least one current-state challenge', ok: idea.challenges.some((c) => c.trim()), required: false, step: 2 },
    { id: 'rootCause', label: 'Root cause identified', ok: idea.rootCause.trim().length >= 10, required: false, step: 2 },
    { id: 'solution', label: 'Proposed solution (at least 50 characters)', ok: idea.solution.trim().length >= 50, required: true, step: 2 },
    { id: 'benefits', label: 'At least one expected benefit', ok: idea.benefits.some((b) => b.trim()), required: true, step: 2 },
    { id: 'classification', label: 'Business function and innovation category', ok: Boolean(idea.fn && idea.category), required: true, step: 2 },
    { id: 'metrics', label: 'Success metric with a numeric target', ok: idea.metrics.some((m) => m.name.trim() && hasNumber(m.target)), required: false, step: 2 },
    { id: 'value', label: 'Business impact estimated', ok: Boolean(idea.impact), required: false, step: 3, detail: 'Run “Estimate Business Impact” in Enrich and Analyze' },
    {
      id: 'duplicates',
      label: 'Similar ideas reviewed',
      ok: idea.duplicateReviewed || opts.topSimilarity < DUPLICATE_THRESHOLD,
      required: opts.topSimilarity >= DUPLICATE_THRESHOLD,
      step: 5,
      detail: opts.topSimilarity >= DUPLICATE_THRESHOLD ? `A very similar idea exists (${Math.round(opts.topSimilarity * 100)}% match). Confirm yours is different or link it.` : undefined,
    },
    { id: 'hub', label: 'IdeaHub open for submissions', ok: Boolean(idea.hubId) && opts.hubOpen, required: true, step: 5 },
    { id: 'aiReviewed', label: 'AI-drafted content reviewed by you', ok: !aiDrafted || idea.aiContentReviewed, required: aiDrafted, step: 5 },
  ]
}

export function readinessScore(checks: IdeaCheck[]): number {
  const counted = checks.filter((c) => c.id !== 'aiReviewed' && c.id !== 'hub')
  return Math.round((counted.filter((c) => c.ok).length / counted.length) * 100)
}

/** Fields the conversation has filled (for the live progress view). */
export function filledFields(idea: IdeaContent): IdeaField[] {
  return IDEA_FIELDS.filter((f) => {
    const v = idea[f]
    return Array.isArray(v) ? v.length > 0 : Boolean(v && String(v).trim())
  })
}

/* ---------- Collaboration (spec §5.2: Comment, Attachment, IdeaVersion, AuditEvent) ---------- */

export interface IdeaComment {
  id: string
  author: string
  text: string
  at: string
  /** Reply to a top-level comment (threads are one level deep). */
  parentId?: string
  resolved?: boolean
  /** Posted by an AI facilitator on request; always labelled. */
  ai?: 'facilitator' | 'devils-advocate'
}

export interface ActionItem {
  id: string
  title: string
  owner: string
  due: string
  done: boolean
  createdBy: string
  at: string
  /** Where it came from, e.g. "Devil's Advocate · Finance". */
  source?: string
}

export type AttachmentKind = 'pdf' | 'presentation' | 'image'

/** What the browser actually read from the file (real processing, no AI). */
export interface DocumentFacts {
  pages?: number
  slides?: number
  width?: number
  height?: number
  title?: string
  author?: string
  /** Slide titles or first lines, when the format allows reading them in the browser. */
  outline?: string[]
  /** Words of text read from the file. */
  words?: number
  /** What could not be processed in the browser, and why. */
  limits?: string
}

export interface Attachment {
  id: string
  name: string
  kind: AttachmentKind
  mime: string
  size: number
  uploadedBy: string
  at: string
  /** Key of the file in IndexedDB (the file itself never goes into localStorage). */
  blobKey: string
  facts?: DocumentFacts
  /** Simulated AI summary. Clearly labelled as a prototype response in the UI. */
  aiSummary?: string
}

export interface IdeaVersion {
  no: number
  at: string
  author: string
  summary: string
  aiAssisted: boolean
  snapshot: IdeaContent
}

export interface ActivityEntry {
  id: string
  at: string
  actor: string
  kind: 'created' | 'saved' | 'submitted' | 'status' | 'edited' | 'ai' | 'comment' | 'reply' | 'resolved' | 'action' | 'action-done' | 'contributor' | 'attachment' | 'restored'
  text: string
}

/** Content fields that are versioned. */
export const CONTENT_FIELDS: (keyof IdeaContent)[] = ['title', 'problem', 'challenges', 'rootCause', 'solution', 'benefits', 'fn', 'category', 'metrics', 'considerations', 'theme', 'hubId']

export function contentOf(i: IdeaContent): IdeaContent {
  return {
    title: i.title,
    problem: i.problem,
    challenges: [...i.challenges],
    rootCause: i.rootCause,
    solution: i.solution,
    benefits: [...i.benefits],
    fn: i.fn,
    category: i.category,
    metrics: i.metrics.map((m) => ({ ...m })),
    considerations: [...i.considerations],
    theme: i.theme,
    hubId: i.hubId,
  }
}

const norm = (v: unknown) => JSON.stringify(Array.isArray(v) ? v.map((x) => (typeof x === 'object' && x ? { name: (x as { name?: string }).name, target: (x as { target?: string }).target } : x)) : v)

/** Content fields that differ between two versions. */
export function changedFields(a: IdeaContent, b: IdeaContent): (keyof IdeaContent)[] {
  return CONTENT_FIELDS.filter((f) => norm(a[f]) !== norm(b[f]))
}

export const CONTENT_LABEL: Record<keyof IdeaContent, string> = { ...FIELD_LABEL, theme: 'Theme', hubId: 'IdeaHub' }

/**
 * Who may edit the idea's content. Author or contributors with edit rights, while the idea is a
 * draft, submitted (before shortlisting) or when more information is requested. Every edit after
 * submission is versioned, so voters and evaluators can see what changed.
 */
export function canEditIdea(i: IdeaRecord, userName: string): boolean {
  const editor = i.author === userName || i.contributors.some((c) => c.name === userName && c.permission === 'Edit')
  return editor && ['Draft', 'Submitted', 'MoreInfoRequested'].includes(i.status)
}

/** Comments stay open until a final decision (spec FR-COL-06). */
export function canDiscuss(i: IdeaRecord): boolean {
  return !['Rejected', 'NotShortlisted', 'Withdrawn', 'Implemented', 'Merged'].includes(i.status)
}

/** Seed ideas have no stored history; their first version is the submitted content. */
export function versionsOf(i: IdeaRecord): IdeaVersion[] {
  if (i.versions?.length) return i.versions
  return [{ no: 1, at: i.submittedAt ?? i.createdAt, author: i.author, summary: i.status === 'Draft' ? 'First draft' : 'Submitted', aiAssisted: false, snapshot: contentOf(i) }]
}
