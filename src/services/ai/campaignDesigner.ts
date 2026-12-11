import { APP_TODAY, daysAgo } from '../../domain/dates'
import { rowId } from '../../domain/ideahub'
import { overlappingEvaluations } from '../../domain/readiness'
import type { AiSection, Criterion, FunctionId, HubSchedule, IdeaHub, SuccessMetric, ThemeId } from '../../domain/types'
import { FINANCE_EVALUATOR, FUNCTION_NAME, GROUP_BY_ID, GROUPS, PEOPLE, RISK_EVALUATOR, THEME_NAME } from '../../mock/catalog'
import { TEMPLATES } from './campaignTemplates'

/**
 * Mock AI Campaign Designer (spec AI-01, AI-02). Deterministic: the same input and variant give the
 * same output. Every call goes through `withLatency` so the UI shows realistic progress.
 * A real model would replace the body of `designSection` behind the same signatures.
 */

export interface DesignContext {
  /** Free-text brief from the moderator, e.g. "Reduce logistics cost with AI". */
  prompt: string
  hub: IdeaHub
  hubs: IdeaHub[]
  /** Increments on each "Regenerate" so alternatives come back. */
  variant: number
}

/** What a section generation returns: a patch for the IdeaHub plus reasons to show the moderator. */
export interface SectionResult {
  patch: Partial<IdeaHub>
  reasons?: Record<string, string>
  /** One line on how the AI arrived at this section. */
  note: string
}

const FN_KEYWORDS: Record<FunctionId, string[]> = {
  manufacturing: ['plant', 'factory', 'shop floor', 'manufactur', 'production', 'line', 'maintenance'],
  procurement: ['procure', 'sourcing', 'supplier', 'vendor', 'purchas', 'packaging'],
  logistics: ['logistic', 'freight', 'transport', 'fleet', 'warehouse', 'route', 'delivery', 'distribution'],
  'sales-marketing': ['sales', 'marketing', 'pricing', 'brand', 'dealer', 'revenue', 'monetis'],
  finance: ['finance', 'invoice', 'cash', 'accounts', 'payable', 'receivable', 'budget'],
  it: ['it ', 'software', 'cloud', 'cyber', 'genai', 'ai ', 'automation', 'data'],
  rnd: ['product', 'r&d', 'engineering', 'design', 'prototype'],
  hr: ['employee', 'hr', 'talent', 'hiring', 'onboarding', 'learning', 'wellbeing', 'hybrid'],
  'customer-service': ['customer', 'service', 'support', 'complaint', 'contact centre', 'call centre', 'nps'],
}

const THEME_DEFAULT_FN: Record<ThemeId, FunctionId> = {
  'supply-chain': 'logistics',
  sustainability: 'manufacturing',
  'customer-experience': 'customer-service',
  'operational-excellence': 'manufacturing',
  'digital-ai': 'it',
  'product-innovation': 'rnd',
  'employee-experience': 'hr',
}

function score(text: string, words: string[]) {
  const t = ` ${text.toLowerCase()} `
  return words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0)
}

/** Best-matching theme for the brief, title and objective (null when nothing matches). */
export function detectTheme(text: string): ThemeId | null {
  let best: ThemeId | null = null
  let bestScore = 0
  for (const id of Object.keys(TEMPLATES) as ThemeId[]) {
    const s = score(text, TEMPLATES[id].keywords)
    if (s > bestScore) {
      best = id
      bestScore = s
    }
  }
  return best
}

function detectFunction(text: string, theme: ThemeId): FunctionId {
  let best: FunctionId = THEME_DEFAULT_FN[theme]
  let bestScore = 0
  for (const id of Object.keys(FN_KEYWORDS) as FunctionId[]) {
    const s = score(text, FN_KEYWORDS[id])
    if (s > bestScore) {
      best = id
      bestScore = s
    }
  }
  return best
}

const pick = <T,>(list: T[], variant: number) => list[variant % list.length]
const rotate = <T,>(list: T[], by: number) => list.map((_, i) => list[(i + by) % list.length])

