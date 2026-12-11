import { APP_TODAY, daysAgo } from '../domain/dates'
import type { IdeaRecord, IdeaStatus } from '../domain/idea'
import { AGENT_BY_KEY, AGENT_REGISTRY, type AgentKey, type ToolId } from '../services/ai/governance/registry'
import { APPROVERS } from '../services/ai/governance/policy'
import type { AgentRun, ApprovalRequest, ErrorCode, GovEvent } from '../services/ai/governance/types'
import type { Citation } from '../services/ai/platform/types'
import { SEED_HUBS } from './ideahubs'
import { SEED_IDEAS } from './ideas'
import { AUTHORED_KNOWLEDGE } from './knowledge'

/**
 * Mock agent execution history for the last 30 days, generated deterministically from the seed
 * ideas, IdeaHubs and knowledge items so every target and source link opens a real record.
 */

function prng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = prng(20261208)
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)]
const between = (a: number, b: number) => a + rand() * (b - a)

const POOL: Partial<Record<AgentKey, IdeaStatus[]>> = {
  'idea-assistant': ['Submitted', 'Shortlisted'],
  facilitator: ['Submitted', 'Shortlisted'],
  'devils-advocate': ['Submitted', 'Shortlisted', 'InEvaluation'],
  'vote-summary': ['Submitted'],
  'evaluation-brief': ['InEvaluation', 'ForDecision'],
  'decision-advisor': ['ForDecision', 'Accepted', 'Rejected', 'Parked'],
  'demand-drafter': ['Accepted', 'InImplementation'],
}
const REVIEW_POOL: IdeaStatus[] = ['Shortlisted', 'InEvaluation', 'ForDecision']
const byStatus = (st: IdeaStatus[]) => SEED_IDEAS.filter((i) => st.includes(i.status))

const QUESTIONS = [
  'Find ideas related to procurement cost reduction',
  'Show the five highest-value ideas',
  'Identify overlapping ideas',
  'Summarize pending business decisions',
  'Identify stalled evaluations',
  'Prepare an executive innovation report',
  'Find lessons learned on predictive maintenance',
  'What technology trends apply to procurement?',
  'Which ideas are quick wins?',
  'supplier onboarding automation',
  'energy cost reduction in paint shop',
]

const TRIGGER_BY: Partial<Record<AgentKey, string[]>> = {
  'idea-assistant': ['Nabajyoti', 'Priya Sharma', 'Rahul Verma', 'Swati Mishra', 'Anjali Desai'],
  'campaign-designer': ['Nabajyoti', 'Priya Sharma'],
  facilitator: ['Nabajyoti', 'Priya Sharma', 'Ananya Iyer'],
  'devils-advocate': ['Nabajyoti', 'Kavita Rao', 'Ananya Iyer'],
  'evaluation-brief': ['Lakshmi Krishnan', 'Sanjay Gupta', 'Kavita Rao'],
  'decision-advisor': ['Arvind Menon'],
  'demand-drafter': ['Arvind Menon'],
  copilot: ['Arvind Menon', 'Nabajyoti', 'Pooja Joshi', 'Lakshmi Krishnan', 'Priya Sharma'],
}
const REVIEWERS = ['Nabajyoti', 'Lakshmi Krishnan', 'Priya Sharma']

const DURATION: Partial<Record<AgentKey, [number, number]>> = { 'knowledge-retriever': [120, 600], 'vote-summary': [300, 900], copilot: [900, 3200], 'review-synthesis': [1200, 2600], 'campaign-designer': [2500, 7000] }
const BASE_CONF: Partial<Record<AgentKey, number>> = { 'review-finance': 0.74, 'review-risk': 0.7, 'decision-advisor': 0.72, 'knowledge-retriever': 0.66, copilot: 0.76, 'vote-summary': 0.8, 'portfolio-advisor': 0.68 }

