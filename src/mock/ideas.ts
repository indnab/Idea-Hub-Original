import { APP_TODAY, ageInDays, daysAgo } from '../domain/dates'
import { hubPhase, type HubPhase } from '../domain/ideahub'
import { emptyIdea, type IdeaRecord, type IdeaStatus, type InnovationCategory } from '../domain/idea'
import type { FunctionId, IdeaHub, ThemeId } from '../domain/types'
import { SEED_HUBS } from './ideahubs'
import { PERSON_BY_ID } from './catalog'

/**
 * Seed ideas, generated deterministically so every screen shows the same numbers.
 * Each seed IdeaHub gets exactly `ideaCount` ideas, with statuses that fit its phase
 * (an IdeaHub still collecting ideas has no accepted ideas; a completed one has implementations).
 * Total potential value of approved ideas is scaled to ₹12.4 Cr and realised value to ₹4.8 Cr.
 */

/* ---------- Deterministic random ---------- */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20261208)
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
const between = (a: number, b: number) => a + rand() * (b - a)
const round1 = (n: number) => Math.round(n * 10) / 10

/* ---------- Vocabulary ---------- */
interface Concept {
  name: string
  problem: string
  solution: string
  category: InnovationCategory
}

const CONCEPTS: Record<ThemeId, Concept[]> = {
  'supply-chain': [
    { name: 'AI route optimisation', problem: 'Trucks run part-empty and routes are planned by hand', solution: 'An AI engine builds optimised loads and routes each day', category: 'Cost reduction' },
    { name: 'Demand forecasting with machine learning', problem: 'Forecast errors lead to stock-outs and excess inventory', solution: 'Machine-learning forecasts using orders, seasonality and market signals', category: 'Digital transformation' },
    { name: 'Supplier risk early-warning', problem: 'Supplier disruptions are discovered too late', solution: 'Monitor supplier news, finances and delivery data to flag risk early', category: 'Process improvement' },
    { name: 'Smart dock scheduling', problem: 'Trucks queue at the gate and we pay detention', solution: 'Carriers book dock slots online and the plant sequences unloading', category: 'Process improvement' },
    { name: 'Supplier milk-runs', problem: 'Each supplier delivers separately in part loads', solution: 'Scheduled milk-run routes collect from clustered suppliers', category: 'Cost reduction' },
    { name: 'Real-time shipment visibility', problem: 'We cannot see where shipments are', solution: 'A control tower tracks every shipment and predicts delays', category: 'Digital transformation' },
    { name: 'Returnable packaging pool', problem: 'One-way packaging is costly and wasteful', solution: 'A shared pool of returnable crates with suppliers', category: 'Sustainability' },
    { name: 'Inventory optimisation', problem: 'Safety stock is set by rule of thumb', solution: 'Optimise safety stock by item using demand variability', category: 'Cost reduction' },
    { name: 'Freight tender consolidation', problem: 'Freight is bought lane by lane in small contracts', solution: 'One annual tender across plants with bundled lanes', category: 'Cost reduction' },
    { name: 'Warehouse automation', problem: 'Picking is manual and error-prone', solution: 'Automated storage and pick-to-light in the main warehouse', category: 'Process improvement' },
  ],
  sustainability: [
    { name: 'Rooftop solar PPA', problem: 'Grid electricity is expensive and carbon-intensive', solution: 'Rooftop solar through a power purchase agreement', category: 'Sustainability' },
    { name: 'Compressed-air leak programme', problem: 'Compressed-air leaks waste energy every shift', solution: 'Ultrasonic leak surveys with a fix-it-fast team', category: 'Sustainability' },
    { name: 'Machine-level energy monitoring', problem: 'Energy is only measured on the monthly bill', solution: 'Smart meters and AI alerts on the largest loads', category: 'Sustainability' },
    { name: 'Water recycling', problem: 'Fresh water use is rising with production', solution: 'Treat and reuse process water', category: 'Sustainability' },
    { name: 'EV fleet for local deliveries', problem: 'Diesel vans drive emissions and fuel cost', solution: 'Switch local delivery vans to electric', category: 'Sustainability' },
    { name: 'Waste-to-value partnerships', problem: 'Production waste goes to landfill', solution: 'Sell or recycle waste streams with partners', category: 'Sustainability' },
    { name: 'Heat recovery from furnaces', problem: 'Furnace exhaust heat is wasted', solution: 'Recover exhaust heat to preheat air and water', category: 'Sustainability' },
    { name: 'Low-carbon packaging', problem: 'Packaging uses virgin plastic', solution: 'Move to recycled and recyclable packaging', category: 'Sustainability' },
  ],
  'customer-experience': [
    { name: 'GenAI agent assist', problem: 'Agents search several systems for answers', solution: 'A GenAI assistant suggests answers during the call', category: 'Customer experience' },
    { name: 'WhatsApp self-service', problem: 'Customers wait on the phone for simple questions', solution: 'A WhatsApp assistant answers common questions 24/7', category: 'Customer experience' },
    { name: 'Proactive delivery updates', problem: 'Customers call to ask where their order is', solution: 'Automatic delivery updates by SMS and WhatsApp', category: 'Customer experience' },
    { name: 'Warranty claim automation', problem: 'Warranty claims take weeks to resolve', solution: 'Digital claims with photo upload and automatic checks', category: 'Process improvement' },
    { name: 'Voice-of-customer analytics', problem: 'Complaint patterns are not analysed', solution: 'AI groups complaints by theme and root cause', category: 'Digital transformation' },
    { name: 'Dealer service portal', problem: 'Dealers struggle to get answers and parts', solution: 'A dealer portal for orders, parts and technical help', category: 'Customer experience' },
    { name: 'Customer onboarding journey', problem: 'New customers drop off in the first month', solution: 'A guided onboarding journey with check-ins', category: 'Customer experience' },
  ],
  'operational-excellence': [
    { name: 'Predictive maintenance', problem: 'Unplanned breakdowns stop the line', solution: 'Vibration sensors and AI predict failures days ahead', category: 'Process improvement' },
    { name: 'AI vision inspection', problem: 'Defects are found at final inspection', solution: 'Cameras with AI detect defects at the source', category: 'Process improvement' },
    { name: 'Quick changeover (SMED)', problem: 'Changeovers take too long', solution: 'Standardise and externalise changeover steps', category: 'Process improvement' },
    { name: 'Digital work instructions', problem: 'Operators work from outdated paper SOPs', solution: 'Tablet-based work instructions with videos', category: 'Digital transformation' },
    { name: 'OEE dashboard', problem: 'Line performance is reported days late', solution: 'Live OEE dashboards at every line', category: 'Digital transformation' },
    { name: 'Scrap reduction programme', problem: 'Scrap rates vary by shift', solution: 'Statistical process control with shift-level targets', category: 'Cost reduction' },
    { name: 'Automated guided vehicles', problem: 'Material is moved by forklift with long waits', solution: 'AGVs move material between stores and lines', category: 'Process improvement' },
    { name: 'Energy-aware production scheduling', problem: 'Production runs at peak tariff hours', solution: 'Schedule energy-heavy jobs off-peak', category: 'Cost reduction' },
  ],
  'digital-ai': [
    { name: 'GenAI document assistant', problem: 'Staff spend hours drafting standard documents', solution: 'A GenAI assistant drafts documents from templates', category: 'Digital transformation' },
    { name: 'Invoice processing automation', problem: 'Invoices are keyed in by hand', solution: 'AI reads invoices and matches them to orders', category: 'Digital transformation' },
    { name: 'Enterprise knowledge chatbot', problem: 'People cannot find policies and procedures', solution: 'A chatbot answers questions from internal documents', category: 'Digital transformation' },
    { name: 'Sales forecasting with AI', problem: 'Sales forecasts are built in spreadsheets', solution: 'An AI model forecasts sales by region and product', category: 'Digital transformation' },
    { name: 'IT service desk bot', problem: 'Simple IT tickets wait days', solution: 'A bot resolves password and access requests', category: 'Process improvement' },
    { name: 'Data quality monitoring', problem: 'Master data errors cause rework', solution: 'Automated checks flag master-data errors daily', category: 'Process improvement' },
    { name: 'Contract analytics', problem: 'Contract terms are hard to find', solution: 'AI extracts key terms and renewal dates from contracts', category: 'Digital transformation' },
  ],
  'product-innovation': [
    { name: 'Connected product telemetry', problem: 'We do not know how customers use our products', solution: 'Add connectivity and usage analytics to products', category: 'New product or service' },
    { name: 'Subscription service offer', problem: 'Revenue is one-off at the point of sale', solution: 'Offer maintenance and upgrades as a subscription', category: 'Business model' },
    { name: 'Design for cost', problem: 'Product cost is fixed late in design', solution: 'Cost targets and teardown reviews early in design', category: 'Cost reduction' },
    { name: 'Rapid prototyping lab', problem: 'Prototypes take months', solution: '3D printing and a rapid prototyping lab', category: 'New product or service' },
    { name: 'Modular product platform', problem: 'Too many unique parts per variant', solution: 'A modular platform shared across variants', category: 'New product or service' },
    { name: 'Customer co-creation panel', problem: 'Concepts are tested late with customers', solution: 'A standing customer panel tests concepts early', category: 'New product or service' },
  ],
  'employee-experience': [
    { name: 'Digital onboarding', problem: 'New joiners take months to become productive', solution: 'A digital onboarding journey with a buddy', category: 'Process improvement' },
    { name: 'Skills marketplace', problem: 'Skills are hidden inside teams', solution: 'An internal marketplace for projects and skills', category: 'Business model' },
    { name: 'HR self-service app', problem: 'Simple HR requests take days', solution: 'A mobile app for leave, payslips and requests', category: 'Digital transformation' },
    { name: 'Wellbeing programme', problem: 'Burnout and absence are rising', solution: 'A wellbeing programme with flexible support', category: 'Process improvement' },
    { name: 'Recognition platform', problem: 'Good work goes unrecognised', solution: 'Peer-to-peer recognition with small rewards', category: 'Process improvement' },
    { name: 'Hybrid collaboration spaces', problem: 'Office days are not productive', solution: 'Redesign office space for collaboration', category: 'Process improvement' },
  ],
}

