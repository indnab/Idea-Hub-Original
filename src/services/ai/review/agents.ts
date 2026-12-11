import type { IdeaRecord } from '../../../domain/idea'
import type { IdeaHub } from '../../../domain/types'
import { THEME_NAME } from '../../../mock/catalog'
import { estimateImpact } from '../ideaActions'
import { domainOf } from '../ideaAssistant'
import { devilsAdvocate } from '../ideaCritique'
import { mostSimilar, tokens } from '../similarity'
import type { AgentAssessment, AgentDefinition, AgentFinding, AgentId, AgentRisk } from './types'

/**
 * The six specialist agents. `AGENTS` holds what a real model would receive (purpose and
 * instructions); `SIMULATED_ANALYSIS` holds the prototype's deterministic reasoning for each.
 */

export const AGENTS: AgentDefinition[] = [
  {
    id: 'strategy',
    name: 'Strategy Agent',
    icon: 'target',
    purpose: 'Checks alignment with the IdeaHub’s goals and business strategy, and how far the idea could scale.',
    instructions: 'You are a corporate strategy analyst. Assess how well the idea serves the IdeaHub objective and goals, the company strategy and the chosen theme. Judge whether it could scale beyond the pilot.',
    steps: ['Reading the idea', 'Comparing with IdeaHub goals', 'Checking strategic themes', 'Scoring strategic fit'],
    version: 'strategy-1.2',
  },
  {
    id: 'finance',
    name: 'Finance Agent',
    icon: 'rupee',
    purpose: 'Tests the business case: baseline, savings, one-off cost, payback and the quality of the numbers.',
    instructions: 'You are a finance business partner. Test the value estimate, baseline, cost and payback. Flag numbers that are assumed rather than evidenced, and risks of double counting.',
    steps: ['Reading the business case', 'Checking the baseline', 'Modelling value and payback', 'Scoring financial viability'],
    version: 'finance-2.0',
  },
  {
    id: 'technology',
    name: 'Technology Agent',
    icon: 'cpu',
    purpose: 'Judges technical feasibility: systems integration, data readiness, maturity of the solution and support.',
    instructions: 'You are an enterprise architect. Assess integration with existing systems, data quality needs, solution maturity, security and who supports it after go-live.',
    steps: ['Reading the solution', 'Mapping systems and data', 'Comparing with implemented ideas', 'Scoring technical feasibility'],
    version: 'technology-1.4',
  },
  {
    id: 'operations',
    name: 'Operations Agent',
    icon: 'wrench',
    purpose: 'Checks whether operations can absorb the change: pilot plan, ownership, training and daily routines.',
    instructions: 'You are an operations excellence lead. Assess the pilot plan, process change, ownership, training and the load on teams running daily operations.',
    steps: ['Reading the implementation plan', 'Checking ownership and pilot', 'Assessing change load', 'Scoring operational feasibility'],
    version: 'operations-1.1',
  },
  {
    id: 'risk',
    name: 'Risk Agent',
    icon: 'shield',
    purpose: 'Finds what could go wrong: untested assumptions, dependencies, compliance and delivery risk.',
    instructions: 'You are a risk and compliance lead. Identify untested assumptions, third-party dependencies, compliance and delivery risks, and judge how well they are mitigated.',
    steps: ['Listing assumptions', 'Checking dependencies', 'Weighing mitigations', 'Scoring risk'],
    version: 'risk-1.3',
  },
  {
    id: 'customer',
    name: 'Customer Impact Agent',
    icon: 'heart',
    purpose: 'Assesses the effect on customers and service levels, positive or negative.',
    instructions: 'You are a customer experience lead. Assess how the idea affects customers, service levels and satisfaction, including unintended negative effects of cost-focused changes.',
    steps: ['Reading benefits and metrics', 'Tracing customer effects', 'Checking service guardrails', 'Scoring customer impact'],
    version: 'customer-1.0',
  },
]

export const AGENT_BY_ID = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<AgentId, AgentDefinition>

export interface ReviewContext {
  idea: IdeaRecord
  hub?: IdeaHub
  all: IdeaRecord[]
}

type Analysis = Omit<AgentAssessment, 'agentId' | 'agentVersion' | 'durationMs'>

