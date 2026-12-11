import { can } from '../../../app/permissions'
import { agentAvailable } from '../../../store/agentStore'
import { canOpen } from '../../../app/navigation'
import { benefitRow, type BenefitRow } from '../../../domain/benefits'
import { APP_TODAY, ageInDays, formatDate } from '../../../domain/dates'
import { DECISION_LABEL, type DecisionKind } from '../../../domain/decision'
import { MIN_EVALUATIONS } from '../../../domain/evaluation'
import { formatCr, formatPct } from '../../../domain/format'
import { IDEA_STATUS_LABEL, type IdeaRecord, type IdeaStatus } from '../../../domain/idea'
import { hubStatus } from '../../../domain/ideahub'
import type { KnowledgeItem } from '../../../domain/knowledge'
import type { FunctionId } from '../../../domain/types'
import { FUNCTION_NAME, FUNCTIONS, THEME_NAME } from '../../../mock/catalog'
import { TECH_BY_ID, type KnowledgeKind } from '../../../mock/knowledge'
import { SEED_OPPORTUNITIES } from '../../../mock/opportunities'
import { adviseDecision, type DecisionAdvice } from '../decisionAdvisor'
import { portfolioAdvice } from '../portfolioAdvisor'
import type { InnovationSnapshot } from '../platform/snapshot'
import type { AiContext, AnswerItem, Citation, CopilotAnswer, RetrievedChunk } from '../platform/types'

/**
 * Copilot skills. Each one answers a family of questions from the snapshot (records the user may
 * see) and cites the records it used. With an LLM gateway these become tools the model can call;
 * see COPILOT_TOOLS in gateway.ts.
 */

export interface SkillInput {
  question: string
  q: string
  context: AiContext
  s: InnovationSnapshot
  retrieve: (query: string, kinds?: ('idea' | 'knowledge')[], limit?: number) => Promise<RetrievedChunk[]>
}

export type SkillAnswer = Omit<CopilotAnswer, 'provider' | 'simulated'>

