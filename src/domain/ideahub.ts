import { APP_TODAY, ageInDays } from './dates'
import type { Criterion, HubSchedule, HubStatus, IdeaHub } from './types'

/** Days before submission end at which a Live IdeaHub shows "Closing soon" (BR-HUB-07). */
export const CLOSING_SOON_DAYS = 7

/** Default evaluation criteria (spec §9.6). */
export const DEFAULT_CRITERIA: Criterion[] = [
  { id: 'c-strategic', name: 'Strategic Fit', weight: 20 },
  { id: 'c-impact', name: 'Business Impact', weight: 25 },
  { id: 'c-financial', name: 'Financial Viability', weight: 20 },
  { id: 'c-technical', name: 'Technical Feasibility', weight: 15 },
  { id: 'c-operational', name: 'Operational Feasibility', weight: 10 },
  { id: 'c-risk', name: 'Risk & Dependencies', weight: 10 },
]

export const EMPTY_SCHEDULE: HubSchedule = { submissionStart: '', submissionEnd: '', votingEnd: '', evaluationEnd: '', decisionDate: '' }

export function emptyHub(moderator: string): IdeaHub {
  return {
    id: '',
    title: '',
    objective: '',
    description: '',
    theme: '',
    fn: '',
    focusAreas: [],
    goals: [],
    metrics: [],
    schedule: { ...EMPTY_SCHEDULE },
    visibility: 'Public',
    groups: [],
    welcome: '',
    evaluators: [],
    criteria: DEFAULT_CRITERIA.map((c) => ({ ...c })),
    lifecycle: 'Draft',
    participants: 0,
    ideaCount: 0,
    moderator,
    createdAt: APP_TODAY,
    updatedAt: APP_TODAY,
    ai: {},
  }
}

/** Status shown to users, derived from the lifecycle and the schedule. */
export function hubStatus(hub: IdeaHub, today = APP_TODAY): HubStatus {
  if (hub.lifecycle === 'Draft') return 'Draft'
  if (hub.closedAt) return 'Closed'
  const { submissionStart, submissionEnd } = hub.schedule
  if (submissionStart && submissionStart > today) return 'Scheduled'
  if (submissionEnd && submissionEnd < today) return 'Closed'
  return 'Live'
}

/** Days until submissions close (negative when already closed). */
export function daysToClose(hub: IdeaHub): number | null {
  return hub.schedule.submissionEnd ? -ageInDays(hub.schedule.submissionEnd) : null
}

export function isClosingSoon(hub: IdeaHub): boolean {
  const d = daysToClose(hub)
  return hubStatus(hub) === 'Live' && d !== null && d <= CLOSING_SOON_DAYS
}

export type HubPhase = 'Not started' | 'Submissions open' | 'Voting' | 'Evaluation' | 'Decision' | 'Completed'

/** Current phase of a launched IdeaHub. */
export function hubPhase(hub: IdeaHub, today = APP_TODAY): HubPhase {
  const s = hub.schedule
  if (!s.submissionStart || s.submissionStart > today) return 'Not started'
  if (s.submissionEnd >= today) return 'Submissions open'
  if (s.votingEnd >= today) return 'Voting'
  if (s.evaluationEnd >= today) return 'Evaluation'
  if (s.decisionDate >= today) return 'Decision'
  return 'Completed'
}

/** Next sequential id: IH-0001, IH-0002 … (BR-IDE-04 pattern). */
export function nextHubId(hubs: IdeaHub[]): string {
  const max = hubs.reduce((m, h) => Math.max(m, Number(h.id.replace(/\D/g, '')) || 0), 0)
  return `IH-${String(max + 1).padStart(4, '0')}`
}

export function criteriaTotal(criteria: Criterion[]): number {
  return criteria.reduce((sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0), 0)
}

let uid = 0
/** Short client-side id for list rows (metrics, criteria). */
export function rowId(prefix: string): string {
  uid += 1
  return `${prefix}-${Date.now().toString(36)}-${uid}`
}
