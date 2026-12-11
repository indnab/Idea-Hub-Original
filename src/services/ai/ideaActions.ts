import { AUTHORED_KNOWLEDGE } from '../../mock/knowledge'
import type { Alternative, Assumption, ChatBlock, ImpactEstimate, IdeaRecord, Improvement } from '../../domain/idea'
import { FIELD_LABEL } from '../../domain/idea'
import { FUNCTION_NAME } from '../../mock/catalog'
import { ACTION_LABEL, domainOf, rankSolutions, savingRange, toSimilar, type ActionId } from './ideaAssistant'
import type { ProblemDomain, SolutionPattern } from './ideaKnowledge'
import { mostSimilar } from './similarity'

/**
 * The six contextual AI actions (spec AI-05 to AI-10). Each reads the current idea, so results
 * change as the idea changes: an idea without numbers gets "add a baseline" suggestions, an idea
 * that names its spend gets an estimate built on that spend, and so on.
 */

export interface ActionResult {
  blocks: ChatBlock[]
  chips?: string[]
}

/** Knowledge Hub items the builder can point to (same ids and titles as the Knowledge Hub). */
const KNOWLEDGE = AUTHORED_KNOWLEDGE.map((k) => ({ id: k.id, title: k.title, kind: k.kind, keywords: k.tags }))

function hasNumber(s: string) {
  return /\d/.test(s)
}

function solutionOf(idea: IdeaRecord, d: ProblemDomain): SolutionPattern | undefined {
  return d.solutions.find((s) => s.id === idea.assistant.solutionId) ?? rankSolutions(d, idea, idea.assistant)[0]
}

const num = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/0$/, ''))

/** "₹2.4–4.4" (the caller adds the unit). */
function crRange(lo: number, hi: number) {
  return `₹${num(lo)}–${num(hi)}`
}