const clamp = (n: number) => Math.round(Math.max(1, Math.min(5, n)) * 10) / 10
const conf = (n: number) => Math.round(Math.max(0.3, Math.min(0.95, n)) * 100) / 100
const num = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/0$/, ''))

function textOf(i: IdeaRecord) {
  return `${i.title} ${i.problem} ${i.challenges.join(' ')} ${i.rootCause} ${i.solution} ${i.benefits.join(' ')} ${i.metrics.map((m) => `${m.name} ${m.target}`).join(' ')} ${i.considerations.join(' ')}`.toLowerCase()
}

/** Evidence richness drives confidence: more specific, quantified content means a surer assessment. */
function richness(i: IdeaRecord): number {
  const words = textOf(i).split(/\s+/).length
  const numbers = (textOf(i).match(/\d/g) ?? []).length
  return Math.min(1, words / 220) * 0.6 + Math.min(1, numbers / 12) * 0.4
}

function strategy({ idea, hub }: ReviewContext): Analysis {
  const text = tokens(textOf(idea))
  const goals = (hub?.goals ?? []).map((g) => ({ g, hit: [...tokens(g)].filter((t) => text.has(t)).length / Math.max(1, tokens(g).size) }))
  const matched = goals.filter((x) => x.hit >= 0.34).sort((a, b) => b.hit - a.hit)
  const themeFit = Boolean(hub && hub.theme && hub.theme === idea.theme)
  const strategicCategory = ['Digital transformation', 'Sustainability', 'New product or service', 'Business model'].includes(idea.category)
  const scalable = /all plants|across|every site|enterprise|roll out|scale/.test(textOf(idea))
  const score = clamp(2.3 + (matched.length ? 0.9 + matched[0].hit * 0.6 : 0) + (themeFit ? 0.5 : 0) + (strategicCategory ? 0.3 : 0) + (scalable ? 0.4 : 0))
  const findings: AgentFinding[] = []
  if (matched[0]) findings.push({ tone: 'positive', text: `Directly supports the IdeaHub goal “${matched[0].g}”.`, evidence: hub?.title })
  if (matched[1]) findings.push({ tone: 'positive', text: `Also contributes to “${matched[1].g}”.`, evidence: hub?.title })
  if (themeFit && idea.theme) findings.push({ tone: 'positive', text: `Fits the ${THEME_NAME[idea.theme]} theme of the campaign.`, evidence: 'Theme' })
  if (scalable) findings.push({ tone: 'positive', text: 'Describes a path to scale beyond the first site.', evidence: 'Proposed solution' })
  if (!matched.length) findings.push({ tone: 'negative', text: `Does not clearly connect to any of the IdeaHub’s ${goals.length} goals.`, evidence: hub?.title })
  const risks: AgentRisk[] = []
  if (!scalable) risks.push({ severity: 'Medium', text: 'The scale-up beyond the pilot is not described, which limits strategic value.' })
  if (!matched.length) risks.push({ severity: 'High', text: 'Weak link to the campaign objective; evaluators may see it as off-brief.' })
  return {
    score,
    confidence: conf(0.5 + richness(idea) * 0.35 + (hub ? 0.1 : 0)),
    summary: matched.length ? `Strong strategic fit: the idea advances ${matched.length} of the IdeaHub’s goals${scalable ? ' and can scale' : ''}.` : 'Strategic fit is unclear: the idea needs to tie its outcome to the campaign goals.',
    findings,
    risks,
    recommendations: [
      ...(matched.length ? [] : [`State which IdeaHub goal the idea moves, in the problem statement.`]),
      ...(scalable ? [] : ['Add a roll-out view: which other sites or lanes, and the value at scale.']),
      'Keep the pilot scope tight so strategic value is proven quickly.',
    ].slice(0, 3),
  }
}