const AREAS: Record<FunctionId, string[]> = {
  manufacturing: ['Pune plant', 'Chennai plant', 'the paint shop', 'press shop', 'engine assembly', 'all plants', 'the machining line', 'Sanand plant'],
  procurement: ['indirect spend', 'packaging suppliers', 'raw materials', 'tail spend', 'the supplier base', 'MRO purchases'],
  logistics: ['outbound deliveries', 'inbound freight', 'the North region', 'spare parts distribution', 'inter-plant transfers', 'export shipments', 'the central warehouse'],
  'sales-marketing': ['dealer sales', 'key accounts', 'the online channel', 'rural markets', 'pricing'],
  finance: ['accounts payable', 'month-end close', 'credit control', 'expense claims'],
  it: ['the service desk', 'shared services', 'the data platform', 'enterprise apps', 'all functions'],
  rnd: ['the 2028 range', 'premium products', 'entry-level products', 'the test lab'],
  hr: ['new joiners', 'shop-floor teams', 'graduate hires', 'all employees', 'managers'],
  'customer-service': ['the contact centre', 'warranty claims', 'dealer support', 'after-sales service', 'B2B customers'],
}

const AUTHORS = ['Priya Sharma', 'Rahul Verma', 'Ananya Iyer', 'Vikram Singh', 'Neha Kapoor', 'Arjun Mehta', 'Kavita Rao', 'Sanjay Gupta', 'Meera Nair', 'Rohan Das', 'Aisha Khan', 'Karthik Reddy', 'Pooja Joshi', 'Amit Patel', 'Sneha Kulkarni', 'Deepak Menon', 'Ritu Agarwal', 'Manish Tiwari', 'Divya Pillai', 'Suresh Babu', 'Farhan Ali', 'Lakshmi Krishnan', 'Nikhil Bansal', 'Swati Mishra', 'Harish Kumar', 'Anjali Desai', 'Gaurav Saxena', 'Tanvi Shah']