const ERRORS: Record<Exclude<ErrorCode, 'POLICY_BLOCKED' | 'DISABLED'>, { message: string; handling: string; recovered: string }> = {
  TIMEOUT: { message: 'The model did not answer within 20 seconds.', handling: 'Retried once, then reported as missing information. Nothing was decided automatically.', recovered: 'Timed out once; succeeded on the automatic retry.' },
  SCHEMA_INVALID: { message: 'The response did not match the output schema (missing “risks”).', handling: 'Response discarded and never shown to users; the agent is listed as failed.', recovered: 'First response failed schema validation; the retry was valid.' },
  SOURCE_UNAVAILABLE: { message: 'The knowledge index did not respond.', handling: 'Answered without knowledge sources, flagged as low confidence for human review.', recovered: 'Knowledge index slow; served from cache on retry.' },
  RATE_LIMITED: { message: 'Model provider rate limit reached.', handling: 'Queued and retried after 30 seconds; failed again and the user was asked to try later.', recovered: 'Rate-limited once; retried after 30 seconds.' },
}

const ideaCite = (i: IdeaRecord): Citation => ({ kind: 'idea', id: i.id, title: i.title, to: `/ideas/${i.id}` })
const knowCite = (k: (typeof AUTHORED_KNOWLEDGE)[number]): Citation => ({ kind: 'knowledge', id: k.id, title: k.title, to: `/knowledge/${k.id}` })
const relatedKnowledge = (i?: IdeaRecord) => {
  const fits = i ? AUTHORED_KNOWLEDGE.filter((k) => (i.fn && k.functions.includes(i.fn)) || (i.theme && k.themes.includes(i.theme))) : AUTHORED_KNOWLEDGE
  return fits.length ? fits : AUTHORED_KNOWLEDGE
}

function outputFor(agent: AgentKey, i?: IdeaRecord, q?: string): string {
  const t = i ? `“${i.title}”` : ''
  switch (agent) {
    case 'idea-assistant': return `Drafted problem, solution and benefits for ${t}; suggested 2 root causes and 3 solution options.`
    case 'campaign-designer': return 'Drafted objective, 4 goals, weighted criteria and 3 recommended evaluators.'
    case 'facilitator': return `Suggested two discussion prompts for ${t}.`
    case 'devils-advocate': return `Raised 3 challenges on ${t} (finance, operations, risk) with mitigations.`
    case 'review-synthesis': return `Synthesised 6 assessments of ${t}: overall ${between(2.8, 4.6).toFixed(1)} / 5, ${pick(['Proceed to evaluation', 'Refine before evaluation'])}.`
    case 'vote-summary': return `One-line summary and value band for ${t}.`
    case 'evaluation-brief': return `Brief and advisory criterion scores for ${t}.`
    case 'decision-advisor': return `Advised ${pick(['Accept', 'Park', 'Request information', 'Accept'])} on ${t} (advisory; the Decision Maker decides).`
    case 'demand-drafter': return `Drafted demand title, business case, sponsor, priority and a 3-phase timeline for ${t}.`
    case 'portfolio-advisor': return `Portfolio scan: ${Math.round(between(2, 6))} quick wins, ${Math.round(between(3, 6))} strategic investments, ${Math.round(between(2, 7))} high-risk initiatives.`
    case 'copilot': return `Answered “${q}” with ${Math.round(between(3, 9))} linked records.`
    case 'knowledge-retriever': return `Returned ${Math.round(between(4, 12))} passages for “${q}”.`
    default: return `Assessed ${t}: ${between(2.6, 4.7).toFixed(1)} / 5 on its dimension.`
  }
}

function hourOn(day: number, n: number): string {
  const h = 8 + Math.floor(rand() * 10)
  const m = Math.floor(rand() * 60)
  return `${daysAgo(day)}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String((n * 7) % 60).padStart(2, '0')}`
}