/* ---------- 1. Improve My Idea ---------- */
export function improve(idea: IdeaRecord): ActionResult {
  const d = domainOf(idea)
  const sol = solutionOf(idea, d)
  const st = idea.assistant
  const items: Improvement[] = []
  const add = (field: Improvement['field'], reason: string, before: string, after: string) => {
    if (after && after !== before) items.push({ id: `imp-${field}-${items.length}`, field, reason, before, after })
  }

  const title = idea.title.trim()
  if (title.length > 70 || title.split(/\s+/).length < 4 || /^(idea|new idea|reduce|improve)\b/i.test(title)) {
    const noun = sol ? sol.titleNoun.charAt(0).toUpperCase() + sol.titleNoun.slice(1) : title
    add('title', title.length > 70 ? 'Shorter titles are easier to scan in voting lists.' : 'Lead with the solution so voters see what is new.', title, `${noun} to ${d.outcome}`.slice(0, 70))
  }
  if (!hasNumber(idea.problem)) {
    const base = st.spendCr ?? d.baselineCr
    add('problem', 'Quantify the problem so evaluators can judge its size.', idea.problem, `${idea.problem.trim()} The ${d.baselineLabel} involved is about ₹${base} Cr a year${st.spendCr ? '' : ' (benchmark; please confirm)'}.`)
  }
  if (idea.solution && !/pilot|phase|first|start with/i.test(idea.solution)) {
    add('solution', 'A pilot makes the idea easier to approve and lowers risk.', idea.solution, `${idea.solution.trim()} Start with a 10-week pilot in one area, with a baseline and clear success criteria, before scaling.`)
  }
  if (idea.benefits.length && !idea.benefits.some(hasNumber) && sol) {
    const [lo, hi] = savingRange(d, sol, st)
    add('benefits', 'Put a number on at least one benefit.', idea.benefits.join('; '), [`${idea.benefits[0]}: about ${crRange(lo, hi)} Cr a year`, ...idea.benefits.slice(1)].join('; '))
  }
  const vague = idea.metrics.filter((m) => !hasNumber(m.target))
  if (vague.length || idea.metrics.length < 2) {
    const proposed = sol?.metrics ?? []
    const merged = [...idea.metrics.filter((m) => hasNumber(m.target)).map((m) => `${m.name}: ${m.target}`), ...proposed.filter((p) => !idea.metrics.some((m) => m.name === p.name)).map((m) => `${m.name}: ${m.target}`)].slice(0, 4)
    add('metrics', vague.length ? `${vague.length} metric${vague.length > 1 ? 's have' : ' has'} no numeric target.` : 'Two or more metrics give a balanced view of success.', idea.metrics.map((m) => `${m.name}: ${m.target}`).join('; ') || '(none)', merged.join('; '))
  }
  if (idea.solution && !/owner|own(ed)? by|sponsor|accountab/i.test(idea.solution)) {
    const fn = idea.fn ? FUNCTION_NAME[idea.fn] : FUNCTION_NAME[d.fn]
    add('solution', 'Name an owner: ideas with a clear owner are accepted more often.', idea.solution, `${idea.solution.trim()} Owned by the ${fn} team, with IT and finance support.`)
  }
  if (title.length > 55 && sol && !items.some((i) => i.field === 'title')) {
    add('title', 'Titles under 55 characters show in full on voting cards.', title, (sol.titleNoun.charAt(0).toUpperCase() + sol.titleNoun.slice(1) + (st.segment ? ` for ${st.segment.split(' ')[0]} ${st.segment.split(' ')[1] ?? ''}`.trimEnd() : '')).slice(0, 55))
  }
  if (d.id === 'logistics' || d.id === 'energy') {
    if (!idea.benefits.some((b) => /emission|carbon|co2/i.test(b))) add('benefits', 'Add the sustainability benefit: it scores on Strategic Fit.', idea.benefits.join('; '), [...idea.benefits, 'Lower CO2 emissions from fewer truck kilometres or less energy'].join('; '))
  }
  if (!idea.rootCause.trim() && d.rootCauses[0]) add('rootCause', 'Evaluators look for a clear cause behind the problem.', '(empty)', d.rootCauses[0].text)
  if (idea.considerations.length < 2 && sol) add('considerations', 'Naming implementation risks builds credibility.', idea.considerations.join('; ') || '(none)', sol.considerations.join('; '))
  if (!idea.challenges.length) add('challenges', 'Describe what makes the problem hard today.', '(none)', d.challenges.slice(0, 3).join('; '))

  if (!items.length) {
    return { blocks: [{ kind: 'text', text: 'Your idea is already in good shape: it is specific, quantified and has a pilot. One last step would be to challenge your assumptions before submitting.' }], chips: [ACTION_LABEL.assumptions, ACTION_LABEL.summary] }
  }
  return {
    blocks: [
      { kind: 'text', text: `I found ${items.length} way${items.length > 1 ? 's' : ''} to strengthen the idea. Apply the ones you agree with; nothing changes until you do.` },
      { kind: 'improve', items },
    ],
    chips: [ACTION_LABEL.impact, ACTION_LABEL.assumptions],
  }
}

