import { conceptsOf } from '../services/ai/platform/semantic'
import { tokens } from '../services/ai/similarity'
import { filledFields, IDEA_FIELDS, type IdeaRecord } from './idea'

const hasNumber = (s: string) => /\d/.test(s)

/** 0–10: how many of the ten structured fields are filled in. */
export function completeness(i: IdeaRecord): number {
  return Math.round((filledFields(i).length / IDEA_FIELDS.length) * 10)
}

/** 0–10: how concrete the idea is. Numbers, named metrics, enough detail and stated benefits each add points. */
export function specificity(i: IdeaRecord): number {
  let p = 0
  if (i.title.trim().split(/\s+/).length >= 4) p += 1
  if (hasNumber(i.problem)) p += 2
  if (i.problem.trim().length >= 80) p += 1
  if (i.solution.trim().length >= 80) p += 1
  if (hasNumber(i.solution)) p += 1
  if (i.rootCause.trim().length >= 10) p += 1
  p += Math.min(2, i.metrics.filter((m) => m.name.trim() && hasNumber(m.target)).length)
  if (i.benefits.filter((b) => b.trim()).length >= 2) p += 1
  return Math.min(10, p)
}

/** The idea's headline impact: its first measurable target, else the AI estimate, else nothing. */
export function impactQualification(i: IdeaRecord): string {
  const m = i.metrics.find((x) => x.name.trim() && hasNumber(x.target))
  if (m) return `${m.name}: ${m.target}`
  if (i.impact) return `₹${i.impact.lowCr}–${i.impact.highCr} Cr a year (estimate)`
  return '—'
}

// Words like "reduce" or "improve" appear in almost every goal and say nothing about the topic.
const GENERIC = /^(reduc|lower|valu|rate|increas|improv|faster|better|more|less)/
const conceptSet = (words: Set<string>): Set<string> => new Set([...words].filter((w) => !GENERIC.test(w)).flatMap((w) => conceptsOf(w)))

/**
 * 0–1: how closely an idea lines up with an IdeaHub goal. Half is shared wording, half is shared business
 * concepts (so "employee engagement" still matches an onboarding idea). A simulated estimate, not a judgement;
 * the heat map says so.
 */
export function goalAlignment(i: IdeaRecord, goal: string): number {
  const g = tokens(goal)
  if (g.size === 0) return 0
  const t = tokens(`${i.title} ${i.problem} ${i.solution} ${i.benefits.join(' ')} ${i.metrics.map((m) => `${m.name} ${m.target}`).join(' ')}`)
  let words = 0
  for (const w of g) if (t.has(w)) words += 1
  const gc = conceptSet(g)
  const tc = conceptSet(t)
  let shared = 0
  for (const c of gc) if (tc.has(c)) shared += 1
  const concept = gc.size ? shared / gc.size : 0
  return Math.min(1, 0.5 * (words / g.size) + 0.5 * concept)
}