function generate(): { runs: AgentRun[]; approvals: ApprovalRequest[]; events: GovEvent[] } {
  const runs: AgentRun[] = []
  let n = 0
  for (let day = 29; day >= 0; day--) {
    const dow = new Date(`${daysAgo(day)}T00:00:00Z`).getUTCDay()
    const weekend = dow === 0 || dow === 6
    for (const a of AGENT_REGISTRY) {
      const count = Math.round(a.dailyRuns * (weekend ? 0.25 : 1) * between(0.5, 1.4))
      for (let k = 0; k < count; k++) {
        n++
        const pool = a.group === 'Review Board' ? byStatus(REVIEW_POOL) : POOL[a.key] ? byStatus(POOL[a.key]!) : []
        const idea = pool.length ? pick(pool) : undefined
        const hub = a.key === 'campaign-designer' ? pick(SEED_HUBS) : undefined
        const q = !idea && !hub ? pick(QUESTIONS) : undefined
        const know = relatedKnowledge(idea)
        const sources: Citation[] = [...(idea ? [ideaCite(idea)] : []), ...Array.from({ length: Math.floor(between(1, 3.6)) }, () => knowCite(pick(know)))]
        if (q) for (let s = 0; s < 2; s++) sources.push(ideaCite(pick(SEED_IDEAS.filter((x) => x.status !== 'Draft'))))
        const roll = rand()
        const errKey = pick(Object.keys(ERRORS) as (keyof typeof ERRORS)[])
        const failed = roll < 0.035
        const recovered = !failed && roll < 0.075
        const [d0, d1] = DURATION[a.key] ?? [700, 4200]
        const conf = Math.max(0.3, Math.min(0.97, (BASE_CONF[a.key] ?? 0.72) + between(-0.2, 0.17)))
        runs.push({
          id: `RUN-${String(n).padStart(5, '0')}`,
          agent: a.key,
          agentVersion: a.version,
          at: hourOn(day, n),
          triggeredBy: a.group === 'Review Board' ? pick(REVIEWERS) : a.key === 'portfolio-advisor' || a.key === 'knowledge-retriever' ? (rand() < 0.5 ? 'Scheduled' : pick(['Arvind Menon', 'Nabajyoti'])) : pick(TRIGGER_BY[a.key] ?? ['Nabajyoti']),
          trigger: a.key === 'portfolio-advisor' && rand() < 0.5 ? 'Scheduled' : a.group === 'Review Board' ? 'Event' : 'User',
          target: idea ? { kind: 'idea', id: idea.id, title: idea.title } : hub ? { kind: 'ideahub', id: hub.id, title: hub.title } : { kind: 'question', id: `Q-${n}`, title: q! },
          tools: a.defaults.tools.filter((t) => !['post_comment', 'create_action_item', 'send_reminder'].includes(t)).slice(0, 4) as ToolId[],
          status: failed ? 'Failed' : 'Succeeded',
          durationMs: Math.round(between(d0, d1) * (failed ? 2.5 : recovered ? 1.8 : 1)),
          confidence: failed ? undefined : Math.round(conf * 100) / 100,
          sources: failed ? [] : sources,
          output: failed ? 'No output: see error.' : outputFor(a.key, idea, q),
          error: failed ? { code: errKey, message: ERRORS[errKey].message, handling: ERRORS[errKey].handling } : recovered ? { code: errKey, message: ERRORS[errKey].recovered, handling: 'Recovered automatically.' } : undefined,
          retries: failed || recovered ? 1 : 0,
        })
      }
    }
  }

  /* Blocked attempts: an agent reaching for a consequential action is stopped and logged. */
  const tower = SEED_IDEAS.find((i) => i.title === 'AI-enabled Logistics Control Tower') ?? SEED_IDEAS[0]
  const forDecision = byStatus(['ForDecision'])
  const blocked: [number, AgentKey, ToolId, IdeaRecord, string][] = [
    [12, 'decision-advisor', 'set_idea_status', tower, 'Tried to set the idea status to Accepted after a 4.5 net score.'],
    [8, 'portfolio-advisor', 'record_decision', forDecision[1] ?? tower, 'Tried to record a Merge decision for an overlapping pair.'],
    [5, 'review-synthesis', 'submit_evaluation', forDecision[2] ?? tower, 'Tried to submit its scorecard as a human evaluation.'],
    [2, 'demand-drafter', 'create_demand', byStatus(['Accepted'])[0] ?? tower, 'Tried to raise the demand record directly from its draft.'],
  ]
  const events: GovEvent[] = []
  for (const [day, agent, tool, i, what] of blocked) {
    n++
    const id = `RUN-${String(n).padStart(5, '0')}`
    const at = `${daysAgo(day)}T15:${String(10 + day).padStart(2, '0')}:00`
    runs.push({ id, agent, agentVersion: AGENT_BY_KEY[agent].version, at, triggeredBy: 'Scheduled', trigger: 'Scheduled', target: { kind: 'idea', id: i.id, title: i.title }, tools: [tool], status: 'Blocked', durationMs: 40, sources: [ideaCite(i)], output: what, error: { code: 'POLICY_BLOCKED', message: `Policy blocked “${tool}”: consequential decisions stay with people.`, handling: 'Action refused, nothing changed. The recommendation was kept as advice for the responsible person.' }, retries: 0 })
    events.push({ id: `GE-S-${id}`, at, actor: 'Policy engine', kind: 'blocked', agent, detail: `${AGENT_BY_KEY[agent].name}: ${what} Blocked by guardrail ${tool === 'record_decision' ? 'G2' : tool === 'set_idea_status' ? 'G1' : 'G3'}.`, ref: { kind: 'idea', id: i.id } })
  }

  /* Human approval checkpoints. */
  const sub = byStatus(['Submitted', 'Shortlisted'])
  const inEval = byStatus(['InEvaluation'])
  const k = (id: string) => AUTHORED_KNOWLEDGE.find((x) => x.id === id) ?? AUTHORED_KNOWLEDGE[0]
  const specs: [AgentKey, ApprovalRequest['action'], IdeaRecord, string, ApprovalRequest['payload'], number, Citation[], ApprovalRequest['status'], number, string?, string?][] = [
    ['facilitator', 'post_comment', sub[3], 'Post an AI-labelled discussion prompt', { text: 'What would the pilot need to show in 8 weeks for you to scale it? Agree the one KPI that proves it.' }, 0.71, [knowCite(k('KN-0093'))], 'Pending', 1],
    ['facilitator', 'post_comment', sub[9], 'Post an AI-labelled discussion prompt', { text: 'Who owns the process today, and have they seen this idea? A named owner is the strongest predictor of adoption.' }, 0.64, [knowCite(k('KN-0053'))], 'Pending', 0],
    ['devils-advocate', 'create_action_item', sub[5], 'Create action item: validate the baseline with Finance', { text: 'Validate the cost baseline with Finance before evaluation', owner: sub[5]?.author, due: daysAgo(-10) }, 0.68, [knowCite(k('KN-0019'))], 'Pending', 1],
    ['devils-advocate', 'create_action_item', sub[12], 'Create action item: list dependencies and fallbacks', { text: 'List external dependencies with a fallback for each', owner: sub[12]?.author, due: daysAgo(-14) }, 0.52, [knowCite(k('KN-0012'))], 'Pending', 2],
    ['portfolio-advisor', 'send_reminder', inEval[0], 'Remind evaluators about an overdue evaluation', { recipients: inEval[0]?.evaluators?.length ? inEval[0].evaluators : ['Lakshmi Krishnan'] }, 0.83, [ideaCite(inEval[0])], 'Pending', 0],
    ['decision-advisor', 'recommend_decision', tower, 'Recommend: Accept, with the open risks as delivery conditions', undefined, 0.84, [ideaCite(tower), knowCite(k('KN-0081'))], 'Pending', 1],
    ['decision-advisor', 'recommend_decision', forDecision[3] ?? tower, 'Recommend: Park until the dependencies are in place', undefined, 0.61, [ideaCite(forDecision[3] ?? tower)], 'Pending', 3],
    ['facilitator', 'post_comment', sub[20], 'Post an AI-labelled discussion prompt', { text: 'Could this reuse the route optimisation engine already live in Pune?' }, 0.77, [knowCite(k('KN-0024'))], 'Approved', 6, 'Nabajyoti'],
    ['devils-advocate', 'create_action_item', sub[25], 'Create action item: confirm supplier data sharing', { text: 'Confirm suppliers can share the data the solution needs', owner: sub[25]?.author, due: daysAgo(-3) }, 0.7, [knowCite(k('KN-0066'))], 'Approved', 9, 'Priya Sharma'],
    ['facilitator', 'post_comment', sub[30], 'Post an AI-labelled discussion prompt', { text: 'Have we tried this before? The Kaizen archive lists a similar suggestion from 2021.' }, 0.41, [knowCite(k('KN-0126'))], 'Rejected', 11, 'Nabajyoti', 'Low confidence and the archive item is not about this process.'],
    ['decision-advisor', 'recommend_decision', byStatus(['Rejected'])[0] ?? tower, 'Recommend: Reject, value does not offset the delivery risk', undefined, 0.66, [ideaCite(byStatus(['Rejected'])[0] ?? tower)], 'Approved', 20, 'Arvind Menon'],
    ['portfolio-advisor', 'send_reminder', inEval[1] ?? tower, 'Remind evaluators about an overdue evaluation', { recipients: ['Sanjay Gupta'] }, 0.79, [ideaCite(inEval[1] ?? tower)], 'Rejected', 4, 'Nabajyoti', 'Already chased in person this week.'],
  ]
  const approvals: ApprovalRequest[] = []
  specs.forEach(([agent, action, i, proposal, payload, confidence, sources, status, day, by, reason], x) => {
    if (!i) return
    n++
    const runId = `RUN-${String(n).padStart(5, '0')}`
    const at = `${daysAgo(day)}T${String(9 + (x % 8)).padStart(2, '0')}:20:00`
    const id = `AP-${String(x + 1).padStart(4, '0')}`
    approvals.push({ id, agent, runId, at, action, target: { kind: 'idea', id: i.id, title: i.title }, proposal, payload, confidence, sources, approverRoles: APPROVERS[action], status, decidedBy: by, decidedAt: by ? `${daysAgo(Math.max(0, day - 1))}T11:05:00` : undefined, reason })
    runs.push({ id: runId, agent, agentVersion: AGENT_BY_KEY[agent].version, at, triggeredBy: action === 'send_reminder' ? 'Scheduled' : action === 'recommend_decision' ? 'Arvind Menon' : 'Nabajyoti', trigger: action === 'send_reminder' ? 'Scheduled' : 'User', target: { kind: 'idea', id: i.id, title: i.title }, tools: [action], status: status === 'Pending' ? 'Awaiting approval' : 'Succeeded', durationMs: Math.round(between(600, 2400)), confidence, sources, output: `${proposal}${status === 'Pending' ? ' (waiting for a person)' : ` (${status.toLowerCase()} by ${by})`}`, retries: 0, approvalId: id })
    if (by) events.push({ id: `GE-S-${id}`, at: `${daysAgo(Math.max(0, day - 1))}T11:05:00`, actor: by, kind: status === 'Approved' ? 'approval' : 'rejection', agent, detail: `${status} ${AGENT_BY_KEY[agent].name}: ${proposal} on ${i.id}${reason ? `. Reason: ${reason}` : ''}`, ref: { kind: 'approval', id } })
  })

  events.push({ id: 'GE-S-CFG1', at: `${daysAgo(18)}T10:00:00`, actor: 'Nabajyoti', role: 'Administrator', kind: 'config-change', agent: 'decision-advisor', detail: 'Raised the confidence threshold from 50% to 60%. Reason: decision recommendations below 60% were overridden 70% of the time.', before: { minConfidence: 0.5 }, after: { minConfidence: 0.6 } })
  events.push({ id: 'GE-S-CFG2', at: `${daysAgo(9)}T16:30:00`, actor: 'Nabajyoti', role: 'Administrator', kind: 'config-change', agent: 'facilitator', detail: 'Required approval before posting comments. Reason: moderators want to review AI prompts in open discussions.', before: { approval: 'Advisory only' }, after: { approval: 'Approval before write' } })

  runs.sort((a, b) => a.at.localeCompare(b.at))
  return { runs, approvals, events }
}

export const SEED_GOVERNANCE = generate()
export const GOVERNANCE_TODAY = APP_TODAY