/** Cleans the moderator's brief into a clause for the objective ("reduce logistics cost with AI"). */
function briefClause(prompt: string): string {
  const p = prompt.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')
  if (p.length < 8) return ''
  return p.charAt(0).toLowerCase() + p.slice(1)
}

function contextText(ctx: DesignContext) {
  return `${ctx.prompt} ${ctx.hub.title} ${ctx.hub.objective}`
}

function themeFor(ctx: DesignContext): ThemeId {
  return (ctx.hub.theme || detectTheme(contextText(ctx)) || 'operational-excellence') as ThemeId
}

/** Monday on or after a date, as ISO. */
function nextMonday(fromDaysAhead: number): string {
  const d = new Date(`${daysAgo(-fromDaysAhead)}T00:00:00Z`)
  const add = (8 - d.getUTCDay()) % 7
  d.setUTCDate(d.getUTCDate() + add)
  return d.toISOString().slice(0, 10)
}

function plusDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function designSection(section: AiSection, ctx: DesignContext): SectionResult {
  const theme = themeFor(ctx)
  const t = TEMPLATES[theme]
  const v = ctx.variant
  const brief = briefClause(ctx.prompt)

  switch (section) {
    case 'objective': {
      const base = pick(t.objective, v)
      const objective = brief && !base.toLowerCase().includes(brief) ? `${base.replace(/\.$/, '')}, with a focus on ${brief}.` : base
      const patch: Partial<IdeaHub> = { objective }
      if (!ctx.hub.title.trim()) patch.title = pick(t.titles, v)
      return { patch, note: `Written for a ${THEME_NAME[theme]} campaign${brief ? ' from your brief' : ''}, with a measurable outcome.` }
    }
    case 'description':
      return { patch: { description: t.description }, note: 'Explains why the campaign matters now and who should take part.' }
    case 'themes': {
      const fn = ctx.hub.fn || detectFunction(contextText(ctx), theme)
      return {
        patch: { theme, fn, focusAreas: rotate(t.focusAreas, v).slice(0, 4) },
        note: `Theme detected from your brief: ${THEME_NAME[theme]}. Lead function: ${FUNCTION_NAME[fn]}.`,
      }
    }
    case 'goals':
      return { patch: { goals: rotate(t.goals, v).slice(0, 3) }, note: 'Three goals keep a campaign focused; past IdeaHubs with 3 goals produced more shortlisted ideas.' }
    case 'metrics': {
      const metrics: SuccessMetric[] = rotate(t.metrics, v)
        .slice(0, 4)
        .map((m) => ({ id: rowId('m'), ...m }))
      return { patch: { metrics }, note: 'Each metric has a numeric target so results can be measured after implementation.' }
    }
    case 'schedule': {
      const weeks = v % 2 === 0 ? 6 : 4
      const start = nextMonday(7)
      const submissionEnd = plusDays(start, weeks * 7 - 3)
      const schedule: HubSchedule = {
        submissionStart: start,
        submissionEnd,
        votingEnd: plusDays(submissionEnd, 14),
        evaluationEnd: plusDays(submissionEnd, 35),
        decisionDate: plusDays(submissionEnd, 49),
      }
      return { patch: { schedule }, note: `${weeks}-week submission window starting on a Monday, then 2 weeks of voting, 3 weeks of evaluation and a decision 2 weeks later.` }
    }
    case 'participants': {
      const fn = ctx.hub.fn || THEME_DEFAULT_FN[theme]
      const ids = Array.from(new Set([...t.groups, ...GROUPS.filter((g) => g.fn === fn).map((g) => g.id), 'g-ambassadors']))
      const groups = rotate(ids, v % ids.length).slice(0, 4)
      const reasons: Record<string, string> = {}
      for (const id of groups) {
        const g = GROUP_BY_ID[id]
        reasons[id] =
          id === 'g-ambassadors'
            ? 'Innovation Ambassadors raise participation in every function'
            : g.fn === fn
              ? `Lead function for this campaign (${FUNCTION_NAME[fn]})`
              : `Contributed most ideas to past ${THEME_NAME[theme]} campaigns`
      }
      return { patch: { groups }, reasons, note: `Reaches about ${groups.reduce((n, id) => n + GROUP_BY_ID[id].members, 0).toLocaleString('en-IN')} people across the teams closest to the problem.` }
    }
    case 'evaluators': {
      const fn = ctx.hub.fn || THEME_DEFAULT_FN[theme]
      const busy = (id: string) => overlappingEvaluations(id, ctx.hub.schedule, ctx.hubs, ctx.hub.id).length
      const experts = PEOPLE.filter((p) => p.expertise.includes(theme) && p.id !== FINANCE_EVALUATOR && p.id !== RISK_EVALUATOR)
        .map((p) => ({ p, rank: (p.fn === fn ? 2 : 0) + (p.expertise[0] === theme ? 1 : 0) - busy(p.id) * 2 }))
        .sort((a, b) => b.rank - a.rank)
      const chosen = rotate(experts, v % Math.max(1, experts.length))
        .slice(0, 3)
        .map((e) => e.p)
      // Specialists join the panel only if they are not already overloaded in this window.
      const specialists = [
        { id: FINANCE_EVALUATOR, covers: 'Financial Viability' },
        { id: RISK_EVALUATOR, covers: 'Risk & Dependencies' },
      ]
      const added = specialists.filter((s) => busy(s.id) < 2)
      const skipped = specialists.filter((s) => busy(s.id) >= 2)
      const evaluators = [...chosen.map((p) => p.id), ...added.map((s) => s.id)]
      const reasons: Record<string, string> = {}
      for (const p of chosen) {
        const load = busy(p.id)
        reasons[p.id] = `Expert in ${p.speciality}${p.fn === fn ? `; works in ${FUNCTION_NAME[fn]}` : ''}${load ? `; note: evaluating ${load} other campaign${load > 1 ? 's' : ''} at the same time` : ''}`
      }
      for (const s of added) reasons[s.id] = `Covers ${s.covers} on the panel`
      const skippedNote = skipped.length
        ? ` Skipped ${skipped.map((s) => PEOPLE.find((p) => p.id === s.id)?.name).join(' and ')}: already evaluating 2 or more campaigns in this window.`
        : ''
      return { patch: { evaluators }, reasons, note: `Subject experts first, ranked by function and current evaluation load, plus finance and risk specialists where available.${skippedNote}` }
    }
    case 'criteria': {
      const criteria: Criterion[] = t.criteria.map((c) => ({ id: rowId('c'), ...c }))
      return { patch: { criteria }, note: `Weights tuned for ${THEME_NAME[theme]}; they total 100%.` }
    }
  }
}

/** Sections produced by "Generate campaign with AI", in the order they appear in the wizard. */
export const FULL_DESIGN: AiSection[] = ['themes', 'objective', 'description', 'goals', 'metrics', 'schedule', 'participants', 'evaluators']

function withLatency<T>(value: () => T, ms: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value()), ms))
}

export function generateSection(section: AiSection, ctx: DesignContext): Promise<SectionResult> {
  return withLatency(() => designSection(section, ctx), 700)
}

/**
 * Generates every section in order. Later sections see the earlier results (theme, function and
 * schedule feed the participant and evaluator suggestions). Calls `onSection` as each one lands.
 */
export async function generateCampaign(ctx: DesignContext, onSection: (section: AiSection, result: SectionResult) => void): Promise<void> {
  let hub = ctx.hub
  for (const section of FULL_DESIGN) {
    const result = await withLatency(() => designSection(section, { ...ctx, hub }), 260)
    hub = { ...hub, ...result.patch }
    onSection(section, result)
  }
}

export const AI_MODEL_LABEL = `Campaign Designer (mock) · ${APP_TODAY}`
