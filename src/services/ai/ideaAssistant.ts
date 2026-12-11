import type { AssistantStage, AssistantState, ChatBlock, ChatMessage, IdeaContent, IdeaField, IdeaRecord, SimilarIdea } from '../../domain/idea'
import { hubStatus } from '../../domain/ideahub'
import type { IdeaHub } from '../../domain/types'
import { FUNCTION_NAME } from '../../mock/catalog'
import { DOMAINS, DOMAIN_BY_ID, GENERIC_DOMAIN, type ProblemDomain, type SolutionPattern } from './ideaKnowledge'
import { mostSimilar } from './similarity'

/**
 * Simulated Idea Assistant (spec AI-03). A small conversation engine, not canned text:
 *   - it extracts the problem domain, scope, spend, segment and challenges from what the user types
 *   - it reasons over a knowledge base (ideaKnowledge.ts) to propose a root cause and solutions
 *   - it drafts the ten structured fields from the user's own words and numbers
 *   - it never overwrites a field the user has edited
 * Replies are deterministic for the same conversation, so demos are repeatable.
 */

export type ActionId = 'improve' | 'similar' | 'alternatives' | 'assumptions' | 'impact' | 'summary'

export const ACTION_LABEL: Record<ActionId, string> = {
  improve: 'Improve My Idea',
  similar: 'Research Similar Ideas',
  alternatives: 'Generate Alternatives',
  assumptions: 'Challenge My Assumptions',
  impact: 'Estimate Business Impact',
  summary: 'Generate Executive Summary',
}

export interface AssistantContext {
  hubs: IdeaHub[]
  ideas: IdeaRecord[]
  /** IdeaHub ids the user may submit to. */
  openHubIds: string[]
}

export interface AssistantTurn {
  message: ChatMessage
  patch: Partial<IdeaRecord>
  /** Set when the user asked for one of the AI actions. */
  action?: ActionId
}

export const OPENING_QUESTION = 'What problem or opportunity would you like to solve?'

let msgSeq = 0
export function msgId(): string {
  msgSeq += 1
  return `m-${Date.now().toString(36)}-${msgSeq}`
}

export function openingMessage(hub?: IdeaHub): ChatMessage {
  const intro = hub
    ? `Hi! I'll help you shape an idea for “${hub.title}”. I'll ask a few questions and draft the idea as we go. You can edit everything.`
    : "Hi! I'll help you shape your idea. I'll ask a few questions and draft a structured idea as we go. You can edit everything, and nothing is submitted without you."
  return {
    id: msgId(),
    from: 'ai',
    blocks: [
      { kind: 'text', text: intro },
      { kind: 'text', text: OPENING_QUESTION },
    ],
    chips: ['I want to reduce logistics costs in our manufacturing supply chain.', 'Our plants waste energy and we want to cut emissions', 'Customers wait too long for support', 'Too many defects reach final inspection'],
  }
}

/* ---------- Text understanding ---------- */

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const lc = (s: string) => s.toLowerCase()
const clean = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')

function countHits(text: string, words: string[]): number {
  const t = ` ${lc(text)} `
  return words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0)
}

export function detectDomain(text: string): ProblemDomain {
  let best = GENERIC_DOMAIN
  let score = 0
  for (const d of DOMAINS) {
    const s = countHits(text, d.keywords)
    if (s > score) {
      best = d
      score = s
    }
  }
  return best
}

/** "in our manufacturing supply chain" → "our manufacturing supply chain". */
export function extractScope(text: string): string {
  const m = text.match(/\b(?:in|across|for|at|within|throughout)\s+((?:our|the|my|all)\s+[a-z0-9&\-\s]+?)(?=$|[,.;!?]|\s+(?:by|so|to|because|which|that|and then|using|with)\b)/i)
  return m ? clean(m[1]).toLowerCase() : ''
}