const APPROVED: IdeaStatus[] = ['Accepted', 'InImplementation', 'Implemented']
const IN_PLAY: IdeaStatus[] = ['Submitted', 'Shortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested', 'Accepted', 'InImplementation']
// Same formatting as the dashboards, so figures read identically everywhere.
const cr = formatCr
const pct = (n: number) => `${Math.round(n * 100)}%`
const plural = (n: number, w: string) => `${n} ${n === 1 ? w : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`}`
const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }

function countN(q: string, fallback: number): number {
  const m = q.match(/\b(\d{1,2})\b/) ?? q.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/)
  if (!m) return fallback
  return Math.min(20, Math.max(1, Number(m[1]) || WORD_NUM[m[1]] || fallback))
}

function ideaItem(s: InnovationSnapshot, i: IdeaRecord, metric?: string): AnswerItem {
  const hub = s.hubs.find((h) => h.id === i.hubId)
  return { id: i.id, title: i.title, subtitle: `${i.id} · ${IDEA_STATUS_LABEL[i.status]}${hub ? ` · ${hub.title}` : ''}`, to: s.ideaRoute(i.id), metric, badge: i.netScore !== undefined ? `net ${i.netScore.toFixed(1)}` : undefined }
}
const ideaCite = (s: InnovationSnapshot, i: IdeaRecord): Citation => ({ kind: 'idea', id: i.id, title: i.title, to: s.ideaRoute(i.id) })
const knowCite = (k: KnowledgeItem): Citation => ({ kind: 'knowledge', id: k.id, title: k.title, to: `/knowledge/${k.id}` })

const adviceFor = (s: InnovationSnapshot) => (i: IdeaRecord): DecisionAdvice =>
  adviseDecision({ idea: i, hub: s.hubs.find((h) => h.id === i.hubId), all: s.ideas, run: s.runs.filter((r) => r.ideaId === i.id && r.synthesis).at(-1), evaluationScores: s.evaluations.filter((e) => e.ideaId === i.id && e.status === 'Completed' && e.weightedScore !== undefined).map((e) => e.weightedScore!) })

function benefitRows(s: InnovationSnapshot): BenefitRow[] {
  return s.ideas.filter((i) => APPROVED.includes(i.status)).map((i) => benefitRow(i, s.demands.find((d) => d.ideaId === i.id), s.benefitEntries))
}

function fnInQuery(q: string): FunctionId | undefined {
  return FUNCTIONS.find((f) => q.includes(f.name.toLowerCase()) || q.includes(f.id))?.id ?? (/purchas|sourcing/.test(q) ? 'procurement' : /hr\b|people|employee/.test(q) ? 'hr' : undefined)
}

/* ---------- Skills ---------- */

async function findIdeas({ question, q, s, retrieve }: SkillInput): Promise<SkillAnswer> {
  const topic = q
    .replace(/^(please\s+)?(find|search( for)?|show( me)?|list|get|look for|what are|which are)\s+/, '')
    .replace(/^(the\s+)?(all\s+)?ideas?\s+(related to|relating to|about|on|for|around|in|that)\s+/, '')
    .replace(/[?.!]+$/, '')
    .trim() || q
  const fn = fnInQuery(q)
  const hits = s.ideaIndex.search(topic, { limit: 12, minScore: 0.12, boost: (i) => (fn && i.fn === fn ? 0.12 : 0) })
  const know = (await retrieve(topic, ['knowledge'], 3)).filter((c) => c.score >= 0.15)
  if (!hits.length) return fallback({ question, q, s, retrieve } as SkillInput)
  const ideas = hits.map((h) => h.item)
  const byFn = new Map<string, number>()
  for (const i of ideas) if (i.fn) byFn.set(FUNCTION_NAME[i.fn], (byFn.get(FUNCTION_NAME[i.fn]) ?? 0) + 1)
  const approved = ideas.filter((i) => APPROVED.includes(i.status))
  const live = ideas.filter((i) => IN_PLAY.includes(i.status) && !APPROVED.includes(i.status))
  const findings = [
    `Mostly ${[...byFn.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([f, n]) => `${f} (${n})`).join(' and ')}.`,
    approved.length ? `${plural(approved.length, 'idea')} already approved, worth ${cr(approved.reduce((n, i) => n + (i.potentialCr ?? 0), 0))} a year.` : 'None of them is approved yet.',
    live.length ? `${live.length} still in the pipeline; strongest: ${live.sort((a, b) => (b.netScore ?? b.impactScore ?? 0) - (a.netScore ?? a.impactScore ?? 0))[0].title}.` : '',
    hits[0].concepts.length ? `Matched on ${hits[0].concepts.slice(0, 3).join(', ')}, not just the exact words.` : '',
    know[0] ? `Related knowledge: ${know[0].title} (${know[0].id}).` : '',
  ].filter(Boolean)
  return {
    intent: 'find-ideas',
    text: `I found ${plural(hits.length, 'idea')} related to “${topic}”.`,
    findings,
    items: hits.slice(0, 8).map((h) => ideaItem(s, h.item, `${Math.round(h.score * 100)}% match`)),
    citations: [...hits.slice(0, 8).map((h) => ideaCite(s, h.item)), ...know.map((k) => ({ kind: k.kind, id: k.id, title: k.title, to: k.to }))],
    followUps: ['Show the five highest-value ideas', 'Identify overlapping ideas', `Find lessons learned on ${topic}`],
    grounding: { records: s.ideaIndex.size + s.knowledgeIndex.size, label: `${s.ideaIndex.size} ideas and ${s.knowledgeIndex.size} knowledge items searched semantically` },
  }
}

function topValue({ q, s }: SkillInput): SkillAnswer {
  const n = countN(q, 5)
  const approvedOnly = /approved|accepted|portfolio/.test(q)
  // Evaluated ideas only: their value comes from a reviewed business case, not an early estimate.
  const EVALUATED: IdeaStatus[] = ['ForDecision', 'MoreInfoRequested', 'Parked', ...APPROVED]
  const pool = s.ideas.filter((i) => (approvedOnly ? APPROVED.includes(i.status) : EVALUATED.includes(i.status)) && (i.potentialCr ?? 0) > 0)
  const top = [...pool].sort((a, b) => (b.potentialCr ?? 0) - (a.potentialCr ?? 0)).slice(0, n)
  const total = top.reduce((x, i) => x + (i.potentialCr ?? 0), 0)
  const all = pool.reduce((x, i) => x + (i.potentialCr ?? 0), 0)
  const approved = top.filter((i) => APPROVED.includes(i.status))
  return {
    intent: 'top-value',
    text: `The ${top.length} highest-value ideas are worth ${cr(total)} a year together, ${pct(total / Math.max(0.01, all))} of the ${cr(all)} across ${approvedOnly ? 'the approved portfolio' : `${pool.length} evaluated ideas (for decision, approved or delivering)`}.`,
    findings: [
      `${approved.length} of ${top.length} ${approved.length === 1 ? 'is' : 'are'} approved; ${top.length - approved.length} still need${top.length - approved.length === 1 ? 's' : ''} a decision or evaluation.`,
      `Top idea: ${top[0]?.title} at ${cr(top[0]?.potentialCr ?? 0)} a year (${top[0] ? IDEA_STATUS_LABEL[top[0].status].toLowerCase() : ''}).`,
      `Ideas not yet evaluated are left out: their values are early AI estimates. Ask “find ideas related to …” to include them.`,
    ],
    items: top.map((i) => ideaItem(s, i, `${cr(i.potentialCr ?? 0)} / yr`)),
    citations: top.map((i) => ideaCite(s, i)),
    followUps: ['Summarize pending business decisions', 'Which ideas are quick wins?', 'Prepare an executive innovation report'],
    grounding: { records: pool.length, label: `${pool.length} evaluated ideas with a business case` },
  }
}

function overlaps({ s }: SkillInput): SkillAnswer {
  const adv = portfolioAdvice({ ideas: s.ideas, demands: s.demands, benefits: [], advise: adviceFor(s) }).overlap
  const ideaOf = (id: string) => s.ideas.find((i) => i.id === id)
  const pairs = adv.map((a) => a.ideaIds.map(ideaOf).filter((x): x is IdeaRecord => Boolean(x)))
  const merge = adv.filter((a) => a.action.includes('merge')).length
  return {
    intent: 'overlaps',
    text: adv.length ? `I found ${plural(adv.length, 'pair')} of live ideas that solve the same problem.` : 'I found no strongly overlapping live ideas.',
    findings: [
      ...adv.slice(0, 5).map((a) => `${a.title}: ${a.detail} ${a.metric ?? ''}`.trim()),
      merge ? `${merge} pair${merge > 1 ? 's include' : ' includes'} an idea awaiting decision; a Decision Maker can merge them in Ideas for Demand.` : '',
    ].filter(Boolean),
    items: pairs.flat().map((i) => ideaItem(s, i)),
    citations: pairs.flat().map((i) => ideaCite(s, i)),
    followUps: ['Summarize pending business decisions', 'Find ideas related to warehouse automation', 'Show the five highest-value ideas'],
    actions: canOpen(s.role, 'demand') ? [{ label: 'Open Ideas for Demand', to: '/demand' }] : undefined,
    grounding: { records: s.ideas.length, label: `${s.ideas.length} ideas compared within each theme` },
  }
}

function pendingDecisions({ s }: SkillInput): SkillAnswer {
  const advise = adviceFor(s)
  const pending = s.ideas.filter((i) => i.status === 'ForDecision').sort((a, b) => (b.netScore ?? 0) - (a.netScore ?? 0))
  const info = s.ideas.filter((i) => i.status === 'MoreInfoRequested')
  const ready = s.ideas.filter((i) => i.status === 'Accepted' && !s.demands.some((d) => d.ideaId === i.id))
  const recs = new Map<DecisionKind, number>()
  for (const i of pending) {
    const r = advise(i).recommendation
    recs.set(r, (recs.get(r) ?? 0) + 1)
  }
  const value = pending.reduce((n, i) => n + (i.potentialCr ?? advise(i).financial.highCr), 0)
  const decider = can(s.role, 'decision.make')
  // AI recommendations come from the Decision Advisor; respect its configuration.
  const aiOn = agentAvailable('decision-advisor', s.role).ok
  return {
    intent: 'pending-decisions',
    text: pending.length ? `${plural(pending.length, 'idea')} ${pending.length === 1 ? 'is' : 'are'} waiting for a business decision, with up to ${cr(value)} a year of potential value.` : 'No ideas are waiting for a business decision.',
    findings: [
      pending.length && aiOn ? `AI recommendations (advisory): ${[...recs.entries()].map(([k, n]) => `${DECISION_LABEL[k]} ${n}`).join(', ')}.` : '',
      pending[0] ? `Highest net score: ${pending[0].title} (${pending[0].netScore?.toFixed(1)}).` : '',
      info.length ? `${plural(info.length, 'idea')} ${info.length === 1 ? 'is' : 'are'} waiting for the ideator to send requested information.` : '',
      ready.length ? `${plural(ready.length, 'accepted idea')} still ${ready.length === 1 ? 'needs' : 'need'} a demand record.` : '',
      decider ? '' : 'Only a Business Decision Maker can decide; this is a read-only summary.',
    ].filter(Boolean),
    items: pending.slice(0, 8).map((i) => {
      const a = advise(i)
      return { ...ideaItem(s, i, aiOn ? `AI: ${DECISION_LABEL[a.recommendation]}` : `net ${i.netScore?.toFixed(1) ?? '—'}`), subtitle: `${i.id} · ${cr(i.potentialCr ?? a.financial.highCr)} / yr · ${a.riskLevel.toLowerCase()} risk` }
    }),
    citations: pending.slice(0, 8).map((i) => ideaCite(s, i)),
    followUps: ['Identify overlapping ideas', 'Show the five highest-value ideas', 'Identify stalled evaluations'],
    actions: canOpen(s.role, 'demand') ? [{ label: 'Open Ideas for Demand', to: '/demand?tab=decision' }] : undefined,
    grounding: { records: pending.length + info.length + ready.length, label: 'ideas for decision, information requests and accepted ideas' },
  }
}

function stalledEvaluations({ s }: SkillInput): SkillAnswer {
  const rows = s.ideas
    .filter((i) => i.status === 'InEvaluation')
    .map((i) => {
      const evs = s.evaluations.filter((e) => e.ideaId === i.id)
      const done = evs.length ? evs.filter((e) => e.status === 'Completed').length : (i.evaluationsDone ?? 0)
      const overdue = evs.filter((e) => e.status !== 'Completed' && e.due < APP_TODAY)
      return { i, days: ageInDays(i.statusSince ?? APP_TODAY), done, overdue, waitingOn: (evs.length ? evs.filter((e) => e.status !== 'Completed').map((e) => e.evaluator) : (i.evaluators ?? []).slice(done)) }
    })
    .filter((r) => (r.days > 21 && r.done < MIN_EVALUATIONS) || r.overdue.length)
    .sort((a, b) => b.days - a.days)
  const byHub = new Map<string, number>()
  for (const r of rows) byHub.set(r.i.hubId, (byHub.get(r.i.hubId) ?? 0) + 1)
  const people = new Map<string, number>()
  for (const r of rows) for (const p of r.waitingOn) people.set(p, (people.get(p) ?? 0) + 1)
  const hubTitle = (id: string) => s.hubs.find((h) => h.id === id)?.title ?? id
  const evalRoute = (id: string) => (canOpen(s.role, 'evaluations') ? `/evaluations/${id}` : `/ideas/${id}`)
  return {
    intent: 'stalled-evaluations',
    text: rows.length ? `${plural(rows.length, 'evaluation')} ${rows.length === 1 ? 'has' : 'have'} stalled: more than 3 weeks in evaluation with fewer than ${MIN_EVALUATIONS} submitted, or past the due date.` : 'No evaluations are stalled.',
    findings: [
      rows[0] ? `Longest wait: ${rows[0].i.title}, ${rows[0].days} days in evaluation with ${rows[0].done} submitted.` : '',
      byHub.size ? `By IdeaHub: ${[...byHub.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h, n]) => `${hubTitle(h)} (${n})`).join(', ')}.` : '',
      people.size ? `Waiting on: ${[...people.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, n]) => `${p} (${n})`).join(', ')}.` : '',
      rows.length ? 'A moderator can close an evaluation once at least one evaluation is in, or reassign evaluators.' : '',
    ].filter(Boolean),
    items: rows.slice(0, 8).map((r) => ({ ...ideaItem(s, r.i, `${r.days} days`), to: evalRoute(r.i.id), subtitle: `${r.i.id} · ${hubTitle(r.i.hubId)} · ${r.done} of ${Math.max(r.done, (r.i.evaluators ?? []).length, MIN_EVALUATIONS)} submitted` })),
    citations: rows.slice(0, 8).map((r) => ({ ...ideaCite(s, r.i), to: evalRoute(r.i.id) })),
    followUps: ['Summarize pending business decisions', 'Prepare an executive innovation report'],
    actions: canOpen(s.role, 'evaluations') ? [{ label: 'Open the Evaluation Studio', to: '/evaluations?tab=all' }] : undefined,
    grounding: { records: s.ideas.filter((i) => i.status === 'InEvaluation').length, label: 'ideas in evaluation and their evaluation records' },
  }
}

function recommendCampaigns({ s }: SkillInput): SkillAnswer {
  const create = can(s.role, 'ideahub.create')
  const live = s.hubs.filter((h) => ['Live', 'Scheduled'].includes(hubStatus(h)))
  const covered = (theme: string, fn: string) => live.some((h) => h.theme === theme && (!h.fn || h.fn === fn))
  const recs: { title: string; why: string; evidence: Citation[]; value?: string }[] = []
  // 1. Open opportunities with no live IdeaHub on the same theme and function.
  const groups = new Map<string, typeof SEED_OPPORTUNITIES>()
  for (const o of SEED_OPPORTUNITIES.filter((x) => x.status === 'Open' && !covered(x.theme, x.fn))) groups.set(`${o.theme}|${o.fn}`, [...(groups.get(`${o.theme}|${o.fn}`) ?? []), o])
  for (const [key, list] of [...groups.entries()].sort((a, b) => b[1].reduce((n, o) => n + o.valueHighCr, 0) - a[1].reduce((n, o) => n + o.valueHighCr, 0)).slice(0, 2)) {
    const [theme, fn] = key.split('|') as [keyof typeof THEME_NAME, FunctionId]
    const value = list.reduce((n, o) => n + o.valueHighCr, 0)
    recs.push({ title: `${FUNCTION_NAME[fn]} ${THEME_NAME[theme]} Challenge`, why: `${plural(list.length, 'open opportunity')} (${list.map((o) => `“${o.title}”`).slice(0, 2).join(', ')}) with up to ${cr(value)} a year, and no live IdeaHub covers ${THEME_NAME[theme].toLowerCase()} in ${FUNCTION_NAME[fn]}.`, evidence: list.slice(0, 3).map((o) => ({ kind: 'ideahub' as const, id: o.id, title: o.title, to: '/discover' })), value: cr(value) })
  }
  // 2. A delivered concept that worked and could be scaled.
  const scale = benefitRows(s).filter((b) => b.idea.status === 'Implemented' && b.realization >= 0.85 && b.idea.concept).sort((a, b) => b.actualCr - a.actualCr)[0]
  if (scale) {
    const family = s.ideas.filter((i) => i.concept === scale.idea.concept && i.id !== scale.idea.id)
    recs.push({ title: `Scale-up: ${scale.idea.concept} across all sites`, why: `“${scale.idea.title}” realised ${pct(scale.realization)} of its business case (${cr(scale.actualCr)} a year). ${plural(family.length, 'similar idea')} exist in other areas; a scale-up campaign would collect site-specific plans.`, evidence: [ideaCite(s, scale.idea), ...family.slice(0, 2).map((i) => ideaCite(s, i))] })
  }
  // 3. A technology trend with little activity in the pipeline.
  const trend = s.knowledge
    .filter((k) => k.kind === 'Technology trend')
    .map((k) => ({ k, active: s.ideas.filter((i) => IN_PLAY.includes(i.status) && k.ideaIds.includes(i.id)).length }))
    .sort((a, b) => a.active - b.active)[0]
  if (trend) recs.push({ title: `${trend.k.technologies.map((t) => TECH_BY_ID[t]?.name).filter(Boolean)[0] ?? 'Technology'} in ${trend.k.functions.map((f) => FUNCTION_NAME[f]).slice(0, 2).join(' and ')}`, why: `The Knowledge Hub trend “${trend.k.title}” reports ${trend.k.metric ?? 'clear gains at peers'}, but only ${plural(trend.active, 'live idea')} in the pipeline use it.`, evidence: [knowCite(trend.k)] })
  return {
    intent: 'recommend-campaigns',
    text: `Here are ${recs.length} IdeaHub campaigns I would consider next, based on open opportunities, delivered results and technology trends.`,
    findings: recs.map((r, n) => `${n + 1}. ${r.title}: ${r.why}`),
    items: recs.map((r, n) => ({ id: `rec-${n + 1}`, title: r.title, subtitle: `Evidence: ${r.evidence.map((e) => e.id).join(', ')}`, to: create ? `/ideahubs/new?ai=1` : '/discover', metric: r.value ? `up to ${r.value} / yr` : undefined })),
    citations: recs.flatMap((r) => r.evidence),
    followUps: ['Identify overlapping ideas', 'What technology trends apply to procurement?', 'Show the five highest-value ideas'],
    actions: create ? [{ label: 'Draft an IdeaHub with AI', to: '/ideahubs/new?ai=1' }] : [{ label: 'Discover opportunities', to: '/discover' }],
    grounding: { records: SEED_OPPORTUNITIES.length + s.hubs.length + s.knowledge.length, label: 'opportunities, IdeaHubs, delivered ideas and knowledge items' },
  }
}

function quickWins({ s }: SkillInput): SkillAnswer {
  const advise = adviceFor(s)
  const list = s.ideas
    .filter((i) => ['Shortlisted', 'InEvaluation', 'ForDecision', 'Accepted'].includes(i.status) && (i.feasibility ?? 0) >= 3.5 && (i.impactScore ?? 0) >= 3.3)
    .map((i) => ({ i, a: advise(i) }))
    .filter(({ a }) => a.financial.paybackMonths[1] <= 12 && a.riskLevel !== 'High')
    .sort((x, y) => (y.i.potentialCr ?? 0) - (x.i.potentialCr ?? 0))
    .slice(0, 6)
  return {
    intent: 'quick-wins',
    text: list.length ? `${plural(list.length, 'idea')} look like quick wins: high feasibility and impact, payback within a year and no high risk.` : 'No idea meets the quick-win bar right now (feasibility ≥ 3.5, impact ≥ 3.3, payback ≤ 12 months, not high risk).',
    findings: list.slice(0, 4).map(({ i, a }) => `${i.title}: feasibility ${i.feasibility?.toFixed(1)}, impact ${i.impactScore?.toFixed(1)}, payback ${a.financial.paybackMonths[0]}–${a.financial.paybackMonths[1]} months.`),
    items: list.map(({ i }) => ideaItem(s, i, `${cr(i.potentialCr ?? 0)} / yr`)),
    citations: list.map(({ i }) => ideaCite(s, i)),
    followUps: ['Summarize pending business decisions', 'Show the five highest-value ideas'],
    grounding: { records: s.ideas.length, label: 'ideas scored on feasibility, impact, payback and risk' },
  }
}

function benefits({ s }: SkillInput): SkillAnswer {
  const rows = benefitRows(s).filter((b) => b.status !== 'Not started')
  const behind = rows.filter((b) => b.status === 'Behind' || b.status === 'At risk').sort((a, b) => a.realization - b.realization)
  const exp = rows.reduce((n, b) => n + b.expectedCr, 0)
  const act = rows.reduce((n, b) => n + b.actualCr, 0)
  return {
    intent: 'benefits',
    text: `${plural(rows.length, 'initiative')} in delivery or delivered: ${cr(act)} of ${cr(exp)} a year realised (${pct(act / Math.max(0.01, exp))}).`,
    findings: [`${behind.length} behind or at risk, ${rows.filter((b) => b.status === 'On track').length} on track, ${rows.filter((b) => b.status === 'Achieved').length} achieved.`, ...behind.slice(0, 3).map((b) => `${b.idea.title}: ${pct(b.realization)} realised with ${pct(b.elapsed)} of the timeline gone.`)],
    items: behind.slice(0, 8).map((b) => ({ ...ideaItem(s, b.idea, b.status), to: `/portfolio?tab=benefits&idea=${b.idea.id}` })),
    citations: behind.slice(0, 8).map((b) => ({ ...ideaCite(s, b.idea), to: `/portfolio?idea=${b.idea.id}` })),
    followUps: ['Prepare an executive innovation report', 'Show the five highest-value ideas'],
    actions: canOpen(s.role, 'portfolio') ? [{ label: 'Open benefits realisation', to: '/portfolio?tab=benefits' }] : undefined,
    grounding: { records: rows.length, label: 'benefit plans and recorded actuals' },
  }
}

function voting({ s }: SkillInput): SkillAnswer {
  const open = s.hubs.filter((h) => h.lifecycle === 'Launched' && !h.closedAt && h.schedule.submissionStart <= APP_TODAY && h.schedule.votingEnd >= APP_TODAY)
  const ideas = s.ideas.filter((i) => i.status === 'Submitted' && open.some((h) => h.id === i.hubId) && i.author !== s.userName).sort((a, b) => (b.impactScore ?? 0) - (a.impactScore ?? 0))
  return {
    intent: 'voting',
    text: `${plural(ideas.length, 'idea')} ${ideas.length === 1 ? 'is' : 'are'} open for voting in ${plural(open.length, 'IdeaHub')}.`,
    findings: open.slice(0, 4).map((h) => `${h.title}: ${ideas.filter((i) => i.hubId === h.id).length} ideas, voting ends ${formatDate(h.schedule.votingEnd)}.`),
    items: ideas.slice(0, 6).map((i) => ({ ...ideaItem(s, i), to: '/voting?tab=all' })),
    citations: ideas.slice(0, 6).map((i) => ideaCite(s, i)),
    followUps: ['Find ideas related to cost reduction', 'Identify overlapping ideas'],
    actions: canOpen(s.role, 'voting') ? [{ label: 'Open Voting', to: '/voting' }] : undefined,
    grounding: { records: ideas.length, label: 'submitted ideas in IdeaHubs open for voting' },
  }
}

async function knowledge({ question, q, s }: SkillInput): Promise<SkillAnswer> {
  const kindMap: [RegExp, KnowledgeKind][] = [
    [/lesson/, 'Lesson learned'],
    [/best practice|playbook|how to/, 'Best practice'],
    [/trend|technolog/, 'Technology trend'],
    [/business case/, 'Business case'],
    [/completed|delivered initiative|case stud/, 'Completed initiative'],
    [/rejected|not accepted|failed idea/, 'Rejected idea'],
    [/historical|archive|past idea/, 'Historical idea'],
  ]
  const kind = kindMap.find(([r]) => r.test(q))?.[1]
  const topic = q.replace(/^(find|show|list|what are|which|search)( me)?( the)?\s+/, '').replace(/(lessons? learned|best practices?|technology trends?|business cases?|completed initiatives?|rejected ideas?|historical ideas?)\s*(on|about|for|in|that apply to|apply to|related to)?/, '').replace(/\?$/, '').trim()
  const hits = s.knowledgeIndex.search(topic || kind || question, { limit: 8, minScore: topic ? 0.1 : 0, filter: (k) => !kind || k.kind === kind })
  const list = hits.length ? hits : s.knowledge.filter((k) => !kind || k.kind === kind).slice(0, 6).map((k) => ({ item: k, score: 0, concepts: [], terms: [] }))
  return {
    intent: 'knowledge',
    text: `From the Knowledge Hub: ${plural(list.length, kind ? kind.toLowerCase() : 'item')}${topic ? ` on “${topic}”` : ''}.`,
    findings: list.slice(0, 4).map((h) => `${h.item.title}: ${h.item.keyPoints[0] ?? h.item.summary}`),
    items: list.map((h) => ({ id: h.item.id, title: h.item.title, subtitle: `${h.item.id} · ${h.item.kind}${h.item.metric ? ` · ${h.item.metric}` : ''}`, to: `/knowledge/${h.item.id}`, metric: h.score ? `${Math.round(h.score * 100)}% match` : undefined })),
    citations: list.map((h) => knowCite(h.item)),
    followUps: [topic ? `Find ideas related to ${topic}` : 'Find ideas related to procurement cost reduction', 'Recommend new innovation campaigns'],
    actions: [{ label: 'Open the Knowledge Hub', to: `/knowledge${topic ? `?q=${encodeURIComponent(topic)}` : ''}${kind ? `${topic ? '&' : '?'}kind=${encodeURIComponent(kind)}` : ''}` }],
    grounding: { records: s.knowledge.length, label: `${s.knowledge.length} knowledge items searched semantically` },
  }
}

function ideaSummary({ s, context }: SkillInput): SkillAnswer | undefined {
  const i = s.ideas.find((x) => x.id === context.entity?.id)
  if (!i) return undefined
  const a = adviceFor(s)(i)
  const similar = s.ideaIndex.related(i, { limit: 3, minScore: 0.3 })
  const know = s.knowledgeIndex.search(`${i.title} ${i.problem}`, { limit: 3, minScore: 0.12 })
  const d = s.demands.find((x) => x.ideaId === i.id)
  return {
    intent: 'idea-summary',
    text: `${i.title} (${i.id}) is ${IDEA_STATUS_LABEL[i.status].toLowerCase()}${i.netScore !== undefined ? ` with a net score of ${i.netScore.toFixed(1)}` : ''}. ${i.solution.split(/(?<=\.)\s/)[0]}`,
    findings: [
      `Value ₹${a.financial.lowCr}–${a.financial.highCr} Cr a year, payback ${a.financial.paybackMonths[0]}–${a.financial.paybackMonths[1]} months; ${a.feasibility.band.toLowerCase()} feasibility, ${a.riskLevel.toLowerCase()} risk.`,
      a.risks[0] ? `Main risk: ${a.risks[0].text}` : '',
      canOpen(s.role, 'demand') && agentAvailable('decision-advisor', s.role).ok && ['ForDecision', 'Parked'].includes(i.status) ? `AI decision recommendation (advisory): ${DECISION_LABEL[a.recommendation]}. ${a.rationale}` : '',
      d ? `Demand ${d.id} is ${d.status.toLowerCase()} (sponsor ${d.sponsor}).` : '',
      similar.length ? `Similar ideas: ${similar.map((h) => `${h.item.id} (${Math.round(h.score * 100)}%)`).join(', ')}.` : 'No closely similar ideas.',
    ].filter(Boolean),
    items: [...similar.map((h) => ideaItem(s, h.item, `${Math.round(h.score * 100)}% similar`)), ...know.map((h) => ({ id: h.item.id, title: h.item.title, subtitle: `${h.item.id} · ${h.item.kind}`, to: `/knowledge/${h.item.id}` }))],
    citations: [ideaCite(s, i), ...similar.map((h) => ideaCite(s, h.item)), ...know.map((h) => knowCite(h.item))],
    followUps: ['What lessons learned apply to this idea?', 'Identify overlapping ideas', 'Summarize pending business decisions'],
    grounding: { records: 1 + similar.length + know.length, label: 'the idea, its evaluation and related records' },
  }
}

function executiveReport({ s }: SkillInput): SkillAnswer {
  const limited = !can(s.role, 'portfolio.viewEnterprise')
  const ideas = limited ? s.ideas.filter((i) => i.author === s.userName || i.contributors.some((c) => c.name === s.userName)) : s.ideas
  const submitted = ideas.filter((i) => i.status !== 'Draft' && i.status !== 'Withdrawn')
  const approved = submitted.filter((i) => APPROVED.includes(i.status))
  const potential = approved.reduce((n, i) => n + (i.potentialCr ?? 0), 0)
  const realised = approved.reduce((n, i) => n + (i.realizedCr ?? 0), 0)
  const stage = (st: IdeaStatus[]) => submitted.filter((i) => st.includes(i.status)).length
  const sub = { ...s, ideas }
  const advice = portfolioAdvice({ ideas: submitted, demands: s.demands, benefits: benefitRows(sub), advise: adviceFor(s) })
  const rows = benefitRows(sub).filter((b) => b.status !== 'Not started')
  const pending = submitted.filter((i) => i.status === 'ForDecision')
  const top = [...approved].sort((a, b) => (b.potentialCr ?? 0) - (a.potentialCr ?? 0)).slice(0, 5)
  const liveHubs = s.hubs.filter((h) => hubStatus(h) === 'Live')
  const sections = [
    { title: 'Headlines', lines: [`${submitted.length} ideas submitted; ${approved.length} approved (${formatPct(approved.length / Math.max(1, submitted.length), 1)} conversion).`, `Potential value ${cr(potential)} a year; ${cr(realised)} realised (${pct(realised / Math.max(0.01, potential))}).`, `${stage(['InImplementation'])} initiatives in implementation, ${stage(['Implemented'])} implemented.`, `${liveHubs.length} IdeaHubs live.`] },
    { title: 'Pipeline', lines: [`Submitted ${stage(['Submitted'])} · Shortlisted ${stage(['Shortlisted'])} · In evaluation ${stage(['InEvaluation'])} · For decision ${stage(['ForDecision', 'MoreInfoRequested'])} · Approved ${stage(['Accepted'])}.`, pending.length ? `${pending.length} decisions pending; highest net score ${pending.sort((a, b) => (b.netScore ?? 0) - (a.netScore ?? 0))[0].title} (${pending[0].netScore?.toFixed(1)}).` : 'No decisions pending.'] },
    { title: 'Top approved ideas by value', lines: top.map((i, n) => `${n + 1}. ${i.title} (${i.id}): ${cr(i.potentialCr ?? 0)} a year, ${IDEA_STATUS_LABEL[i.status].toLowerCase()}.`) },
    { title: 'Benefits realisation', lines: [`${rows.length} initiatives tracked: ${rows.filter((b) => b.status === 'Achieved').length} achieved, ${rows.filter((b) => b.status === 'On track').length} on track, ${rows.filter((b) => b.status === 'At risk').length} at risk, ${rows.filter((b) => b.status === 'Behind').length} behind.`, ...advice.highRisk.slice(0, 2).map((h) => `Watch: ${h.title}. ${h.detail}`)] },
    { title: 'Recommendations (AI, advisory)', lines: [...advice.quickWins.slice(0, 2).map((x) => `Quick win: ${x.title} (${x.metric}). ${x.action}.`), ...advice.strategic.slice(0, 1).map((x) => `Strategic investment: ${x.title} (${x.metric}). ${x.action}.`), ...advice.overlap.slice(0, 1).map((x) => `Overlap: ${x.title}. ${x.action}.`), ...advice.scaling.slice(0, 1).map((x) => `Scale: ${x.title}. ${x.action}.`), ...advice.resources.slice(0, 1).map((x) => `Capacity: ${x.title}. ${x.action}.`)] },
  ].filter((sec) => sec.lines.length)
  const markdown = [`# Executive innovation report`, `_${formatDate(APP_TODAY)} · prepared by the Original Idea Hub Copilot (simulated AI; figures from the Original Idea Hub records)_`, limited ? '_Limited to ideas you wrote or contribute to._' : '', ...sections.flatMap((sec) => [`## ${sec.title}`, ...sec.lines.map((l) => `- ${l}`)])].filter(Boolean).join('\n\n')
  const cited = [...top, ...pending.slice(0, 3)]
  return {
    intent: 'executive-report',
    text: `Executive innovation report for ${formatDate(APP_TODAY)}${limited ? ', limited to ideas you wrote or contribute to' : ''}. Figures come from the same records as the Innovation Portfolio.`,
    findings: [],
    sections,
    items: top.map((i) => ideaItem(s, i, `${cr(i.potentialCr ?? 0)} / yr`)),
    citations: cited.map((i) => ideaCite(s, i)),
    followUps: ['Summarize pending business decisions', 'Identify stalled evaluations', 'Recommend new innovation campaigns'],
    actions: canOpen(s.role, 'portfolio') ? [{ label: 'Open the Innovation Portfolio', to: '/portfolio' }] : undefined,
    markdown,
    grounding: { records: submitted.length + s.demands.length, label: 'ideas, demands, decisions and benefit records' },
  }
}