/* ---------- 2. Research Similar Ideas ---------- */
export function researchSimilar(idea: IdeaRecord, all: IdeaRecord[]): ActionResult {
  const similar = toSimilar(mostSimilar(idea, all, 4))
  const text = `${idea.title} ${idea.problem} ${idea.solution}`.toLowerCase()
  const knowledge = KNOWLEDGE.map((k) => ({ k, s: k.keywords.filter((w) => text.includes(w)).length }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map(({ k }) => ({ id: k.id, title: k.title, kind: k.kind }))
  const top = similar[0]
  const lead = !similar.length
    ? 'I did not find closely similar ideas, so this looks new. Here is related knowledge you can build on.'
    : top.similarity >= 0.8
      ? `“${top.title}” is very close to yours (${Math.round(top.similarity * 100)}% match). Before you submit, link it as related or confirm yours is different.`
      : `I found ${similar.length} related idea${similar.length > 1 ? 's' : ''}. None is a duplicate, but they are worth reading.`
  return { blocks: [{ kind: 'text', text: lead }, { kind: 'similar', items: similar, knowledge }], chips: [ACTION_LABEL.alternatives, ACTION_LABEL.improve] }
}

/* ---------- 3. Generate Alternatives ---------- */
export function alternatives(idea: IdeaRecord): ActionResult {
  const d = domainOf(idea)
  const st = idea.assistant
  const current = solutionOf(idea, d)
  const others = rankSolutions(d, idea, st).filter((s) => s.id !== current?.id)
  const items: Alternative[] = others.slice(0, 2).map((s) => {
    const [lo, hi] = savingRange(d, s, st)
    return {
      id: s.id,
      title: s.title,
      summary: `${s.summary.replaceAll('{scope}', st.scope || 'the operation').replaceAll('{segment}', st.segment ?? st.scope ?? 'the operation')} Estimated saving: ${crRange(lo, hi)} Cr a year.`,
      pros: s.pros,
      cons: s.cons,
      effort: s.effort,
      savingPct: s.savingPct,
    }
  })
  // Always offer a "do less" option: fix the process before adding technology.
  const base = st.spendCr ?? d.baselineCr
  items.push({
    id: 'quick-win',
    title: 'Process quick win without new technology',
    summary: `Standardise the current way of working in ${st.scope || 'the operation'} (daily planning rules, a weekly review of the worst cases and clear ownership) before investing in tools. Estimated saving: ${crRange(base * 0.02, base * 0.04)} Cr a year.`,
    pros: ['Starts in weeks', 'Almost no cost', 'Builds the data for a bigger solution later'],
    cons: ['Smaller saving', 'Relies on discipline to last'],
    effort: 'Low',
    savingPct: [2, 4],
  })
  return {
    blocks: [{ kind: 'text', text: `Here are ${items.length} alternatives to “${current?.title ?? 'your current solution'}”, ranked by fit with your challenges. You can switch the solution or keep yours.` }, { kind: 'alternatives', items }],
    chips: [ACTION_LABEL.impact, ACTION_LABEL.assumptions],
  }
}

/* ---------- 4. Challenge My Assumptions ---------- */
export function challengeAssumptions(idea: IdeaRecord): ActionResult {
  const d = domainOf(idea)
  const st = idea.assistant
  const sol = solutionOf(idea, d)
  const items: Assumption[] = []
  if (st.spendCr !== undefined) {
    items.push({ id: 'as-baseline', assumption: `The ₹${st.spendCr} Cr ${d.baselineLabel} is the right baseline`, challenge: 'Does the figure include all plants and all cost lines (for example detention, expedites and handling)?', evidence: 'Baselines usually change by 10–20% once finance validates them.', test: 'Ask finance for the last 12 months by cost line and plant.' })
  } else {
    items.push({ id: 'as-baseline', assumption: `${d.subject.charAt(0).toUpperCase() + d.subject.slice(1)} is large enough to justify the investment`, challenge: `You haven't given a figure. Is the ${d.baselineLabel} really around the ₹${d.baselineCr} Cr benchmark?`, evidence: 'Ideas with a validated baseline are twice as likely to be accepted.', test: 'Get the actual figure from finance before submitting.' })
  }
  for (const a of sol?.assumptions ?? []) items.push({ id: `as-${items.length}`, ...a })
  if (idea.metrics.some((m) => /-\d{2,}%|≥ 9\d/.test(m.target))) {
    items.push({ id: 'as-targets', assumption: 'The targets are achievable in the time frame', challenge: 'Several targets are above typical benchmark results. What makes this case better than average?', evidence: `Benchmarks for this kind of solution: ${sol?.savingPct.join('–') ?? '5–10'}% saving.`, test: 'Agree the targets with the business owner before the pilot.' })
  }
  if (/all plants|enterprise|everywhere|across/i.test(`${idea.solution} ${st.scope}`)) {
    items.push({ id: 'as-scale', assumption: 'One approach fits every site', challenge: 'Do all sites have the same processes, systems and volumes?', evidence: 'Roll-outs went fastest when the pilot site was typical, not the best one.', test: 'Compare the top 3 sites on volume, systems and process maturity.' })
  }
  return {
    blocks: [{ kind: 'text', text: `Playing devil's advocate: your idea relies on ${items.length} assumption${items.length > 1 ? 's' : ''}. Add the ones you want to validate to the implementation considerations.` }, { kind: 'assumptions', items: items.slice(0, 5) }],
    chips: [ACTION_LABEL.impact, ACTION_LABEL.summary],
  }
}

/* ---------- 5. Estimate Business Impact ---------- */
export function estimateImpact(idea: IdeaRecord): ImpactEstimate {
  const d = domainOf(idea)
  const st = idea.assistant
  const sol = solutionOf(idea, d)
  const baselineCr = st.spendCr ?? d.baselineCr
  const pct: [number, number] = sol?.savingPct ?? [5, 10]
  const lowCr = Math.round(((baselineCr * pct[0]) / 100) * 100) / 100
  const highCr = Math.round(((baselineCr * pct[1]) / 100) * 100) / 100
  const [costLowCr, costHighCr] = sol?.costCr ?? [0.2, 0.6]
  const payback = (cost: number, saving: number) => Math.max(1, Math.round((cost / Math.max(saving, 0.01)) * 12))
  const evidence = (st.spendCr !== undefined ? 1 : 0) + (idea.challenges.length >= 2 ? 1 : 0) + (idea.rootCause ? 1 : 0) + (d.id !== 'generic' ? 1 : 0)
  return {
    lowCr,
    highCr,
    costLowCr,
    costHighCr,
    paybackMonths: [payback(costLowCr, highCr), payback(costHighCr, lowCr)],
    confidence: evidence >= 4 ? 'High' : evidence >= 2 ? 'Medium' : 'Low',
    baselineCr,
    baselineSource: st.spendCr !== undefined ? 'you' : 'benchmark',
    savingPct: pct,
    method: `${pct[0]}–${pct[1]}% saving (benchmark for ${sol?.title.toLowerCase() ?? 'similar initiatives'}) applied to a ₹${baselineCr} Cr ${d.baselineLabel}${st.spendCr !== undefined ? ' you provided' : ' benchmark'}. One-off cost from comparable implementations.`,
    kpis: idea.metrics.length ? idea.metrics.map((m) => `${m.name}: ${m.target}`) : (sol?.metrics ?? []).map((m) => `${m.name}: ${m.target}`),
  }
}

export function impactResult(idea: IdeaRecord): ActionResult {
  const e = estimateImpact(idea)
  const note =
    e.confidence === 'High'
      ? 'Confidence is high: the estimate uses your own figures and a well-understood solution.'
      : e.baselineSource === 'benchmark'
        ? 'Confidence is limited because the baseline is a benchmark. Give your actual spend to sharpen it.'
        : 'Confidence is medium. Adding challenges and a root cause would sharpen it.'
  return { blocks: [{ kind: 'text', text: `Here is my estimate. ${note}` }, { kind: 'impact', estimate: e }], chips: [ACTION_LABEL.summary, ACTION_LABEL.assumptions] }
}

/* ---------- 6. Generate Executive Summary ---------- */
export function executiveSummary(idea: IdeaRecord): string {
  const d = domainOf(idea)
  const e = idea.impact ?? estimateImpact(idea)
  const fn = idea.fn ? FUNCTION_NAME[idea.fn] : FUNCTION_NAME[d.fn]
  const lines = [
    `${idea.title || 'Untitled idea'}`,
    '',
    `The problem: ${idea.problem || '—'}`,
    idea.rootCause ? `Why it happens: ${idea.rootCause}` : '',
    `The idea: ${idea.solution || '—'}`,
    `Value: ${crRange(e.lowCr, e.highCr)} Cr a year for a one-off cost of ${crRange(e.costLowCr, e.costHighCr)} Cr; payback in ${e.paybackMonths[0]}–${e.paybackMonths[1]} months (${e.confidence.toLowerCase()} confidence).`,
    idea.metrics.length ? `We will measure: ${idea.metrics.slice(0, 3).map((m) => `${m.name.toLowerCase()} (${m.target})`).join('; ')}.` : '',
    idea.considerations.length ? `What it takes: ${idea.considerations.slice(0, 3).join('; ').toLowerCase()}.` : '',
    `Ask: approval for a pilot in ${idea.assistant.scope || fn.toLowerCase()}, sponsored by ${fn}.`,
  ]
  return lines.filter((l, i) => l || i === 1).join('\n')
}

export function summaryResult(idea: IdeaRecord): ActionResult {
  return { blocks: [{ kind: 'text', text: "Here is a one-page pitch for reviewers. Save it to the idea and edit it in Enrich and Analyze." }, { kind: 'summary', text: executiveSummary(idea) }], chips: [ACTION_LABEL.improve] }
}

export function runAction(action: ActionId, idea: IdeaRecord, all: IdeaRecord[]): ActionResult {
  switch (action) {
    case 'improve':
      return improve(idea)
    case 'similar':
      return researchSimilar(idea, all)
    case 'alternatives':
      return alternatives(idea)
    case 'assumptions':
      return challengeAssumptions(idea)
    case 'impact':
      return impactResult(idea)
    case 'summary':
      return summaryResult(idea)
  }
}

export { FIELD_LABEL }