/* ---------- Status mix by IdeaHub phase ---------- */
type Mix = [IdeaStatus, number][]
const MIX: Record<HubPhase, Mix> = {
  'Not started': [],
  'Submissions open': [
    ['Submitted', 0.9],
    ['Shortlisted', 0.1],
  ],
  Voting: [['Submitted', 1]],
  Evaluation: [
    ['NotShortlisted', 0.55],
    ['InEvaluation', 0.33],
    ['ForDecision', 0.12],
  ],
  Decision: [
    ['NotShortlisted', 0.56],
    ['ForDecision', 0.16],
    ['MoreInfoRequested', 0.04],
    ['Accepted', 0.08],
    ['Rejected', 0.1],
    ['Parked', 0.06],
  ],
  Completed: [
    ['NotShortlisted', 0.7],
    ['Rejected', 0.12],
    ['Parked', 0.06],
    ['Accepted', 0.02],
    ['InImplementation', 0.04],
    ['Implemented', 0.06],
  ],
}

function statusesFor(hub: IdeaHub): IdeaStatus[] {
  const mix = MIX[hubPhase(hub)]
  const out: IdeaStatus[] = []
  for (const [status, share] of mix) for (let i = 0; i < Math.round(share * hub.ideaCount); i++) out.push(status)
  while (out.length < hub.ideaCount) out.push(mix[0][0])
  return out.slice(0, hub.ideaCount).sort(() => rand() - 0.5)
}

const EVALUATED: IdeaStatus[] = ['InEvaluation', 'ForDecision', 'MoreInfoRequested', 'Accepted', 'Rejected', 'Parked', 'InImplementation', 'Implemented']
const APPROVED: IdeaStatus[] = ['Accepted', 'InImplementation', 'Implemented']

/** Hand-placed ideas referenced by notifications and the wireframes. */
const HERO: { hubId: string; title: string; concept: string; status: IdeaStatus; netScore: number; author?: string; fn: FunctionId; feasibility: number; impact: number }[] = [
  { hubId: 'IH-0005', title: 'AI-enabled Logistics Control Tower', concept: 'Real-time shipment visibility', status: 'ForDecision', netScore: 4.5, fn: 'logistics', feasibility: 4.1, impact: 4.7 },
  { hubId: 'IH-0005', title: 'Intelligent Procurement & Sourcing', concept: 'Freight tender consolidation', status: 'ForDecision', netScore: 4.2, author: 'Nabajyoti', fn: 'procurement', feasibility: 4.0, impact: 4.3 },
  { hubId: 'IH-0005', title: 'Warehouse Automation', concept: 'Warehouse automation', status: 'ForDecision', netScore: 3.8, fn: 'logistics', feasibility: 3.2, impact: 4.2 },
]