function finance({ idea }: ReviewContext): Analysis {
  const saved = Boolean(idea.impact)
  const e = idea.impact ?? estimateImpact(idea)
  const mid = (e.lowCr + e.highCr) / 2
  const cost = (e.costLowCr + e.costHighCr) / 2
  const roi = cost ? mid / cost : 0
  const score = clamp(2.6 + (saved ? 0.4 : -0.4) + (e.baselineSource === 'you' ? 0.5 : -0.3) + (e.paybackMonths[1] <= 12 ? 0.8 : e.paybackMonths[1] <= 18 ? 0.3 : -0.5) + (roi >= 3 ? 0.4 : 0))
  const findings: AgentFinding[] = [
    { tone: 'positive', text: `Estimated value of ₹${num(e.lowCr)}–${num(e.highCr)} Cr a year for a one-off cost of ₹${num(e.costLowCr)}–${num(e.costHighCr)} Cr (about ${num(roi)}× the cost each year).`, evidence: saved ? 'Saved impact estimate' : 'AI estimate (not saved to the idea)' },
    { tone: e.paybackMonths[1] <= 18 ? 'positive' : 'negative', text: `Payback in ${e.paybackMonths[0]}–${e.paybackMonths[1]} months${e.paybackMonths[1] <= 18 ? ', within the usual 18-month hurdle' : ', beyond the usual 18-month hurdle'}.`, evidence: 'Impact estimate' },
    { tone: e.baselineSource === 'you' ? 'positive' : 'negative', text: e.baselineSource === 'you' ? `Baseline of ₹${num(e.baselineCr)} Cr comes from the ideator, not a benchmark.` : `Baseline of ₹${num(e.baselineCr)} Cr is a benchmark; the actual figure is unknown.`, evidence: 'Problem statement' },
  ]
  const risks: AgentRisk[] = []
  if (e.baselineSource === 'benchmark') risks.push({ severity: 'High', text: 'Savings rest on a benchmark baseline; a lower real spend shrinks them in proportion.' })
  if (!saved) risks.push({ severity: 'Medium', text: 'No impact estimate has been saved to the idea, so the business case is not on record.' })
  risks.push({ severity: 'Low', text: 'Value could overlap with other initiatives on the same cost base.' })
  return {
    score,
    confidence: conf(0.45 + (saved ? 0.2 : 0) + (e.baselineSource === 'you' ? 0.2 : 0) + richness(idea) * 0.1),
    summary: `${e.paybackMonths[1] <= 18 ? 'Financially attractive' : 'Financially marginal'}: ₹${num(e.lowCr)}–${num(e.highCr)} Cr a year with ${e.paybackMonths[0]}–${e.paybackMonths[1]} month payback${e.baselineSource === 'benchmark' ? ', but on a benchmark baseline' : ''}.`,
    findings,
    risks,
    recommendations: [
      ...(e.baselineSource === 'benchmark' ? ['Replace the benchmark with 12 months of actual spend from finance.'] : []),
      ...(saved ? [] : ['Save the impact estimate to the idea so evaluators score the same numbers.']),
      'Show the low case explicitly and agree a stop/go point after the pilot.',
    ].slice(0, 3),
  }
}

function technology({ idea, all }: ReviewContext): Analysis {
  const t = textOf(idea)
  const d = domainOf(idea)
  const integration = /integrat|erp|tms|api|system/.test(t)
  const data = /data|master data|accuracy|quality/.test(t)
  const ai = /\bai\b|machine learning|model|predict|genai/.test(t)
  const known = d.id !== 'generic'
  const implemented = mostSimilar(idea, all, 5).filter((x) => x.idea.status === 'Implemented' || x.idea.status === 'InImplementation')
  const score = clamp(2.8 + (integration ? 0.5 : -0.6) + (data ? 0.3 : -0.2) + (known ? 0.4 : 0) + (implemented.length ? 0.5 : 0) - (ai && !/owner|maintain|support/.test(t) ? 0.3 : 0))
  const findings: AgentFinding[] = []
  if (known) findings.push({ tone: 'positive', text: 'Uses a proven solution pattern with known implementations in comparable companies.', evidence: 'Knowledge Hub' })
  if (implemented[0]) findings.push({ tone: 'positive', text: `A similar idea is already ${implemented[0].idea.status === 'Implemented' ? 'implemented' : 'in implementation'} here: ${implemented[0].idea.id} “${implemented[0].idea.title}”. Reuse its integration.`, evidence: implemented[0].idea.id })
  findings.push({ tone: integration ? 'positive' : 'negative', text: integration ? 'Integration with existing systems is named in the plan.' : 'The systems the solution must connect to are not named.', evidence: 'Implementation considerations' })
  if (ai) findings.push({ tone: 'neutral', text: 'Relies on an AI or analytics model, which needs ongoing ownership.', evidence: 'Proposed solution' })
  const risks: AgentRisk[] = []
  if (!integration) risks.push({ severity: 'High', text: 'Unplanned integration work is the most common cause of delay for ideas like this.' })
  if (!data) risks.push({ severity: 'Medium', text: 'Data readiness is not addressed; poor master data would limit results.' })
  if (ai) risks.push({ severity: 'Medium', text: 'Model accuracy can drift after go-live without monitoring.' })
  return {
    score,
    confidence: conf(0.5 + (known ? 0.15 : 0) + (implemented.length ? 0.15 : 0) + richness(idea) * 0.15),
    summary: integration ? `Technically feasible with existing systems${implemented.length ? ', and a similar solution already runs here' : ''}.` : 'Feasible in principle, but the integration and data work is not yet scoped.',
    findings,
    risks,
    recommendations: [
      ...(integration ? [] : ['List the systems involved (ERP, TMS, data platform) and name an IT owner.']),
      ...(data ? [] : ['Sample real records to measure data quality before the pilot.']),
      ...(ai ? ['Name a model owner and a monthly accuracy review.'] : []),
      'Run a two-week technical spike on the riskiest integration.',
    ].slice(0, 3),
  }
}