async function fallback({ question, s, retrieve }: SkillInput): Promise<SkillAnswer> {
  const chunks = await retrieve(question, ['idea', 'knowledge'], 8)
  const good = chunks.filter((c) => c.score >= 0.12)
  return {
    intent: 'search',
    text: good.length ? `Here is what I found for “${question}”.` : `I couldn’t find records that match “${question}”.`,
    findings: good.length ? [`${good.filter((c) => c.kind === 'idea').length} ideas and ${good.filter((c) => c.kind === 'knowledge').length} knowledge items match, ranked by meaning rather than exact words.`] : ['Try one of the questions below, or name a function, technology or problem.'],
    items: good.map((c) => ({ id: c.id, title: c.title, subtitle: `${c.id} · ${c.kind === 'idea' ? 'Idea' : 'Knowledge'}${c.matched.length ? ` · ${c.matched.slice(0, 2).join(', ')}` : ''}`, to: c.to, metric: `${Math.round(c.score * 100)}% match` })),
    citations: good.map((c) => ({ kind: c.kind, id: c.id, title: c.title, to: c.to })),
    followUps: ['Show the five highest-value ideas', 'Summarize pending business decisions', 'Identify stalled evaluations', 'Prepare an executive innovation report'],
    grounding: { records: s.ideaIndex.size + s.knowledgeIndex.size, label: 'ideas and knowledge items searched semantically' },
  }
}