/** The demo user's own ideas, at different stages, so My Ideas has something in every tab. */
const OWN: { hubId: string; concept: string; area: string; status: IdeaStatus }[] = [
  { hubId: 'IH-0012', concept: 'Smart dock scheduling', area: 'the central warehouse', status: 'Submitted' },
  { hubId: 'IH-0015', concept: 'Contract analytics', area: 'shared services', status: 'Submitted' },
  { hubId: 'IH-0008', concept: 'Invoice processing automation', area: 'accounts payable', status: 'InEvaluation' },
  { hubId: 'IH-0005', concept: 'Supplier milk-runs', area: 'inbound freight', status: 'MoreInfoRequested' },
  { hubId: 'IH-0001', concept: 'Energy-aware production scheduling', area: 'Pune plant', status: 'Implemented' },
  { hubId: 'IH-0002', concept: 'Proactive delivery updates', area: 'B2B customers', status: 'NotShortlisted' },
]

function windowDate(hub: IdeaHub): string {
  const start = ageInDays(hub.schedule.submissionStart)
  const end = Math.max(0, ageInDays(hub.schedule.submissionEnd))
  return daysAgo(Math.round(between(end + 1, start)))
}

function buildIdea(hub: IdeaHub, status: IdeaStatus, concept: Concept, area: string, author: string, fn: FunctionId): IdeaRecord {
  const submittedAt = windowDate(hub)
  const evaluated = EVALUATED.includes(status)
  const feasibility = round1(between(2.2, 4.8))
  const impactScore = round1(between(2.0, 4.9))
  const base = emptyIdea(author, hub.id)
  const statusAge = Math.min(ageInDays(submittedAt), Math.max(0, ageInDays(hub.schedule.submissionEnd)) + Math.round(between(2, 30)))
  return {
    ...base,
    title: `${concept.name} for ${area}`,
    concept: concept.name,
    problem: `${concept.problem} in ${area}, which adds cost and slows us down.`,
    challenges: [concept.problem],
    rootCause: '',
    solution: `${concept.solution} in ${area}. Start with a pilot, measure the results, then scale.`,
    benefits: ['Lower cost', 'Faster, more reliable process'],
    fn,
    theme: (hub.theme || 'operational-excellence') as ThemeId,
    category: concept.category,
    status,
    createdAt: submittedAt,
    updatedAt: daysAgo(statusAge),
    submittedAt,
    statusSince: daysAgo(statusAge),
    version: 1,
    duplicateReviewed: true,
    aiContentReviewed: true,
    votes: Math.round(between(3, 60) * (impactScore / 3)),
    feasibility,
    impactScore,
    netScore: evaluated ? round1(Math.min(5, Math.max(1, feasibility * 0.4 + impactScore * 0.6 + between(-0.3, 0.3)))) : undefined,
    potentialCr: round1(between(0.2, 2.5) * (impactScore / 3)),
    realizedCr: 0,
    evaluationsDone: evaluated ? (status === 'InEvaluation' ? Math.floor(between(0, 2)) : 3) : 0,
    evaluators: evaluated ? hub.evaluators.slice(0, 3).map((id) => PERSON_BY_ID[id]?.name ?? id) : [],
  }
}

function generate(): IdeaRecord[] {
  const ideas: IdeaRecord[] = []
  const used = new Set<string>()
  for (const hub of SEED_HUBS) {
    if (!hub.theme || !hub.fn || hub.schedule.submissionStart > APP_TODAY) continue
    const statuses = statusesFor(hub)
    const heroes = HERO.filter((h) => h.hubId === hub.id)
    const own = OWN.filter((o) => o.hubId === hub.id)
    statuses.forEach((status, i) => {
      const theme = hub.theme as ThemeId
      const hero = heroes[i]
      const mine = !hero ? own[i - heroes.length] : undefined
      if (hero) {
        const concept = CONCEPTS[theme].find((c) => c.name === hero.concept) ?? CONCEPTS[theme][0]
        const idea = buildIdea(hub, hero.status, concept, 'all plants', hero.author ?? pick(AUTHORS), hero.fn)
        ideas.push({ ...idea, title: hero.title, netScore: hero.netScore, feasibility: hero.feasibility, impactScore: hero.impact, evaluationsDone: 3 })
        used.add(hero.title)
        return
      }
      if (mine) {
        const concept = CONCEPTS[theme].find((c) => c.name === mine.concept) ?? CONCEPTS[theme][0]
        ideas.push(buildIdea(hub, mine.status, concept, mine.area, 'Nabajyoti', hub.fn as FunctionId))
        used.add(`${mine.concept} for ${mine.area}`)
        return
      }
      // Mostly the IdeaHub's own function, sometimes a neighbouring one.
      const fn: FunctionId = rand() < 0.7 ? (hub.fn as FunctionId) : pick(Object.keys(AREAS) as FunctionId[])
      let concept = pick(CONCEPTS[theme])
      let area = pick(AREAS[fn])
      for (let tries = 0; used.has(`${concept.name} for ${area}`) && tries < 12; tries++) {
        concept = pick(CONCEPTS[theme])
        area = pick(AREAS[fn])
      }
      used.add(`${concept.name} for ${area}`)
      ideas.push(buildIdea(hub, status, concept, area, pick(AUTHORS), fn))
    })
  }

  buildShowcase(ideas)

  // Scale value so the portfolio totals match the executive figures (₹12.4 Cr potential, ₹4.8 Cr realised).
  const approved = ideas.filter((i) => APPROVED.includes(i.status))
  const rawPotential = approved.reduce((s, i) => s + (i.potentialCr ?? 0), 0)
  for (const i of approved) i.potentialCr = Math.round(((i.potentialCr ?? 0) / rawPotential) * 12.4 * 100) / 100
  const delivering = ideas.filter((i) => i.status === 'Implemented' || i.status === 'InImplementation')
  const rawRealised = delivering.reduce((s, i) => s + (i.potentialCr ?? 0) * (i.status === 'Implemented' ? 0.8 : 0.25), 0)
  for (const i of delivering) i.realizedCr = Math.round((((i.potentialCr ?? 0) * (i.status === 'Implemented' ? 0.8 : 0.25)) / rawRealised) * 4.8 * 100) / 100

  // Ids in submission order (BR-IDE-04).
  ideas.sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? '') || a.title.localeCompare(b.title))
  ideas.forEach((idea, n) => (idea.id = `IDEA-${String(n + 1).padStart(4, '0')}`))
  return ideas
}

