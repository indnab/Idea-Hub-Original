import type { Attachment, IdeaRecord, Improvement } from '../../domain/idea'
import { FUNCTION_NAME } from '../../mock/catalog'
import { alternatives, estimateImpact, improve } from './ideaActions'
import { domainOf, rankSolutions } from './ideaAssistant'
import { mostSimilar } from './similarity'

/**
 * SIMULATED AI for the Idea Workspace (prototype). Deterministic reasoning over the idea's own
 * content and the knowledge base; a production system would call a language model here.
 */

const num = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/0$/, ''))

/* ---------- AI Brainstorming Facilitator ---------- */

export interface BrainstormApproach {
  id: string
  technique: 'Substitute' | 'Combine' | 'Adapt' | 'Eliminate' | 'Reverse' | 'Alternative'
  title: string
  prompt: string
  idea: string
}

export interface BrainstormOpportunity {
  id: string
  title: string
  why: string
  /** When the opportunity is a concrete field change, it can be applied. */
  improvement?: Improvement
}

export interface Brainstorm {
  framing: string
  approaches: BrainstormApproach[]
  opportunities: BrainstormOpportunity[]
  questions: string[]
}

export function brainstorm(idea: IdeaRecord, all: IdeaRecord[]): Brainstorm {
  const d = domainOf(idea)
  const sol = d.solutions.find((s) => s.id === idea.assistant.solutionId) ?? rankSolutions(d, idea, idea.assistant)[0]
  const scope = idea.assistant.scope || (idea.fn ? `${FUNCTION_NAME[idea.fn]} operations` : 'the operation')
  const similar = mostSimilar(idea, all, 2)
  const core = sol?.titleNoun ?? 'the proposed solution'

  const approaches: BrainstormApproach[] = [
    {
      id: 'sub',
      technique: 'Substitute',
      title: 'Swap the technology for a process change',
      prompt: `What if we got most of the benefit of ${core} without new technology?`,
      idea: `Start with planning rules, a daily review and clear ownership in ${scope}; add ${core} only where the manual approach hits its limit.`,
    },
    {
      id: 'combine',
      technique: 'Combine',
      title: similar[0] ? `Join forces with “${similar[0].idea.title}”` : 'Combine with a related initiative',
      prompt: 'Which other initiatives need the same data, systems or people?',
      idea: similar[0]
        ? `${similar[0].idea.id} (${Math.round(similar[0].score * 100)}% similar) targets a related problem. One joint pilot halves integration effort and gives a bigger, more fundable business case.`
        : `Pair the idea with a related improvement in ${scope} so both share one data foundation.`,
    },
    {
      id: 'adapt',
      technique: 'Adapt',
      title: 'Borrow from a different industry',
      prompt: 'Who solves a similar problem exceptionally well?',
      idea: d.id === 'logistics' ? 'Parcel carriers re-plan routes every few hours using live demand. Apply the same rolling re-planning to the busiest lanes.' : d.id === 'customer-service' ? 'Airlines notify customers before they ask. Push status updates proactively to cut inbound contacts.' : 'Look at how high-volume retailers standardise and measure the same process across hundreds of sites.',
    },
    {
      id: 'eliminate',
      technique: 'Eliminate',
      title: 'Remove the root cause instead of managing it',
      prompt: idea.rootCause ? `Could we remove the cause: “${idea.rootCause.replace(/\.$/, '').toLowerCase()}”?` : 'What step could be removed entirely?',
      idea: `Ask which steps exist only because of the current problem, and design them out rather than optimising them.`,
    },
    {
      id: 'reverse',
      technique: 'Reverse',
      title: 'Flip who does the work',
      prompt: 'What if partners, suppliers or customers did part of it?',
      idea: d.id === 'logistics' || d.id === 'procurement' ? 'Let carriers or suppliers bid for consolidated loads on a shared platform, so they optimise for us.' : 'Give the people closest to the problem simple self-service tools, so they fix issues without a central team.',
    },
  ]
  for (const alt of alternatives(idea).blocks.flatMap((b) => (b.kind === 'alternatives' ? b.items : [])).slice(0, 2)) {
    approaches.push({ id: `alt-${alt.id}`, technique: 'Alternative', title: alt.title, prompt: `${alt.effort} effort · ${alt.savingPct[0]}–${alt.savingPct[1]}% benchmark saving`, idea: alt.summary })
  }

  const improvements = improve(idea).blocks.flatMap((b) => (b.kind === 'improve' ? b.items : []))
  const opportunities: BrainstormOpportunity[] = improvements.map((it) => ({ id: it.id, title: it.reason, why: `Change the ${it.field === 'rootCause' ? 'root cause' : it.field}`, improvement: it }))
  opportunities.push({ id: 'scale', title: 'Plan the scale-up now', why: `Evaluators reward ideas that show how a pilot in ${scope} would roll out to other sites and what that is worth.` })
  if (!idea.contributors.length) opportunities.push({ id: 'people', title: 'Invite a finance and an IT contributor', why: 'Ideas with cross-functional contributors are shortlisted more often and have fewer surprises in evaluation.' })

  return {
    framing: `Let's widen the options before narrowing down. The current idea is “${idea.title}”. Here are ${approaches.length} different ways to approach it, and ${opportunities.length} ways to strengthen what you have.`,
    approaches,
    opportunities,
    questions: [
      `What would make ${scope} twice as good, not 10% better?`,
      'What would we do if we had half the budget?',
      'Who is affected but not yet involved?',
    ],
  }
}