/** ₹ crore from "₹40 Cr", "40 crore", "400 lakh", "4 billion". */
export function parseSpend(text: string): number | undefined {
  const t = text.replace(/,/g, '')
  const cr = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:cr\b|crores?\b)/i)
  if (cr) return Number(cr[1])
  const lakh = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?)\b/i)
  if (lakh) return Number(lakh[1]) / 100
  const bn = t.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(?:bn|billion)\b/i)
  if (bn) return Number(bn[1]) * 100
  return undefined
}

function detectSegment(d: ProblemDomain, text: string): string | undefined {
  return d.segments.find((s) => countHits(text, s.cues) > 0)?.label
}

const NOT_SURE = /\b(not sure|don'?t know|no idea|unsure|skip|no figure|not certain)\b/i
const YES = /^(yes|yep|yeah|correct|right|exactly|that'?s (it|right)|spot on|agree)/i
const NO = /^(no\b|nope|not really|something else|it'?s something else)/i
const PARTLY = /^(partly|partially|sort of|kind of|somewhat)/i
const DONE = /^(looks good|looks complete|good|fine|ok(ay)?|move on|next|continue|that'?s all|nothing|all good|perfect|great)/i

/** Splits "a, b and c" into items; maps known chip text to the domain's wording. */
function splitList(text: string): string[] {
  return text
    .split(/\n|;|,|\band also\b|\balso\b|\band\b(?=\s+\w+\s+\w+)/i)
    .map((s) => clean(s.replace(/^[-•*]\s*/, '')))
    .filter((s) => s.length > 3)
    .map(cap)
}

function fmtCr(n: number): string {
  return n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/0$/, '')
}

export function savingRange(d: ProblemDomain, s: SolutionPattern, st: AssistantState): [number, number] {
  const base = st.spendCr ?? d.baselineCr
  return [(base * s.savingPct[0]) / 100, (base * s.savingPct[1]) / 100]
}

/** Ranks the domain's solution patterns against everything the user has said. */
export function rankSolutions(d: ProblemDomain, idea: Pick<IdeaContent, 'challenges' | 'rootCause' | 'problem'>, st: AssistantState): SolutionPattern[] {
  const text = `${idea.challenges.join(' ')} ${idea.rootCause} ${idea.problem} ${st.segment ?? ''}`
  return [...d.solutions].map((s, i) => ({ s, score: countHits(text, s.cues) * 10 - i })).sort((a, b) => b.score - a.score).map((x) => x.s)
}

function scopeOf(st: AssistantState, d: ProblemDomain): string {
  return st.scope || `our ${lc(FUNCTION_NAME[d.fn])} operations`
}

function shortScope(st: AssistantState, d: ProblemDomain): string {
  return scopeOf(st, d).replace(/^(our|my)\s+/, 'the ')
}

function composeProblem(d: ProblemDomain, st: AssistantState, challenges: string[], goal: string): string {
  const scope = scopeOf(st, d)
  const parts: string[] = []
  if (d.id === 'generic') parts.push(`${cap(goal)} is a recurring challenge in ${scope}.`)
  else if (st.spendCr !== undefined) parts.push(`The ${d.baselineLabel} for ${scope} is about ₹${fmtCr(st.spendCr)} Cr a year${st.segment ? `, most of it on ${st.segment}` : ''}.`)
  else parts.push(`${cap(d.subject)} in ${scope} is higher than it should be${st.segment ? `, especially for ${st.segment}` : ''}.`)
  if (challenges.length) parts.push(`Today, ${challenges.slice(0, 3).map(lc).join('; ')}.`)
  if (d.id !== 'generic') parts.push(`We want to ${goal.replace(/^i want to\s+/i, '').replace(/^we want to\s+/i, '')}.`)
  return parts.join(' ')
}

function provisionalTitle(d: ProblemDomain, st: AssistantState): string {
  return `${cap(d.outcome)} in ${shortScope(st, d)}`
}

function solutionTitle(s: SolutionPattern, d: ProblemDomain, st: AssistantState): string {
  const where = st.segment ?? shortScope(st, d)
  return `${cap(s.titleNoun)} for ${where}`.slice(0, 120)
}

/** Fills {scope} and {segment} placeholders in knowledge-base text. */
function fill(text: string, d: ProblemDomain, st: AssistantState): string {
  return text.replaceAll('{scope}', scopeOf(st, d)).replaceAll('{segment}', st.segment ?? scopeOf(st, d))
}

function benefitsFor(d: ProblemDomain, s: SolutionPattern, st: AssistantState): string[] {
  const [lo, hi] = savingRange(d, s, st)
  return d.benefitTemplates.slice(0, 3).map((b) => b.replace('{saving}', `₹${fmtCr(lo)}–${fmtCr(hi)} Cr`))
}

function goalOf(idea: IdeaRecord): string {
  const firstUser = idea.conversation.find((m) => m.from === 'user')
  const t = firstUser?.blocks[0]?.kind === 'text' ? firstUser.blocks[0].text : ''
  return clean(t.replace(/^(i|we)\s+(want|would like|need|wish)\s+to\s+/i, '')) || 'solve this challenge'
}

/** Only fields the user hasn't edited may be changed by the AI. */
export function aiPatch(idea: IdeaRecord, patch: Partial<IdeaContent>): { patch: Partial<IdeaRecord>; fields: IdeaField[] } {
  const out: Partial<IdeaRecord> = {}
  const fields: IdeaField[] = []
  const origin = { ...idea.origin }
  for (const [k, v] of Object.entries(patch) as [keyof IdeaContent, IdeaContent[keyof IdeaContent]][]) {
    if (k === 'theme' || k === 'hubId') {
      ;(out as Record<string, unknown>)[k] = v
      continue
    }
    const f = k as IdeaField
    if (idea.origin[f] === 'edited') continue
    ;(out as Record<string, unknown>)[f] = v
    origin[f] = 'ai'
    fields.push(f)
  }
  if (fields.length) out.origin = origin
  return { patch: out, fields }
}

/* ---------- Conversation ---------- */

const ACKS = ['Thanks, that helps.', 'Got it.', 'That makes sense.', 'Understood.', 'Good, that gives me a clearer picture.']

interface Step {
  blocks: ChatBlock[]
  chips?: string[]
  content: Partial<IdeaContent>
  st: AssistantState
}

interface Ctx {
  idea: IdeaRecord
  d: ProblemDomain
  ctx: AssistantContext
}

function bestHub(c: Ctx): IdeaHub | undefined {
  const open = c.ctx.hubs.filter((h) => c.ctx.openHubIds.includes(h.id) && hubStatus(h) === 'Live')
  return open
    .map((h) => ({ h, s: (h.theme === c.d.theme ? 10 : 0) + (h.fn === (c.idea.fn || c.d.fn) ? 5 : 0) + h.participants / 1000 }))
    .sort((a, b) => b.s - a.s)[0]?.h
}

/** Question for a stage (and any content the AI drafts when it gets there). */
function askFor(stage: AssistantStage, c: Ctx, st: AssistantState, idea: IdeaRecord): Step {
  const d = c.d
  switch (stage) {
    case 'context':
      return { blocks: [{ kind: 'text', text: d.contextQuestion }], chips: d.contextChips, content: {}, st: { ...st, stage } }
    case 'challenges': {
      const chips = [...d.challenges.slice(0, 4), 'All of these']
      return { blocks: [{ kind: 'text', text: `What makes ${d.subject} hard to manage today? Pick the challenges that apply, or describe them in your own words.` }], chips, content: {}, st: { ...st, stage } }
    }
    case 'rootCause': {
      const text = `${idea.challenges.join(' ')} ${idea.problem}`
      const ranked = [...d.rootCauses].map((r, i) => ({ r, s: countHits(text, r.cues) * 10 - i })).sort((a, b) => b.s - a.s)
      const proposed = ranked[0].r.text
      return {
        blocks: [
          { kind: 'text', text: 'From what you describe, I think the root cause is:' },
          { kind: 'text', text: `“${proposed}”` },
          { kind: 'text', text: 'Does that match what you see?' },
        ],
        chips: ["Yes, that's the root cause", 'Partly, there is more to it', "No, it's something else"],
        content: {},
        st: { ...st, stage, proposedRootCause: proposed },
      }
    }
    case 'solution': {
      const ranked = rankSolutions(d, idea, st).slice(0, 2)
      const items = ranked.map((s) => {
        const [lo, hi] = savingRange(d, s, st)
        return { id: s.id, title: s.title, summary: fill(s.summary, d, st), pros: s.pros, cons: s.cons, effort: s.effort, savingPct: s.savingPct, _range: `₹${fmtCr(lo)}–${fmtCr(hi)} Cr a year` }
      })
      return {
        blocks: [
          {
            kind: 'text',
            text:
              ranked.length > 1
                ? `Here are two ways to tackle it, based on what has worked elsewhere. “${ranked[0].title}” fits best because it addresses ${lc(idea.rootCause || 'the root cause').replace(/\.$/, '')}.`
                : `Here is an approach that has worked elsewhere:`,
          },
          { kind: 'alternatives', items: items.map(({ _range, ...rest }) => ({ ...rest, summary: `${rest.summary} Estimated saving: ${_range}.` })) },
        ],
        chips: [...ranked.map((s) => `Go with ${s.title}`), 'I have my own solution in mind'],
        content: {},
        st: { ...st, stage, proposedSolutionId: ranked[0]?.id },
      }
    }
    case 'metrics':
      return {
        blocks: [{ kind: 'text', text: 'Would you like to change anything in the benefits or metrics?' }],
        chips: ['Looks good', 'Make the targets more ambitious', 'Add a benefit: lower emissions'],
        content: {},
        st: { ...st, stage },
      }
    case 'considerations': {
      const sol = d.solutions.find((s) => s.id === st.solutionId) ?? d.solutions[0]
      const considerations = sol ? sol.considerations.map((x) => fill(x, d, st)) : []
      return {
        blocks: [
          { kind: 'text', text: 'To make it implementable, these are the things to plan for:' },
          { kind: 'updates', fields: ['considerations'] },
          { kind: 'text', text: 'Is there anything that could make this hard, like budget, systems, people or timing?' },
        ],
        chips: ['IT integration will be the hardest part', 'We would need budget approval first', 'Looks complete'],
        content: { considerations },
        st: { ...st, stage },
      }
    }
    case 'hub': {
      const similar = mostSimilar(idea, c.ctx.ideas, 3)
      const simText = similar.length ? ` I also found ${similar.length} similar idea${similar.length > 1 ? 's' : ''} (closest: “${similar[0].idea.title}”, ${Math.round(similar[0].score * 100)}% match). Worth a look before you submit.` : ''
      if (idea.hubId) {
        const hub = c.ctx.hubs.find((h) => h.id === idea.hubId)
        return {
          blocks: [{ kind: 'text', text: `Your idea will go to “${hub?.title ?? idea.hubId}”.${simText}` }],
          chips: ['Sounds good', ...(similar.length ? ['Research similar ideas'] : [])],
          content: {},
          st: { ...st, stage, proposedHubId: idea.hubId },
        }
      }
      const hub = bestHub(c)
      if (!hub) {
        return { blocks: [{ kind: 'text', text: `There's no live IdeaHub that fits this theme right now. You can save the idea as a draft and submit it when one opens.${simText}` }], chips: ['Okay'], content: {}, st: { ...st, stage } }
      }
      return {
        blocks: [
          { kind: 'text', text: 'One more thing: where should the idea go?' },
          { kind: 'hub', hubId: hub.id, reason: `${hub.theme === d.theme ? 'Same theme' : 'Closest theme'}${hub.fn === (idea.fn || d.fn) ? ` and function (${FUNCTION_NAME[hub.fn as keyof typeof FUNCTION_NAME]})` : ''}; ${hub.participants} participants, open until ${hub.schedule.submissionEnd}.` },
          ...(simText ? [{ kind: 'text' as const, text: simText.trim() }] : []),
        ],
        chips: [`Submit to ${hub.title}`, "I'll choose an IdeaHub later", ...(similar.length ? ['Research similar ideas'] : [])],
        content: {},
        st: { ...st, stage, proposedHubId: hub.id },
      }
    }
    case 'done':
      return {
        blocks: [
          { kind: 'text', text: "That's all ten fields drafted. Review and edit them in Idea Details. Then use the AI actions to strengthen the idea before you submit:" },
        ],
        chips: [ACTION_LABEL.impact, ACTION_LABEL.assumptions, ACTION_LABEL.improve, ACTION_LABEL.summary],
        content: {},
        st: { ...st, stage },
      }
    default:
      return { blocks: [], content: {}, st: { ...st, stage } }
  }
}

const NEXT: Record<AssistantStage, AssistantStage> = {
  problem: 'context',
  context: 'challenges',
  challenges: 'rootCause',
  rootCause: 'solution',
  solution: 'metrics',
  benefits: 'metrics',
  metrics: 'considerations',
  considerations: 'hub',
  hub: 'done',
  done: 'done',
}

/** Detects a request for one of the six AI actions in free text. */
export function detectAction(text: string): ActionId | undefined {
  const t = lc(text)
  if (/improv|strengthen|make (it|my idea) better|polish/.test(t)) return 'improve'
  if (/similar|duplicate|already exist|research/.test(t)) return 'similar'
  if (/alternativ|other option|other way|instead/.test(t)) return 'alternatives'
  if (/assumption|devil|challenge my|what could go wrong|risk/.test(t)) return 'assumptions'
  if (/impact|roi|saving|business case|how much|value|payback/.test(t)) return 'impact'
  if (/summar|pitch|one-pager|one pager|executive/.test(t)) return 'summary'
  return undefined
}

function scaleTargets(target: string): string {
  return target.replace(/(\d+(?:\.\d+)?)/, (m) => {
    const n = Number(m)
    // "≥ 85%" style ceilings stay below 100.
    const scaled = target.includes('%') && n > 50 ? Math.min(98, Math.round(n + (100 - n) * 0.35)) : Math.round(n * 1.5 * 10) / 10
    return String(scaled)
  })
}

/** Main entry: the assistant's reply to one user message. */
export function respondTo(idea: IdeaRecord, text: string, ctx: AssistantContext): AssistantTurn {
  const input = text.trim()
  let st: AssistantState = { ...idea.assistant, turn: idea.assistant.turn + 1 }
  const d = st.domainId ? DOMAIN_BY_ID[st.domainId] : detectDomain(input)
  const c: Ctx = { idea, d, ctx }
  const said: ChatBlock[] = []
  let content: Partial<IdeaContent> = {}
  let next: AssistantStage | null = null
  let chips: string[] | undefined
  const ack = ACKS[st.turn % ACKS.length]
  const skip = NOT_SURE.test(input) && /^(skip|next)\b/i.test(input)

  // Requests for an AI action work at any point once there is something to work on.
  // Mid-conversation only an explicit action name triggers it, so "supplier risk" stays an answer.
  const named = (Object.keys(ACTION_LABEL) as ActionId[]).find((a) => lc(input).startsWith(lc(ACTION_LABEL[a])) || lc(input) === 'research similar ideas')
  const action = st.stage === 'done' ? (named ?? detectAction(input)) : named
  if (action && idea.problem) {
    return { message: { id: msgId(), from: 'ai', blocks: [] }, patch: {}, action }
  }

  switch (st.stage) {
    case 'problem': {
      if (input.split(/\s+/).length < 4) {
        return {
          message: { id: msgId(), from: 'ai', blocks: [{ kind: 'text', text: "Could you say a bit more? What's happening today, and what would you like to change?" }], chips: openingMessage().chips },
          patch: { assistant: st },
        }
      }
      const dom = detectDomain(input)
      const scope = extractScope(input)
      const spendCr = parseSpend(input)
      st = { ...st, domainId: dom.id, scope, spendCr, segment: detectSegment(dom, input) }
      c.d = dom
      const goal = clean(input.replace(/^(i|we)\s+(want|would like|need|wish)\s+to\s+/i, ''))
      content = { problem: composeProblem(dom, st, [], goal), title: provisionalTitle(dom, st), fn: dom.fn, category: dom.category, theme: dom.theme }
      said.push({
        kind: 'text',
        text:
          dom.id === 'generic'
            ? `${ack} You want to ${lc(goal)}. I've started a draft from what you said.`
            : `${ack} You want to ${lc(goal)}${scope ? '' : ''}. ${cap(dom.subject)} is one of the most common areas for savings. I've started the draft and set the function to ${FUNCTION_NAME[dom.fn]} and the category to ${dom.category}.`,
      })
      // If the opening message already gave numbers and a segment, skip the sizing question.
      next = spendCr !== undefined && st.segment ? 'challenges' : 'context'
      break
    }
    case 'context': {
      const spendCr = parseSpend(input)
      const segment = detectSegment(d, input) ?? st.segment
      st = { ...st, spendCr: spendCr ?? st.spendCr, segment }
      const goal = goalOf(idea)
      content = { problem: composeProblem(d, st, idea.challenges, goal), title: provisionalTitle(d, st) }
      if (spendCr !== undefined) {
        const typical = d.solutions[0]?.savingPct[0] ?? 5
        said.push({ kind: 'text', text: `${ack} ₹${fmtCr(spendCr)} Cr a year is a sizeable base: even a ${typical}% saving is ₹${fmtCr((spendCr * typical) / 100)} Cr a year.${segment ? ` I'll focus on ${segment}.` : ''}` })
      } else if (NOT_SURE.test(input)) {
        said.push({ kind: 'text', text: `No problem. I'll use a typical ${d.baselineLabel} of ₹${d.baselineCr} Cr for estimates; you can correct it later.${segment ? ` I'll focus on ${segment}.` : ''}` })
      } else {
        said.push({ kind: 'text', text: `${ack}${segment ? ` I'll focus on ${segment}.` : ''} I've updated the problem statement.` })
      }
      said.push({ kind: 'updates', fields: ['problem'] })
      next = 'challenges'
      break
    }
    case 'challenges': {
      let items = /all of (these|the above)|all of them/i.test(input) ? d.challenges.slice(0, 4) : splitList(input)
      if (!items.length) items = [cap(clean(input))]
      const challenges = Array.from(new Set([...idea.challenges, ...items]))
      content = { challenges, problem: composeProblem(d, st, challenges, goalOf(idea)) }
      said.push({ kind: 'text', text: `${ack} I've recorded ${challenges.length} challenge${challenges.length > 1 ? 's' : ''} and folded them into the problem statement.` })
      said.push({ kind: 'updates', fields: ['challenges', 'problem'] })
      next = 'rootCause'
      break
    }
    case 'rootCause': {
      const proposed = st.proposedRootCause ?? ''
      if (YES.test(input)) {
        content = { rootCause: proposed }
        said.push({ kind: 'text', text: 'Great, I have added it as the root cause.' })
      } else if (PARTLY.test(input) && input.length < 40) {
        return { message: { id: msgId(), from: 'ai', blocks: [{ kind: 'text', text: 'What else contributes to it?' }] }, patch: { assistant: { ...st, stage: 'rootCause', proposedRootCause: `${proposed} ||partly` } } }
      } else if (NO.test(input) && input.length < 40) {
        return { message: { id: msgId(), from: 'ai', blocks: [{ kind: 'text', text: 'What do you think the main cause is?' }] }, patch: { assistant: { ...st, stage: 'rootCause', proposedRootCause: '||own' } } }
      } else if (proposed.endsWith('||partly')) {
        content = { rootCause: `${proposed.replace(' ||partly', '')} ${cap(clean(input))}.` }
        said.push({ kind: 'text', text: "Good point. I've combined both into the root cause." })
      } else {
        content = { rootCause: `${cap(clean(input))}.` }
        said.push({ kind: 'text', text: `${ack} I've used your explanation as the root cause.` })
      }
      said.push({ kind: 'updates', fields: ['rootCause'] })
      next = 'solution'
      break
    }
    case 'solution': {
      const chosen = d.solutions.find((s) => lc(input).includes(lc(s.title)))
      if (!chosen && /own solution|my own|own idea/i.test(input) && input.length < 45) {
        return { message: { id: msgId(), from: 'ai', blocks: [{ kind: 'text', text: 'Great, describe your solution in a sentence or two and I will build on it.' }] }, patch: { assistant: { ...st, stage: 'solution' } } }
      }
      let sol: SolutionPattern | undefined = chosen
      let solutionText: string
      if (chosen) {
        solutionText = fill(chosen.summary, d, st)
      } else {
        // The user's own solution: keep their words, add structure, and match a pattern for estimates.
        sol = rankSolutions(d, { challenges: idea.challenges, rootCause: `${idea.rootCause} ${input}`, problem: input }, st)[0]
        solutionText = `${cap(clean(input))}. Pilot it first in ${shortScope(st, d)}, measure the results against a baseline, then scale.`
      }
      st = { ...st, solutionId: sol?.id }
      const metrics = (sol?.metrics ?? []).map((m, i) => ({ id: `im-${st.turn}-${i}`, ...m }))
      content = { solution: solutionText, benefits: sol ? benefitsFor(d, sol, st) : idea.benefits, metrics, ...(sol ? { title: solutionTitle(sol, d, st) } : {}) }
      const base = st.spendCr !== undefined ? `your ₹${fmtCr(st.spendCr)} Cr figure` : `a typical ₹${d.baselineCr} Cr ${d.baselineLabel}`
      said.push({
        kind: 'text',
        text: chosen
          ? `Good choice. I've written up the solution and drafted the expected benefits and success metrics. Savings are estimated from ${base} and benchmark results of ${sol?.savingPct[0]}–${sol?.savingPct[1]}%.`
          : `I like it. I've kept your wording, added a pilot step and drafted benefits and metrics. For estimates I've compared it with “${sol?.title ?? 'similar initiatives'}”.`,
      })
      said.push({ kind: 'updates', fields: ['title', 'solution', 'benefits', 'metrics'] })
      next = 'metrics'
      break
    }
    case 'metrics': {
      if (DONE.test(input) || skip) {
        next = 'considerations'
        break
      }
      if (/ambitious|stretch|higher|aggressive/i.test(input)) {
        content = { metrics: idea.metrics.map((m) => ({ ...m, target: scaleTargets(m.target) })) }
        said.push({ kind: 'text', text: 'Done. I raised each target by about half. Ambitious targets are fine, but evaluators will look for evidence they are achievable.' })
        said.push({ kind: 'updates', fields: ['metrics'] })
      } else {
        const benefit = cap(clean(input.replace(/^add( a)?( benefit)?:?\s*/i, '')))
        content = { benefits: Array.from(new Set([...idea.benefits, benefit])) }
        said.push({ kind: 'text', text: `Added “${benefit}” to the expected benefits.` })
        said.push({ kind: 'updates', fields: ['benefits'] })
      }
      chips = ['Move on', 'Make the targets more ambitious']
      said.push({ kind: 'text', text: 'Anything else, or shall we move on?' })
      return finish(idea, st, said, content, chips)
    }
    case 'considerations': {
      if (!DONE.test(input) && !skip) {
        const note = cap(clean(input))
        content = { considerations: Array.from(new Set([...idea.considerations, note])) }
        said.push({ kind: 'text', text: `Thanks, I've added “${note}” to the implementation considerations. Evaluators value ideas that name their risks.` })
        said.push({ kind: 'updates', fields: ['considerations'] })
      }
      next = 'hub'
      break
    }
    case 'hub': {
      const hubId = st.proposedHubId
      if (hubId && (/^submit to|sounds good|^yes|^ok/i.test(input) || lc(input).includes(lc(ctx.hubs.find((h) => h.id === hubId)?.title ?? '#')))) {
        content = { hubId }
        said.push({ kind: 'text', text: `Set. The idea will go to “${ctx.hubs.find((h) => h.id === hubId)?.title}”.` })
      } else {
        said.push({ kind: 'text', text: 'No problem, you can pick an IdeaHub in Review and Submit.' })
      }
      next = 'done'
      break
    }
    case 'done':
    default: {
      // Small edit requests in natural language.
      if (/title/i.test(input) && /short|another|different|rename|change|better/i.test(input)) {
        const sol = d.solutions.find((s) => s.id === st.solutionId)
        const title = sol ? `${cap(sol.titleNoun)}: ${d.outcome} in ${shortScope(st, d)}`.slice(0, 120) : provisionalTitle(d, st)
        const t2 = /short/i.test(input) && sol ? cap(sol.titleNoun) : title
        content = { title: t2 }
        said.push({ kind: 'text', text: `How about “${t2}”? I've updated the title; edit it in Idea Details if you prefer something else.` })
        said.push({ kind: 'updates', fields: ['title'] })
        return finish(idea, st, said, content, [ACTION_LABEL.improve, ACTION_LABEL.summary])
      }
      const gaps = [
        !idea.impact && { text: "the business impact isn't estimated yet", action: 'impact' as ActionId },
        idea.metrics.filter((m) => /\d/.test(m.target)).length < 2 && { text: 'it needs at least two measurable success metrics', action: 'improve' as ActionId },
        !idea.executiveSummary && { text: "there's no executive summary for reviewers", action: 'summary' as ActionId },
      ].filter(Boolean) as { text: string; action: ActionId }[]
      if (gaps.length) {
        said.push({ kind: 'text', text: `Noted. The biggest gap I see is that ${gaps[0].text}. Shall I help with that?` })
        chips = [ACTION_LABEL[gaps[0].action], ...gaps.slice(1).map((g) => ACTION_LABEL[g.action])]
      } else {
        said.push({ kind: 'text', text: 'Noted. Your idea looks complete. Review it in Review and Submit, or challenge your assumptions once more before submitting.' })
        chips = [ACTION_LABEL.assumptions, 'Make the title shorter']
      }
      return finish(idea, st, said, content, chips)
    }
  }

  // Apply this turn's content first so the next question sees it.
  const applied = aiPatch(idea, content)
  const ideaNow: IdeaRecord = { ...idea, ...applied.patch }
  const ask = askFor(next ?? NEXT[st.stage], c, st, ideaNow)
  const asked = aiPatch(ideaNow, ask.content)
  const blocks = [...said, ...ask.blocks]
  return {
    message: { id: msgId(), from: 'ai', blocks, chips: ask.chips },
    patch: { ...applied.patch, ...asked.patch, origin: { ...idea.origin, ...applied.patch.origin, ...asked.patch.origin }, assistant: ask.st },
  }
}

function finish(idea: IdeaRecord, st: AssistantState, blocks: ChatBlock[], content: Partial<IdeaContent>, chips?: string[]): AssistantTurn {
  const applied = aiPatch(idea, content)
  return { message: { id: msgId(), from: 'ai', blocks, chips }, patch: { ...applied.patch, assistant: st } }
}

/** Similar-idea entries for chat blocks. */
export function toSimilar(list: { idea: IdeaRecord; score: number }[]): SimilarIdea[] {
  return list.map(({ idea, score }) => ({
    id: idea.id,
    title: idea.title,
    status: idea.status,
    hubId: idea.hubId,
    similarity: score,
    note: idea.status === 'Implemented' ? 'Already implemented: reuse its lessons.' : idea.status === 'Rejected' || idea.status === 'NotShortlisted' ? 'Not taken forward: check why before submitting.' : 'Still in progress: consider joining forces.',
  }))
}

export function withLatency<T>(fn: () => T, ms = 900): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(fn()), ms))
}

export function domainOf(idea: IdeaRecord): ProblemDomain {
  return idea.assistant.domainId ? DOMAIN_BY_ID[idea.assistant.domainId] : detectDomain(`${idea.title} ${idea.problem} ${idea.solution}`)
}