/**
 * Collaboration history on two showcase ideas, so the workspace has threads, action items and
 * versions to show: the control tower (in decision) and a live idea the demo user contributes to.
 */
function addCollaboration(ideas: IdeaRecord[]) {
  const tower = ideas.find((i) => i.title === 'AI-enabled Logistics Control Tower')
  if (tower) {
    const d0 = ageInDays(tower.submittedAt ?? APP_TODAY)
    const at = (back: number) => daysAgo(Math.max(1, d0 - back))
    tower.problem = 'We spend about ₹48 Cr a year on outbound logistics. Shipments are tracked by phone and email, so delays are found late and fixed with premium freight (₹3.1 Cr last year).'
    tower.challenges = ['No real-time visibility of shipments', 'Frequent expedited (premium) shipments', 'Customers call to ask where orders are']
    tower.rootCause = 'There is no single view of demand and shipments, so problems are found late and fixed with costly expedites.'
    tower.solution = 'Build a control tower that tracks every outbound shipment in real time using carrier and GPS feeds, predicts delays and alerts planners early so they can re-plan instead of paying for expedites. Pilot on the 12 busiest lanes from the Pune plant for 10 weeks, then roll out. Owned by Logistics with IT support.'
    tower.benefits = ['Lower premium freight: about ₹1.9–3.8 Cr a year', 'On-time-in-full delivery above 95%', 'Fewer "where is my order" calls']
    tower.metrics = [
      { id: 't-m1', name: 'Premium freight spend', target: '-35% within 9 months' },
      { id: 't-m2', name: 'On-time-in-full delivery', target: '≥ 95%' },
      { id: 't-m3', name: 'Shipments tracked in real time', target: '≥ 90%' },
    ]
    tower.considerations = ['Carrier onboarding and data-sharing agreements', 'Integration with ERP and the transport management system', 'Clear escalation rules for alerts', 'Validate: most carriers can share GPS or milestone data (survey the carriers that move 80% of volume)']
    tower.category = 'Digital transformation'
    tower.contributors = [
      { name: 'Ananya Iyer', title: 'Head of Logistics Analytics', permission: 'Edit' },
      { name: 'Karthik Reddy', title: 'Chief Architect', permission: 'Comment' },
      { name: 'Kavita Rao', title: 'Finance Controller', permission: 'Comment' },
    ]
    const v1 = { ...tower, solution: 'Track shipments in real time and alert planners about delays.', benefits: ['Fewer expedited shipments'], metrics: [], considerations: [], challenges: tower.challenges.slice(0, 1) }
    const v2 = { ...tower, considerations: tower.considerations.slice(0, 3), metrics: tower.metrics.slice(0, 2) }
    const snap = (x: IdeaRecord) => ({ title: x.title, problem: x.problem, challenges: [...x.challenges], rootCause: x.rootCause, solution: x.solution, benefits: [...x.benefits], fn: x.fn, category: x.category, metrics: x.metrics.map((m) => ({ ...m })), considerations: [...x.considerations], theme: x.theme, hubId: x.hubId })
    tower.versions = [
      { no: 1, at: at(0), author: tower.author, summary: 'First draft', aiAssisted: false, snapshot: snap(v1) },
      { no: 2, at: at(-3), author: 'Ananya Iyer', summary: 'Expanded the solution with a lane pilot; added metrics and considerations', aiAssisted: true, snapshot: snap(v2) },
      { no: 3, at: at(-6), author: tower.author, summary: 'Added carrier data validation (from Challenge Assumptions) and the on-time metric', aiAssisted: true, snapshot: snap(tower) },
    ]
    tower.comments = [
      { id: 'tc1', author: 'Kavita Rao', at: at(-2), text: 'The ₹3.1 Cr premium freight figure: does it include air freight for spares? That was ₹0.6 Cr on its own.' },
      { id: 'tc2', author: tower.author, at: at(-2), parentId: 'tc1', text: 'Good catch. It excludes air; I kept the case to road freight to be conservative.' },
      { id: 'tc3', author: 'Kavita Rao', at: at(-3), parentId: 'tc1', text: 'Then the estimate is fine. Marking this resolved.' },
      { id: 'tc4', author: 'Karthik Reddy', at: at(-4), text: '@Ananya Iyer which carriers can send GPS feeds today? The TMS can take an API, but we need at least the top five.' },
      { id: 'tc5', author: 'Ananya Iyer', at: at(-5), parentId: 'tc4', text: 'Four of the top five have APIs. The fifth sends milestone emails; we can parse those for the pilot.' },
    ]
    tower.comments[0].resolved = true
    tower.actionItems = [
      { id: 'ta1', title: 'Confirm carrier API access for the top 5 carriers', owner: 'Ananya Iyer', due: at(-8), done: true, createdBy: 'Karthik Reddy', at: at(-4) },
      { id: 'ta2', title: 'Validate premium freight baseline with finance', owner: 'Kavita Rao', due: at(-9), done: true, createdBy: tower.author, at: at(-2) },
      { id: 'ta3', title: 'Draft escalation rules for delay alerts', owner: tower.author, due: daysAgo(-10), done: false, createdBy: tower.author, at: at(-6) },
    ]
    tower.activity = [
      { id: 'tv1', at: at(0), actor: tower.author, kind: 'submitted', text: 'submitted the idea to Logistics Reimagined' },
      { id: 'tv2', at: at(-2), actor: 'Kavita Rao', kind: 'comment', text: 'asked about the premium freight baseline' },
      { id: 'tv3', at: at(-3), actor: 'Ananya Iyer', kind: 'edited', text: 'expanded the solution (version 2)' },
      { id: 'tv4', at: at(-3), actor: 'Kavita Rao', kind: 'resolved', text: 'resolved the baseline thread' },
      { id: 'tv5', at: at(-6), actor: tower.author, kind: 'ai', text: 'applied a Challenge Assumptions suggestion (version 3)' },
      { id: 'tv6', at: at(-8), actor: 'Ananya Iyer', kind: 'action-done', text: 'completed “Confirm carrier API access for the top 5 carriers”' },
    ]
    tower.impact = { lowCr: 1.9, highCr: 3.8, costLowCr: 1.0, costHighCr: 1.8, paybackMonths: [4, 12], confidence: 'High', baselineCr: 48, baselineSource: 'you', savingPct: [4, 8], method: '4–8% saving (benchmark for real-time logistics control towers) applied to a ₹48 Cr outbound logistics spend you provided.', kpis: tower.metrics.map((m) => `${m.name}: ${m.target}`) }
    tower.duplicateReviewed = true
  }

  // A live idea the demo user was invited to with edit access.
  const shared = ideas.find((i) => i.hubId === 'IH-0012' && i.status === 'Submitted' && i.author !== 'Nabajyoti' && i.concept === 'Warehouse automation') ?? ideas.find((i) => i.hubId === 'IH-0012' && i.status === 'Submitted' && i.author !== 'Nabajyoti')
  if (shared) {
    shared.author = 'Priya Sharma'
    shared.contributors = [
      { name: 'Nabajyoti', title: 'Innovation Office', permission: 'Edit' },
      { name: 'Vikram Singh', title: 'Director, Procurement', permission: 'Comment' },
    ]
    shared.comments = [{ id: 'sc1', author: 'Priya Sharma', at: daysAgo(2), text: '@Nabajyoti could you strengthen the business case before voting closes? The AI Enrichment tab has an impact estimator.' }]
    shared.actionItems = [{ id: 'sa1', title: 'Add a business impact estimate', owner: 'Nabajyoti', due: daysAgo(-5), done: false, createdBy: 'Priya Sharma', at: daysAgo(2) }]
    shared.activity = [
      { id: 'sv1', at: shared.submittedAt ?? daysAgo(10), actor: 'Priya Sharma', kind: 'submitted', text: 'submitted the idea to Transforming Supply Chain Through AI' },
      { id: 'sv2', at: daysAgo(2), actor: 'Priya Sharma', kind: 'contributor', text: 'invited Nabajyoti with edit access' },
    ]
  }
}