/* ---------- AI Devil's Advocate ---------- */

export type Perspective = 'Finance' | 'Technology' | 'Operations' | 'Customer' | 'Risk'
export type Severity = 'High' | 'Medium' | 'Low'

export interface Challenge {
  id: string
  perspective: Perspective
  severity: Severity
  challenge: string
  why: string
  mitigation: string
}

export interface DevilsAdvocate {
  verdict: string
  /** 0–100: how well the idea already answers these challenges. */
  resilience: number
  challenges: Challenge[]
}

const has = (list: string[], re: RegExp) => list.some((x) => re.test(x))

export function devilsAdvocate(idea: IdeaRecord): DevilsAdvocate {
  const d = domainOf(idea)
  const e = idea.impact ?? estimateImpact(idea)
  const cons = idea.considerations
  const text = `${idea.solution} ${cons.join(' ')}`.toLowerCase()
  const c: Challenge[] = []

  // Finance
  if (!idea.impact) c.push({ id: 'fin-case', perspective: 'Finance', severity: 'High', challenge: 'There is no business case yet.', why: 'Without an estimate of value, cost and payback, the idea cannot be prioritised against others.', mitigation: 'Run Estimate Business Impact and confirm the baseline with finance.' })
  else if (e.baselineSource === 'benchmark') c.push({ id: 'fin-base', perspective: 'Finance', severity: 'High', challenge: `The ₹${num(e.baselineCr)} Cr baseline is a benchmark, not our number.`, why: 'If the real spend is lower, the saving shrinks in proportion.', mitigation: 'Get 12 months of actual spend by cost line from finance.' })
  else c.push({ id: 'fin-pay', perspective: 'Finance', severity: e.paybackMonths[1] > 18 ? 'High' : 'Low', challenge: `Payback ranges from ${e.paybackMonths[0]} to ${e.paybackMonths[1]} months.`, why: e.paybackMonths[1] > 18 ? 'The worst case is beyond the usual 18-month hurdle.' : 'Even the worst case pays back within the usual 18-month hurdle; check that one-off costs include training and integration.', mitigation: 'Show the low-case numbers explicitly and agree a stop/go point after the pilot.' })
  c.push({ id: 'fin-double', perspective: 'Finance', severity: 'Medium', challenge: 'Could the saving be counted twice?', why: d.id === 'generic' ? 'Other initiatives may claim the same baseline.' : `Other initiatives on ${d.subject} may claim the same baseline.`, mitigation: 'Ask the portfolio office to check overlaps before the value is booked.' })

  // Technology
  if (!/integrat|erp|system|api|data/.test(text)) c.push({ id: 'tech-int', perspective: 'Technology', severity: 'High', challenge: 'Integration with existing systems is not addressed.', why: 'Most digital ideas spend half their effort on integration and data.', mitigation: 'Add the systems involved and an IT owner to the implementation considerations.' })
  else c.push({ id: 'tech-data', perspective: 'Technology', severity: 'Medium', challenge: 'Is the data good enough?', why: 'The solution depends on accurate master and transaction data.', mitigation: 'Sample real records and measure accuracy before committing to the pilot.' })
  if (/ai|machine learning|model|predict/.test(text)) c.push({ id: 'tech-ai', perspective: 'Technology', severity: 'Medium', challenge: 'Who maintains the AI model after go-live?', why: 'Models drift as volumes, routes or behaviour change.', mitigation: 'Name a model owner and a monthly accuracy review.' })

  // Operations
  if (!/train|change|adopt|planner|operator|team/.test(text)) c.push({ id: 'ops-change', perspective: 'Operations', severity: 'High', challenge: 'The people side of the change is missing.', why: 'Teams have to work differently every day; without that, benefits fade.', mitigation: 'Add training, new routines and who signs off the new process.' })
  else c.push({ id: 'ops-cap', perspective: 'Operations', severity: 'Medium', challenge: 'Can operations run the pilot alongside daily work?', why: 'Pilots compete with production targets for the same people.', mitigation: 'Ring-fence pilot time for the key users and agree it with their manager.' })
  if (!/pilot|phase|first/.test(idea.solution.toLowerCase())) c.push({ id: 'ops-pilot', perspective: 'Operations', severity: 'Medium', challenge: 'There is no pilot step.', why: 'A big-bang roll-out raises risk and cost.', mitigation: 'Define a 10-week pilot scope with success criteria.' })

  // Customer
  if (idea.category === 'Cost reduction' || d.id === 'logistics' || d.id === 'procurement') c.push({ id: 'cus-service', perspective: 'Customer', severity: 'Medium', challenge: 'Could cutting cost hurt service levels?', why: d.id === 'logistics' ? 'Fuller trucks and fewer trips can mean later or less flexible deliveries.' : 'Fewer suppliers or cheaper options can affect quality and lead times.', mitigation: 'Add a service-level guardrail metric, e.g. on-time delivery must not drop.' })
  else c.push({ id: 'cus-voice', perspective: 'Customer', severity: 'Low', challenge: 'Have customers been asked?', why: 'The benefit to customers is assumed, not tested.', mitigation: 'Test the concept with 5–10 customers during the pilot.' })

  // Risk
  if (!idea.considerations.some((x) => /^validate:/i.test(x))) c.push({ id: 'risk-assume', perspective: 'Risk', severity: 'Medium', challenge: 'Key assumptions are untested.', why: 'The case relies on assumptions about data, adoption and partners.', mitigation: 'Run Challenge Assumptions and add the critical ones as validation steps.' })
  c.push({ id: 'risk-dep', perspective: 'Risk', severity: has(cons, /carrier|supplier|partner|vendor|contract/i) ? 'Low' : 'Medium', challenge: 'What depends on third parties?', why: 'Carriers, suppliers or vendors may not change at our pace.', mitigation: 'List external dependencies and a fallback for each.' })

  const weight: Record<Severity, number> = { High: 3, Medium: 1.5, Low: 0.5 }
  const resilience = Math.max(10, Math.round(100 - c.reduce((s, x) => s + weight[x.severity] * 4, 0)))
  const highs = c.filter((x) => x.severity === 'High')
  return {
    verdict: highs.length ? `${highs.length} serious gap${highs.length > 1 ? 's' : ''} would likely come up in evaluation: ${highs.map((h) => h.perspective.toLowerCase()).join(', ')}. Address ${highs.length > 1 ? 'them' : 'it'} before shortlisting.` : 'No showstoppers. The remaining challenges are the questions evaluators will ask; answering them in the idea will raise its score.',
    resilience,
    challenges: c,
  }
}

