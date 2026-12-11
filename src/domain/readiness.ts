import { APP_TODAY, ageInDays, formatDate } from './dates'
import { communityEntryCount } from './community'
import { criteriaTotal, hubStatus } from './ideahub'
import type { AiSection, HubSchedule, IdeaHub } from './types'
import { PERSON_BY_ID, THEME_NAME } from '../mock/catalog'

/**
 * Campaign Readiness Assessment (spec BR-HUB-03, FR-HUB-08). Pure function so it can be tested
 * and reused by the wizard, the review step and the launch guard.
 */

export type ReadinessCategory = 'Objective' | 'Information' | 'Metrics' | 'Schedule' | 'Community' | 'Evaluators' | 'Evaluation' | 'Criteria' | 'AI approval'
export type Severity = 'blocking' | 'advisory'

export interface ReadinessIssue {
  id: string
  category: ReadinessCategory
  severity: Severity
  /** Wizard step that fixes it (1–5). */
  step: number
  message: string
}

export interface Readiness {
  /** 0–100: share of checks passed (advisories count half). */
  score: number
  blocking: ReadinessIssue[]
  advisory: ReadinessIssue[]
  passed: number
  total: number
  canLaunch: boolean
}

export const AI_SECTION_LABEL: Record<AiSection, string> = {
  objective: 'Objective',
  description: 'Description',
  themes: 'Theme and focus areas',
  goals: 'Goals',
  metrics: 'Success metrics',
  schedule: 'Schedule',
  participants: 'Recommended participants',
  evaluators: 'Suggested evaluators',
  criteria: 'Evaluation criteria',
}

export const AI_SECTION_STEP: Record<AiSection, number> = {
  objective: 1,
  description: 1,
  themes: 1,
  goals: 1,
  metrics: 1,
  schedule: 2,
  participants: 3,
  evaluators: 4,
  criteria: 4,
}

const VAGUE = /\b(improve|better|increase|reduce|more|less|enhance|boost|optimi[sz]e)\b/i

/** A metric is weak when its target has no number, or the name is too short to be measurable. */
export function isWeakMetric(m: { name: string; target: string }): string | null {
  if (m.name.trim().length < 4) return 'needs a clear name'
  if (!m.target.trim()) return 'has no target'
  if (!/\d/.test(m.target)) return VAGUE.test(m.target) ? 'target is a direction, not a number' : 'target has no number'
  return null
}

const SCHEDULE_ORDER: { key: keyof HubSchedule; label: string }[] = [
  { key: 'submissionStart', label: 'Submissions open' },
  { key: 'submissionEnd', label: 'Submissions close' },
  { key: 'votingEnd', label: 'Voting ends' },
  { key: 'evaluationEnd', label: 'Evaluation ends' },
  { key: 'decisionDate', label: 'Decision target' },
]

export interface ScheduleProblem {
  field: keyof HubSchedule
  message: string
}

/** Schedule conflicts: missing dates, wrong order, start in the past, too-short windows (BR-HUB-04). */
export function scheduleProblems(s: HubSchedule, opts: { isNew: boolean; today?: string } = { isNew: true }): ScheduleProblem[] {
  const today = opts.today ?? APP_TODAY
  const out: ScheduleProblem[] = []
  for (const { key, label } of SCHEDULE_ORDER) if (!s[key]) out.push({ field: key, message: `${label} date is not set` })
  if (out.length) return out
  for (let i = 1; i < SCHEDULE_ORDER.length; i++) {
    const prev = SCHEDULE_ORDER[i - 1]
    const cur = SCHEDULE_ORDER[i]
    const bad = i === 1 ? s[cur.key] <= s[prev.key] : s[cur.key] < s[prev.key]
    if (bad) out.push({ field: cur.key, message: `${cur.label} (${formatDate(s[cur.key])}) is before ${prev.label.toLowerCase()} (${formatDate(s[prev.key])})` })
  }
  if (opts.isNew && s.submissionStart < today) out.push({ field: 'submissionStart', message: `Submissions open in the past (${formatDate(s.submissionStart)})` })
  return out
}

export function submissionWindowDays(s: HubSchedule): number | null {
  if (!s.submissionStart || !s.submissionEnd) return null
  return ageInDays(s.submissionStart) - ageInDays(s.submissionEnd)
}

/** Launched IdeaHubs (excluding `selfId`) whose evaluation window overlaps this schedule's. */
export function overlappingEvaluations(personId: string, s: HubSchedule, hubs: IdeaHub[], selfId: string): IdeaHub[] {
  if (!s.submissionEnd || !s.evaluationEnd) return []
  return hubs.filter(
    (h) =>
      h.id !== selfId &&
      h.lifecycle === 'Launched' &&
      !h.closedAt &&
      h.evaluators.includes(personId) &&
      h.schedule.submissionEnd <= s.evaluationEnd &&
      h.schedule.evaluationEnd >= s.submissionEnd,
  )
}