/**
 * The showcase idea: one complete story from an employee's problem to validated value, used to
 * open stakeholder demos (see docs/demo-script.md). Its review run, evaluations, decision, demand
 * and benefit entries are seeded in their own stores from SHOWCASE_* below.
 */
export const SHOWCASE_TITLE = 'Energy-aware production scheduling for the Pune plant'
export const SHOWCASE_DATES = {
  created: '2025-12-08',
  /** Unchanged from the generator, so seed idea ids (submission order) stay stable. */
  submitted: '2025-12-10',
  shortlisted: '2026-01-28',
  reviewed: '2026-01-30',
  evaluation: '2026-02-02',
  evaluated: '2026-02-13',
  implemented: '2026-09-30',
}

function buildShowcase(ideas: IdeaRecord[]) {
  const i = ideas.find((x) => x.author === 'Nabajyoti' && x.concept === 'Energy-aware production scheduling')
  if (!i) return
  const D = SHOWCASE_DATES
  const firstWords = 'Our electricity bill at the Pune plant keeps going up and a lot of it is because we run the heat-treatment furnaces and paint ovens during peak tariff hours. Could we schedule them better?'
  i.title = SHOWCASE_TITLE
  i.problem = 'The Pune plant spends about ₹8.6 Cr a year on electricity. Around 38% of energy-heavy jobs (heat treatment, paint-shop ovens, compressors) run in the 6–10 pm peak tariff window at ₹9.8 per kWh instead of ₹6.1 off-peak, because production is sequenced only for throughput.'
  i.challenges = ['Production schedules ignore the time-of-day tariff', 'No view of energy use per job or line', 'Planners fear that moving jobs will hurt on-time delivery']
  i.rootCause = 'Scheduling optimises only for throughput and due dates; energy cost is invisible to planners when they sequence jobs.'
  i.solution = 'Add an energy-aware scheduling engine to the plant MES. It uses the tariff calendar, sub-metered load per line and the order book to move energy-heavy jobs into off-peak windows without breaking due dates. Planners see the cost of each sequence and approve it. Pilot on the heat-treatment line for 8 weeks, extend to the paint shop and compressors, then roll out across all plants. Sequencing jobs by energy window also groups similar loads, which cuts furnace changeovers and raises overall equipment effectiveness (OEE).'
  i.benefits = ['Lower electricity cost: about ₹0.5–0.8 Cr a year', 'Lower peak demand charges and grid emissions', 'Higher overall equipment effectiveness (OEE) from fewer furnace changeovers', 'Planners see the energy cost of every schedule']
  i.metrics = [
    { id: 'sc-m1', name: 'Energy cost per vehicle', target: '-8% within 6 months' },
    { id: 'sc-m2', name: 'Energy-heavy load in peak hours', target: '≤ 15%' },
    { id: 'sc-m3', name: 'On-time production', target: '≥ 98%' },
  ]
  i.considerations = ['Sub-meter the heat-treatment line and paint ovens before the pilot (Energy Monitoring Playbook)', 'Data readiness: line load and tariff data are already in the MES historian; order book via the existing ERP interface', 'Shift-pattern change for two operators in the evening shift', 'Validate: furnace warm-up time does not cancel the tariff saving (meter one week of warm-ups)']
  i.category = 'Cost reduction'
  i.fn = 'manufacturing'
  i.theme = 'operational-excellence'
  i.createdAt = D.created
  i.submittedAt = D.submitted
  i.statusSince = D.implemented
  i.updatedAt = D.implemented
  i.votes = 58
  i.netScore = 4.3
  i.feasibility = 4.1
  i.impactScore = 4.6
  // Raw value before portfolio scaling (scaled to about ₹0.64 Cr, the midpoint of the estimate below).
  i.potentialCr = 2.6
  i.evaluationsDone = 3
  i.evaluators = ['Farhan Ali', 'Suresh Babu', 'Kavita Rao']
  i.contributors = [
    { name: 'Rohan Das', title: 'Plant Head, Pune', permission: 'Edit' },
    { name: 'Meera Nair', title: 'Sustainability Lead', permission: 'Comment' },
  ]
  i.origin = { problem: 'edited', challenges: 'ai', rootCause: 'ai', solution: 'edited', benefits: 'ai', metrics: 'edited', considerations: 'ai' }
  i.aiContentReviewed = true
  i.duplicateReviewed = true
  i.impact = { lowCr: 0.52, highCr: 0.77, costLowCr: 0.15, costHighCr: 0.25, paybackMonths: [3, 5], confidence: 'High', baselineCr: 8.6, baselineSource: 'you', savingPct: [6, 9], method: '6–9% saving (benchmark for tariff-aware scheduling) applied to the ₹8.6 Cr electricity spend you provided.', kpis: i.metrics.map((m) => `${m.name}: ${m.target}`) }
  i.executiveSummary = 'Move energy-heavy jobs at the Pune plant out of the peak tariff window with an MES scheduling engine. ₹0.5–0.8 Cr a year for ₹0.15–0.25 Cr, payback 3–5 months; piloted on heat treatment, then the paint shop.'
  i.conversation = [
    { id: 'sc-c1', from: 'user', blocks: [{ kind: 'text', text: firstWords }] },
    { id: 'sc-c2', from: 'ai', blocks: [{ kind: 'text', text: 'Good catch: peak-tariff energy is one of the most common hidden costs in plants. I’ve started a draft under Energy cost, Manufacturing. Roughly how much does the plant spend on electricity a year?' }], chips: ['About ₹8.6 Cr', 'Not sure'] },
    { id: 'sc-c3', from: 'user', blocks: [{ kind: 'text', text: 'About ₹8.6 Cr. Heat treatment and the paint ovens are the big loads.' }] },
    { id: 'sc-c4', from: 'ai', blocks: [{ kind: 'text', text: 'Then even a 6% saving is about ₹0.5 Cr a year. I think the root cause is that scheduling optimises for throughput only, so energy cost is invisible to planners. Does that match?' }, { kind: 'updates', fields: ['problem', 'rootCause'] }], chips: ["Yes, that's the root cause"] },
  ]
  i.assistant = { ...i.assistant, stage: 'done', spendCr: 8.6, scope: 'the Pune plant', turn: 6 }
  const snap = (x: IdeaRecord) => ({ title: x.title, problem: x.problem, challenges: [...x.challenges], rootCause: x.rootCause, solution: x.solution, benefits: [...x.benefits], fn: x.fn, category: x.category, metrics: x.metrics.map((m) => ({ ...m })), considerations: [...x.considerations], theme: x.theme, hubId: x.hubId })
  const v1 = { ...i, title: 'Schedule heavy jobs off-peak at Pune', solution: 'Move heat treatment and paint ovens to off-peak hours.', metrics: [], considerations: [] }
  const v2 = { ...i, considerations: i.considerations.slice(0, 3), metrics: i.metrics.slice(0, 2) }
  i.versions = [
    { no: 1, at: D.created, author: 'Nabajyoti', summary: 'First draft, created with the AI Idea Builder', aiAssisted: true, snapshot: snap(v1) },
    { no: 2, at: D.submitted, author: 'Nabajyoti', summary: 'Submitted to Cost Reduction Challenge 2025', aiAssisted: true, snapshot: snap(v2) },
    { no: 3, at: '2026-01-12', author: 'Rohan Das', summary: 'Added the on-time production guardrail and the warm-up validation step', aiAssisted: false, snapshot: snap(i) },
  ]
  i.comments = [
    { id: 'sc-k1', author: 'Meera Nair', at: '2025-12-15', text: 'Please use the agreed grid emission factor so the CO₂ saving matches the ESG report.' },
    { id: 'sc-k2', author: 'Nabajyoti', at: '2025-12-16', parentId: 'sc-k1', text: 'Done, the impact estimate now uses the ESG factor.', resolved: false },
    { id: 'sc-k3', author: 'Rohan Das', at: '2026-01-12', text: 'Planners will only accept this if on-time production is protected. I added it as a guardrail metric.' },
  ]
  i.comments[0].resolved = true
  i.actionItems = [{ id: 'sc-a1', title: 'Install temporary sub-meters on the heat-treatment line', owner: 'Rohan Das', due: '2026-03-20', done: true, createdBy: 'Nabajyoti', at: '2026-02-28' }]
  i.activity = [
    { id: 'sc-v1', at: D.created, actor: 'Nabajyoti', kind: 'created', text: 'created the idea with the AI Idea Builder' },
    { id: 'sc-v2', at: D.created, actor: 'Nabajyoti', kind: 'ai', text: 'saved a business impact estimate of ₹0.52–0.77 Cr a year' },
    { id: 'sc-v3', at: D.submitted, actor: 'Nabajyoti', kind: 'submitted', text: 'submitted the idea to Cost Reduction Challenge 2025' },
    { id: 'sc-v4', at: '2025-12-11', actor: 'Nabajyoti', kind: 'contributor', text: 'invited Rohan Das with edit access and Meera Nair to comment' },
    { id: 'sc-v5', at: '2026-01-12', actor: 'Rohan Das', kind: 'edited', text: 'added the on-time production guardrail (version 3)' },
    { id: 'sc-v6', at: D.shortlisted, actor: 'Priya Sharma', kind: 'status', text: 'moved the idea to shortlisted (58 votes, average 4.6★)' },
    { id: 'sc-v7', at: D.reviewed, actor: 'Priya Sharma', kind: 'ai', text: 'ran the Multi-Agent Review Board on version 3' },
    { id: 'sc-v8', at: D.evaluation, actor: 'Priya Sharma', kind: 'status', text: 'started evaluation with Farhan Ali, Suresh Babu and Kavita Rao' },
    { id: 'sc-v9', at: D.evaluated, actor: 'Priya Sharma', kind: 'status', text: 'closed evaluation with 3 of 3 evaluations; net score 4.3, sent for decision' },
    { id: 'sc-v10', at: D.implemented, actor: 'Arvind Menon', kind: 'status', text: 'marked the demand as delivered; benefits are validated monthly' },
  ]
}

const generated = generate()
addCollaboration(generated)

export const SEED_IDEAS: IdeaRecord[] = generated

/** The idea the demo user was invited to (used by notifications). */
export const SHARED_IDEA = SEED_IDEAS.find((i) => i.author === 'Priya Sharma' && i.contributors.some((c) => c.name === 'Nabajyoti'))

/** Id of the showcase idea (assigned in submission order, so looked up by title). */
export const SHOWCASE_ID = SEED_IDEAS.find((i) => i.title === SHOWCASE_TITLE)?.id ?? 'IDEA-0029'