function operations({ idea }: ReviewContext): Analysis {
  const t = textOf(idea)
  const pilot = /pilot|phase|first|start with|weeks/.test(idea.solution.toLowerCase())
  const owner = /owner|owned by|sponsor/.test(t)
  const change = /train|change|routine|planner|operator|adopt|team/.test(t)
  const considered = idea.considerations.length
  const score = clamp(2.4 + (pilot ? 0.7 : -0.3) + (owner ? 0.5 : 0) + (change ? 0.5 : -0.4) + Math.min(0.6, considered * 0.15))
  const findings: AgentFinding[] = [
    { tone: pilot ? 'positive' : 'negative', text: pilot ? 'A pilot step limits operational disruption.' : 'No pilot is defined; a big-bang change raises disruption risk.', evidence: 'Proposed solution' },
    { tone: owner ? 'positive' : 'negative', text: owner ? 'A business owner is named.' : 'No business owner is named for the change.', evidence: 'Proposed solution' },
    { tone: change ? 'positive' : 'negative', text: change ? 'Training and new routines are considered.' : 'The people side of the change (training, routines) is missing.', evidence: 'Implementation considerations' },
  ]
  if (considered >= 4) findings.push({ tone: 'positive', text: `${considered} implementation considerations show the plan has been thought through.`, evidence: 'Implementation considerations' })
  const risks: AgentRisk[] = []
  if (!change) risks.push({ severity: 'High', text: 'Without training and new routines, benefits fade after the pilot.' })
  risks.push({ severity: 'Medium', text: 'Key users must run the pilot alongside daily targets.' })
  return {
    score,
    confidence: conf(0.5 + richness(idea) * 0.3 + Math.min(0.15, considered * 0.03)),
    summary: pilot && change ? 'Operationally realistic: piloted, owned and with change management considered.' : 'Operational readiness is the weakest part: the change on the ground is not yet planned.',
    findings,
    risks,
    recommendations: [
      ...(pilot ? [] : ['Define a 10-week pilot scope with success criteria.']),
      ...(owner ? [] : ['Name the business owner who signs off the new process.']),
      ...(change ? [] : ['Add training and the daily routine changes to the plan.']),
      'Ring-fence time for pilot users and agree it with their manager.',
    ].slice(0, 3),
  }
}