/* ---------- Routing ---------- */

export const SKILLS: { id: string; test: (q: string, ctx: AiContext) => boolean; run: (x: SkillInput) => SkillAnswer | Promise<SkillAnswer> | undefined }[] = [
  { id: 'executive-report', test: (q) => /executive|board (pack|report)|innovation report|portfolio report|monthly report/.test(q), run: executiveReport },
  { id: 'idea-summary', test: (q, c) => c.entity?.kind === 'idea' && /\b(this|summar|brief me|explain)\b/.test(q) && !/lesson|similar|overlap/.test(q), run: ideaSummary },
  { id: 'pending-decisions', test: (q) => /pending|awaiting|waiting for (a )?decision|for decision|business decision|approval/.test(q), run: pendingDecisions },
  { id: 'stalled-evaluations', test: (q) => /stall|stuck|overdue|late evaluation|slow evaluation|delayed evaluation/.test(q), run: stalledEvaluations },
  { id: 'overlaps', test: (q, c) => /overlap|duplicate|merge|same problem/.test(q) || (/similar ideas/.test(q) && c.entity?.kind !== 'idea'), run: overlaps },
  { id: 'similar', test: (q, c) => c.entity?.kind === 'idea' && /similar|like this|related ideas/.test(q), run: ideaSummary },
  { id: 'recommend-campaigns', test: (q) => /(recommend|suggest|propose|new|next).*(campaign|ideahub|challenge)/.test(q), run: recommendCampaigns },
  { id: 'top-value', test: (q) => /(highest|most|top|biggest|largest)[\s-]*(\w+\s)?(value|valuable)|top \w+ ideas|best ideas by value/.test(q), run: topValue },
  { id: 'quick-wins', test: (q) => /quick win|low.hanging/.test(q), run: quickWins },
  { id: 'benefits', test: (q) => /benefit|realis|realiz|behind plan|behind on|value delivered/.test(q), run: benefits },
  { id: 'voting', test: (q) => /open for voting|voting|to vote/.test(q), run: voting },
  { id: 'knowledge', test: (q, c) => /lesson|best practice|playbook|trend|business case|completed initiative|rejected idea|historical|knowledge|case stud/.test(q) || (c.entity?.kind === 'knowledge' && /this/.test(q)), run: knowledge },
  { id: 'find-ideas', test: (q) => /\bideas?\b/.test(q) || /^(find|search|show|list)\b/.test(q), run: findIdeas },
]

export async function runSkills(input: Omit<SkillInput, 'q'>): Promise<SkillAnswer> {
  const q = input.question.toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '')
  const x = { ...input, q }
  // "What lessons learned apply to this idea?" uses the idea as the topic.
  if (input.context.entity?.kind === 'idea' && /lesson|best practice|knowledge/.test(q)) {
    const i = input.s.ideas.find((y) => y.id === input.context.entity!.id)
    if (i) return knowledge({ ...x, q: `lessons learned on ${i.title.toLowerCase()} ${i.problem.toLowerCase()}`.slice(0, 160), question: i.title })
  }
  for (const skill of SKILLS) {
    if (!skill.test(q, input.context)) continue
    const out = await skill.run(x)
    if (out) return out
  }
  return fallback(x)
}

/** For the help text: what the Copilot can do. */
export const CAPABILITIES = ['find ideas on any topic', 'rank ideas by value', 'spot overlapping ideas', 'summarise pending decisions', 'recommend campaigns', 'find stalled evaluations', 'track benefits', 'search lessons learned and trends', 'prepare an executive report']