/* ---------- Simulated document summary ---------- */

/** SIMULATED: what an AI summary would say, built from the file's real facts and the idea. */
export function documentInsight(a: Attachment, idea: IdeaRecord): string {
  const f = a.facts ?? {}
  const topic = idea.title.toLowerCase()
  if (a.kind === 'presentation' && f.outline?.length) {
    const words = f.outline.join(' ').toLowerCase()
    const hits = ['cost', 'saving', 'pilot', 'roi', 'risk', 'timeline', 'benefit', 'data', 'customer'].filter((w) => words.includes(w))
    return `This ${f.slides}-slide deck covers ${f.outline.slice(0, 3).map((t) => `“${t}”`).join(', ')}${f.outline.length > 3 ? ' and more' : ''}. ${hits.length ? `It mentions ${hits.join(', ')}, which supports the idea's business case.` : 'It does not mention cost, benefits or a pilot, so it adds context rather than evidence.'} Suggested use: reference it in the Proposed solution of “${idea.title}”.`
  }
  if (a.kind === 'image') return `An image (${f.width}×${f.height}) attached to “${idea.title}”. In production, the AI would describe the picture and read any text in it; the prototype does not analyse image content.`
  return `A ${f.pages ? `${f.pages}-page ` : ''}PDF${f.title ? ` titled “${f.title}”` : ''}. In production, its text would be extracted on the server and summarised against “${topic}”, with quotes linked to the idea’s fields. The prototype cannot read PDF text, so this summary is based only on the file details.`
}