function risk({ idea }: ReviewContext): Analysis {
  const da = devilsAdvocate(idea)
  const highs = da.challenges.filter((c) => c.severity === 'High')
  const mediums = da.challenges.filter((c) => c.severity === 'Medium')
  const validations = idea.considerations.filter((c) => /^validate:/i.test(c)).length
  const deps = /carrier|supplier|vendor|partner|contract|third/.test(textOf(idea))
  const score = clamp(4.4 - highs.length * 0.55 - mediums.length * 0.15 + validations * 0.3)
  const findings: AgentFinding[] = [
    { tone: highs.length ? 'negative' : 'positive', text: highs.length ? `${highs.length} high-severity issue${highs.length > 1 ? 's' : ''} found: ${highs.map((h) => h.perspective.toLowerCase()).join(', ')}.` : 'No high-severity issues found.', evidence: "Devil's Advocate review" },
    { tone: validations ? 'positive' : 'negative', text: validations ? `${validations} key assumption${validations > 1 ? 's are' : ' is'} explicitly being validated.` : 'Key assumptions are not yet being validated.', evidence: 'Implementation considerations' },
  ]
  if (deps) findings.push({ tone: 'neutral', text: 'Depends on third parties (carriers, suppliers or vendors) changing how they work.', evidence: 'Proposed solution' })
  const risks: AgentRisk[] = [...highs.map((h) => ({ severity: 'High' as const, text: h.challenge })), ...mediums.slice(0, 2).map((m) => ({ severity: 'Medium' as const, text: m.challenge }))].slice(0, 4)
  return {
    score,
    confidence: conf(0.55 + richness(idea) * 0.25 + validations * 0.05),
    summary: highs.length ? `Moderate to high delivery risk: ${highs.length} unresolved high-severity issue${highs.length > 1 ? 's' : ''}.` : 'Manageable risk: the main issues have mitigations.',
    findings,
    risks,
    recommendations: [...highs.map((h) => h.mitigation), ...(validations ? [] : ['Turn the two riskiest assumptions into validation steps.']), ...(deps ? ['List external dependencies with a fallback for each.'] : [])].slice(0, 3),
  }
}

function customer({ idea }: ReviewContext): Analysis {
  const t = textOf(idea)
  const benefitsCustomers = /customer|delivery|on-time|otif|nps|service|satisfaction|dealer|wait/.test(`${idea.benefits.join(' ')} ${idea.metrics.map((m) => m.name).join(' ')}`.toLowerCase())
  const guardrail = idea.metrics.some((m) => /on-time|otif|service level|nps|satisfaction|complaint/i.test(m.name))
  const costFocus = idea.category === 'Cost reduction'
  const cx = idea.category === 'Customer experience' || idea.theme === 'customer-experience'
  const score = clamp(2.7 + (benefitsCustomers ? 0.8 : 0) + (guardrail ? 0.6 : costFocus ? -0.4 : 0) + (cx ? 0.5 : 0))
  const findings: AgentFinding[] = []
  if (benefitsCustomers) findings.push({ tone: 'positive', text: 'Expected benefits include better service for customers.', evidence: 'Expected benefits' })
  if (guardrail) findings.push({ tone: 'positive', text: 'A service-level metric protects customers while costs are cut.', evidence: 'Success metrics' })
  if (costFocus && !guardrail) findings.push({ tone: 'negative', text: 'Cost focus without a service-level guardrail could hurt delivery reliability.', evidence: 'Success metrics' })
  if (!benefitsCustomers && !cx) findings.push({ tone: 'neutral', text: 'Customers are mostly unaffected; the benefit is internal.', evidence: 'Expected benefits' })
  if (/customer|dealer/.test(t)) findings.push({ tone: 'neutral', text: 'Customers or dealers are mentioned in the problem, so their feedback can be tested in the pilot.', evidence: 'Problem statement' })
  const risks: AgentRisk[] = []
  if (costFocus && !guardrail) risks.push({ severity: 'Medium', text: 'Fuller loads or fewer trips may mean later or less flexible deliveries.' })
  if (!/test|feedback|survey|ask/.test(t)) risks.push({ severity: 'Low', text: 'Customer benefit is assumed, not tested.' })
  return {
    score,
    confidence: conf(0.45 + (benefitsCustomers ? 0.15 : 0) + (guardrail ? 0.15 : 0) + richness(idea) * 0.15),
    summary: benefitsCustomers ? `Positive for customers${guardrail ? ', with a service-level guardrail' : ''}.` : costFocus ? 'Neutral for customers, with a risk to service levels if not guarded.' : 'Limited direct customer impact.',
    findings,
    risks,
    recommendations: [
      ...(guardrail ? [] : ['Add a service-level guardrail metric (for example on-time delivery must not drop).']),
      'Test the change with a few key customers during the pilot.',
    ],
  }
}

export const SIMULATED_ANALYSIS: Record<AgentId, (ctx: ReviewContext) => Analysis> = { strategy, finance, technology, operations, risk, customer }