/** Live or scheduled IdeaHubs with the same theme and an overlapping submission window. */
export function overlappingCampaigns(hub: IdeaHub, hubs: IdeaHub[]): IdeaHub[] {
  const s = hub.schedule
  if (!hub.theme || !s.submissionStart || !s.submissionEnd) return []
  return hubs.filter((h) => {
    if (h.id === hub.id || h.theme !== hub.theme) return false
    const st = hubStatus(h)
    if (st !== 'Live' && st !== 'Scheduled') return false
    return h.schedule.submissionStart <= s.submissionEnd && h.schedule.submissionEnd >= s.submissionStart
  })
}

export function pendingAiSections(hub: IdeaHub): AiSection[] {
  // Overall criteria are no longer edited in the wizard; scoring parameters live in the evaluation stages.
  return (Object.keys(hub.ai) as AiSection[]).filter((k) => k !== 'criteria' && hub.ai[k] === 'pending')
}

export function assessReadiness(hub: IdeaHub, hubs: IdeaHub[]): Readiness {
  const blocking: ReadinessIssue[] = []
  const advisory: ReadinessIssue[] = []
  let total = 0
  let passed = 0
  const check = (ok: boolean, issue: Omit<ReadinessIssue, 'id'> & { id: string }) => {
    total += issue.severity === 'blocking' ? 1 : 0.5
    if (ok) passed += issue.severity === 'blocking' ? 1 : 0.5
    else (issue.severity === 'blocking' ? blocking : advisory).push(issue)
  }
  const isNew = hub.lifecycle === 'Draft'

  // Information
  const title = hub.title.trim()
  check(title.length >= 5 && title.length <= 120, { id: 'title', category: 'Information', severity: 'blocking', step: 1, message: title ? 'Title must be 5–120 characters' : 'Add a campaign title' })
  const dupTitle = hubs.some((h) => h.id !== hub.id && h.title.trim().toLowerCase() === title.toLowerCase() && ['Live', 'Scheduled'].includes(hubStatus(h)))
  check(!dupTitle, { id: 'title-dup', category: 'Information', severity: 'blocking', step: 1, message: 'Another live or scheduled IdeaHub already uses this title' })

  // Objective: present, long enough, and specific
  const obj = hub.objective.trim()
  check(obj.length >= 20, {
    id: 'objective',
    category: 'Objective',
    severity: 'blocking',
    step: 1,
    message: obj ? `Objective is incomplete (${obj.length} of at least 20 characters). Say what outcome you want and for whom.` : 'Add an objective: the outcome the campaign should deliver',
  })
  if (obj.length >= 20) {
    check(/\b(reduce|cut|lower|increase|improve|grow|raise|shorten|find|generate|make|remove|move)\b/i.test(obj) && obj.split(/\s+/).length >= 8, {
      id: 'objective-specific',
      category: 'Objective',
      severity: 'advisory',
      step: 1,
      message: 'Objective is vague. Name the outcome (for example "reduce logistics cost") so ideas stay focused.',
    })
  }
  check(hub.description.trim().length >= 50, { id: 'description', category: 'Information', severity: 'blocking', step: 1, message: 'Description must be at least 50 characters' })
  check(Boolean(hub.theme), { id: 'theme', category: 'Information', severity: 'blocking', step: 1, message: 'Choose a theme' })
  check(Boolean(hub.fn), { id: 'fn', category: 'Information', severity: 'blocking', step: 1, message: 'Choose a business function' })
  const goals = hub.goals.filter((g) => g.trim())
  check(goals.length >= 1 && goals.length <= 5, { id: 'goals', category: 'Information', severity: 'blocking', step: 1, message: goals.length ? 'Use at most 5 goals' : 'Add at least one goal' })

  // Metrics
  check(hub.metrics.length > 0, { id: 'metrics', category: 'Metrics', severity: 'advisory', step: 1, message: 'No success metrics. Add at least one so results can be measured.' })
  hub.metrics.forEach((m, i) => {
    const weak = isWeakMetric(m)
    check(!weak, { id: `metric-${m.id}`, category: 'Metrics', severity: 'advisory', step: 1, message: `Weak metric ${i + 1}${m.name ? ` “${m.name}”` : ''}: ${weak}` })
  })

  // Schedule
  const sp = scheduleProblems(hub.schedule, { isNew })
  check(sp.length === 0, { id: 'schedule', category: 'Schedule', severity: 'blocking', step: 2, message: sp.map((p) => p.message).join('. ') || 'Schedule' })
  if (sp.length === 0) {
    const days = submissionWindowDays(hub.schedule) ?? 0
    check(days >= 14, { id: 'schedule-short', category: 'Schedule', severity: 'advisory', step: 2, message: `Submission window is only ${days} days. Campaigns with at least 14 days get more ideas.` })
    const overlaps = overlappingCampaigns(hub, hubs)
    check(overlaps.length === 0, {
      id: 'schedule-overlap',
      category: 'Schedule',
      severity: 'advisory',
      step: 2,
      message: `Overlaps with ${overlaps.map((h) => `“${h.title}”`).join(', ')}, another ${hub.theme ? THEME_NAME[hub.theme] : ''} campaign open at the same time`,
    })
    hub.evaluators.forEach((id) => {
      const busy = overlappingEvaluations(id, hub.schedule, hubs, hub.id)
      const p = PERSON_BY_ID[id]
      if (p)
        check(busy.length < 2, {
          id: `eval-load-${id}`,
          category: 'Schedule',
          severity: 'advisory',
          step: 4,
          message: `${p.name} is already evaluating ${busy.length} other campaigns in the same window`,
        })
    })
  }

  // Community
  check(hub.visibility === 'Public' || hub.groups.length > 0 || communityEntryCount(hub) > 0, { id: 'community', category: 'Community', severity: 'blocking', step: 3, message: 'An invite-only IdeaHub needs at least one invited person, list or group' })

  // Evaluators and criteria
  check(hub.evaluators.length >= 1, { id: 'evaluators', category: 'Evaluators', severity: 'blocking', step: 4, message: 'No evaluators assigned. Add at least one.' })
  if (hub.evaluators.length >= 1)
    check(hub.evaluators.length >= 3, { id: 'evaluators-few', category: 'Evaluators', severity: 'advisory', step: 4, message: `Only ${hub.evaluators.length} evaluator${hub.evaluators.length === 1 ? '' : 's'}. Three or more give more balanced scores.` })
  // Evaluation stages (optional)
  const stages = hub.stages ?? []
  if (stages.length > 0) {
    const sw = stages.reduce((n, st) => n + (Number.isFinite(st.weight) ? st.weight : 0), 0)
    check(sw === 100, { id: 'stages-total', category: 'Evaluation', severity: 'blocking', step: 4, message: `Stage weightages total ${sw}%. They must total 100%.` })
    check(stages.every((st) => st.name.trim()), { id: 'stages-name', category: 'Evaluation', severity: 'blocking', step: 4, message: 'Every stage needs a name' })
    check(stages.every((st) => !st.start || !st.end || st.start <= st.end), { id: 'stages-dates', category: 'Evaluation', severity: 'blocking', step: 4, message: 'A stage cannot end before it starts' })
    for (const st of stages) {
      const pw = st.parameters.reduce((n, x) => n + (Number.isFinite(x.weight) ? x.weight : 0), 0)
      check(st.parameters.length > 0 && pw === 100, { id: `stage-params-${st.id}`, category: 'Evaluation', severity: 'blocking', step: 4, message: `${st.name || 'A stage'}: parameter weightages total ${pw}%. They must total 100%.` })
      check(st.evaluatorIds.length > 0, { id: `stage-eval-${st.id}`, category: 'Evaluation', severity: 'blocking', step: 4, message: `${st.name || 'A stage'} has no evaluators assigned` })
    }
  }
  // Without stages, the standard scoring criteria apply and must stay valid.
  if (stages.length === 0) {
    const totalW = criteriaTotal(hub.criteria)
    check(hub.criteria.length > 0 && totalW === 100, { id: 'criteria-total', category: 'Criteria', severity: 'blocking', step: 4, message: `Criteria weights total ${totalW}%. They must total 100%.` })
    check(
      hub.criteria.every((c) => Number.isInteger(c.weight) && c.weight >= 5 && c.weight <= 50 && c.name.trim()),
      { id: 'criteria-each', category: 'Criteria', severity: 'blocking', step: 4, message: 'Each criterion needs a name and a whole-number weight from 5% to 50%' },
    )

  }
  // AI approval
  const pending = pendingAiSections(hub)
  check(pending.length === 0, {
    id: 'ai-pending',
    category: 'AI approval',
    severity: 'blocking',
    step: 5,
    message: `${pending.length} AI-generated section${pending.length === 1 ? '' : 's'} awaiting your approval: ${pending.map((s) => AI_SECTION_LABEL[s]).join(', ')}`,
  })

  const score = total ? Math.round((passed / total) * 100) : 0
  return { score, blocking, advisory, passed, total, canLaunch: blocking.length === 0 }
}
