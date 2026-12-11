import type { InnovationCategory } from '../../domain/idea'
import type { FunctionId, ThemeId } from '../../domain/types'

/**
 * Knowledge the simulated Idea Assistant reasons with. Each problem domain describes typical
 * challenges, root causes (with cue words that point to them), solution patterns with benchmark
 * savings, and the risks those patterns usually carry. A real model would ground on the
 * Knowledge Hub; the mock picks and combines these based on what the user actually says.
 */

export interface RootCause {
  text: string
  /** Words in the user's challenges that point to this cause. */
  cues: string[]
}

export interface AssumptionPattern {
  assumption: string
  challenge: string
  evidence: string
  test: string
}

export interface SolutionPattern {
  id: string
  title: string
  /** {scope} and {segment} are filled from the conversation. */
  summary: string
  /** Words that make this solution a good fit. */
  cues: string[]
  effort: 'Low' | 'Medium' | 'High'
  /** Benchmark saving on the baseline, percent. */
  savingPct: [number, number]
  /** One-off cost, ₹ crore. */
  costCr: [number, number]
  pros: string[]
  cons: string[]
  assumptions: AssumptionPattern[]
  considerations: string[]
  metrics: { name: string; target: string }[]
  /** Short noun phrase for titles, e.g. "AI load and route optimisation". */
  titleNoun: string
}

export interface ProblemDomain {
  id: string
  /** "logistics cost" */
  subject: string
  keywords: string[]
  theme: ThemeId
  fn: FunctionId
  category: InnovationCategory
  /** Typical annual baseline (₹ crore) if the user doesn't say. */
  baselineCr: number
  baselineLabel: string
  /** Segments the user may name, mapped to a label. */
  segments: { cues: string[]; label: string }[]
  contextQuestion: string
  contextChips: string[]
  challenges: string[]
  rootCauses: RootCause[]
  solutions: SolutionPattern[]
  benefitTemplates: string[]
  outcome: string
}

export const DOMAINS: ProblemDomain[] = [
  {
    id: 'logistics',
    subject: 'logistics cost',
    keywords: ['logistic', 'freight', 'transport', 'shipping', 'shipment', 'truck', 'delivery', 'deliveries', 'route', 'fleet', 'distribution', 'supply chain', 'load', 'lane', 'carrier', 'warehouse', 'picking', 'dock', 'inventory'],
    theme: 'supply-chain',
    fn: 'logistics',
    category: 'Cost reduction',
    baselineCr: 40,
    baselineLabel: 'logistics spend',
    segments: [
      { cues: ['inbound', 'supplier', 'vendor'], label: 'inbound freight from suppliers' },
      { cues: ['outbound', 'customer', 'dealer', 'distribution'], label: 'outbound deliveries to customers' },
      { cues: ['inter-plant', 'between plants', 'interplant', 'plant to plant', 'transfer'], label: 'transfers between plants' },
      { cues: ['warehouse', 'storage', 'depot'], label: 'warehousing' },
    ],
    contextQuestion: 'To size the opportunity: roughly how much do you spend on logistics a year, and where does it hurt most: inbound from suppliers, outbound to customers, or between plants?',
    contextChips: ['About ₹40 Cr a year, mostly outbound', 'Inbound freight from suppliers is the biggest cost', 'Transfers between our plants', "I'm not sure of the figure"],
    challenges: ['Trucks often run part-empty', 'Routes are planned manually each day', 'Frequent expedited (premium) shipments', 'No real-time visibility of shipments', 'Freight rates negotiated lane by lane', 'High detention and waiting time at docks'],
    rootCauses: [
      { text: 'Load and route planning is manual and done plant by plant, so capacity is not shared and routes are not optimised.', cues: ['manual', 'part-empty', 'empty', 'route', 'plan', 'utilisation', 'utilization', 'load'] },
      { text: 'There is no single view of demand and shipments, so problems are found late and fixed with costly expedites.', cues: ['visibility', 'expedite', 'premium', 'late', 'urgent', 'tracking'] },
      { text: 'Freight is bought in small, fragmented contracts, so we lose volume leverage with carriers.', cues: ['rate', 'contract', 'carrier', 'negotiat', 'tender', 'price'] },
      { text: 'Dock scheduling is not coordinated with carriers, so trucks wait and we pay detention.', cues: ['detention', 'waiting', 'dock', 'queue', 'unloading'] },
    ],
    solutions: [
      {
        id: 'route-opt',
        title: 'AI-based load and route optimisation',
        titleNoun: 'AI load and route optimisation',
        summary:
          'Use an AI planning engine that combines orders from all plants each day and builds optimised loads and routes for {segment}. Planners review and release the plan; the engine learns from actual transit times. Start with a 10-week pilot on the busiest lanes in {scope}, then roll out.',
        cues: ['manual', 'part-empty', 'empty', 'route', 'plan', 'load', 'utilisation', 'utilization'],
        effort: 'Medium',
        savingPct: [6, 11],
        costCr: [0.8, 1.4],
        pros: ['Proven in similar manufacturers', 'Quick pilot on a few lanes', 'Planners keep control of the final plan'],
        cons: ['Needs clean order and transit-time data', 'Planners must change daily routines'],
        assumptions: [
          { assumption: 'At least 70% of shipments can be planned a day ahead', challenge: 'How many orders arrive same-day or change after release?', evidence: 'Plants with >30% same-day orders saw half the benchmark saving.', test: 'Pull 3 months of order timestamps and measure the share known 24 hours ahead.' },
          { assumption: 'Order, address and transit-time data is accurate enough to optimise', challenge: 'Who maintains delivery addresses and transit times today?', evidence: 'A route optimisation idea implemented last year spent 3 months cleaning telematics and master data first.', test: 'Sample 200 recent shipments and check address and timing accuracy.' },
          { assumption: 'Carriers will accept multi-stop routes', challenge: 'Are current contracts priced per trip or per stop?', evidence: 'Multi-stop routes need per-stop pricing in carrier contracts.', test: 'Review the top 5 carrier contracts for stop-off charges.' },
        ],
        considerations: ['Integrate with ERP orders and the transport management system', 'Clean master data for addresses and transit times first', 'Train planners and agree when they may override the plan', 'Renegotiate carrier contracts for multi-stop routes'],
        metrics: [
          { name: 'Freight cost per tonne-km', target: '-8% within 12 months' },
          { name: 'Average truck fill rate', target: '≥ 85% (from about 68%)' },
          { name: 'Expedited shipments', target: '-40%' },
        ],
      },
      {
        id: 'control-tower',
        title: 'Real-time logistics control tower',
        titleNoun: 'logistics control tower',
        summary:
          'Build a control tower that tracks every shipment in {segment} in real time using carrier and GPS feeds, predicts delays and alerts planners early so they can re-plan instead of paying for expedites.',
        cues: ['visibility', 'expedite', 'premium', 'late', 'tracking', 'urgent'],
        effort: 'Medium',
        savingPct: [4, 8],
        costCr: [1.0, 1.8],
        pros: ['Cuts premium freight quickly', 'Improves on-time delivery for customers'],
        cons: ['Depends on carriers sharing tracking data', 'Savings are indirect and harder to prove'],
        assumptions: [
          { assumption: 'Most carriers can share GPS or milestone data', challenge: 'What share of volume moves with carriers that offer tracking APIs?', evidence: 'Smaller regional carriers often have no API; manual updates reduce accuracy.', test: 'Survey the carriers that move 80% of volume.' },
          { assumption: 'Early alerts lead to cheaper recovery actions', challenge: 'Do planners have options other than expediting when a delay is flagged?', evidence: 'Control towers saved most where alternate stock or routes existed.', test: 'Review the last 50 expedites and classify what earlier warning would have allowed.' },
        ],
        considerations: ['Carrier onboarding and data-sharing agreements', 'Integration with ERP and the transport management system', 'Clear escalation rules for alerts'],
        metrics: [
          { name: 'Premium freight spend', target: '-35% within 9 months' },
          { name: 'On-time-in-full delivery', target: '≥ 95%' },
          { name: 'Shipments tracked in real time', target: '≥ 90%' },
        ],
      },
      {
        id: 'consolidation',
        title: 'Supplier milk-runs and load consolidation',
        titleNoun: 'supplier milk-runs and load consolidation',
        summary:
          'Replace individual supplier deliveries with scheduled milk-run routes that collect from several suppliers in the same cluster, and consolidate part loads at a cross-dock before {scope}.',
        cues: ['inbound', 'supplier', 'part-empty', 'empty', 'consolidat', 'ltl', 'small'],
        effort: 'Low',
        savingPct: [8, 14],
        costCr: [0.3, 0.7],
        pros: ['Low investment', 'Large saving on inbound freight', 'Fewer trucks at the plant gate'],
        cons: ['Needs supplier cooperation on pickup windows', 'Works best where suppliers are clustered'],
        assumptions: [
          { assumption: 'Suppliers are close enough to each other to share routes', challenge: 'How many suppliers sit within 50 km of each other?', evidence: 'Milk-runs paid back where at least 4 suppliers shared a cluster.', test: 'Map supplier locations and volumes by cluster.' },
          { assumption: 'Suppliers will accept fixed pickup windows', challenge: 'Will moving to ex-works terms change supplier prices?', evidence: 'Switching terms can shift cost into the piece price.', test: 'Pilot with the 5 largest suppliers in one cluster.' },
        ],
        considerations: ['Change Incoterms with suppliers to ex-works', 'Agree pickup windows and packaging standards', 'Cross-dock space near the plant'],
        metrics: [
          { name: 'Inbound freight cost', target: '-10% within 12 months' },
          { name: 'Inbound truck fill rate', target: '≥ 85%' },
          { name: 'Supplier deliveries per day', target: '-30%' },
        ],
      },
      {
        id: 'freight-procurement',
        title: 'Consolidated freight tendering',
        titleNoun: 'consolidated freight tendering',
        summary: 'Run one annual freight tender across all plants and lanes in {scope}, using spend analytics to bundle lanes and give carriers volume certainty in exchange for better rates.',
        cues: ['rate', 'contract', 'carrier', 'negotiat', 'tender', 'price', 'fragment'],
        effort: 'Low',
        savingPct: [4, 7],
        costCr: [0.1, 0.3],
        pros: ['Fast savings with little technology', 'Fewer carrier contracts to manage'],
        cons: ['One-off saving that erodes without discipline', 'Risk of dependence on fewer carriers'],
        assumptions: [
          { assumption: 'Lane volumes are stable enough to commit to carriers', challenge: 'How much did lane volumes vary month to month last year?', evidence: 'Volume commitments missed by >15% triggered penalties in past tenders.', test: 'Analyse 12 months of lane volumes and their variation.' },
        ],
        considerations: ['Clean spend data by lane and carrier', 'Procurement and logistics run the tender together', 'Keep a backup carrier per critical lane'],
        metrics: [
          { name: 'Average rate per lane', target: '-5% at next renewal' },
          { name: 'Number of carrier contracts', target: '-40%' },
        ],
      },
    ],
    benefitTemplates: ['Lower logistics cost: about {saving} a year', 'Fewer expedited and premium shipments', 'Better on-time delivery to customers', 'Lower transport emissions from fewer truck trips'],
    outcome: 'reduce logistics cost',
  },
]

DOMAINS.push(
  {
    id: 'energy',
    subject: 'energy use and emissions',
    keywords: ['energy', 'electricity', 'power', 'emission', 'carbon', 'co2', 'utility', 'utilities', 'compressed air', 'boiler', 'solar', 'net zero', 'net-zero', 'kwh'],
    theme: 'sustainability',
    fn: 'manufacturing',
    category: 'Sustainability',
    baselineCr: 25,
    baselineLabel: 'energy bill',
    segments: [
      { cues: ['compressed air', 'compressor'], label: 'compressed air systems' },
      { cues: ['hvac', 'cooling', 'chiller', 'air conditioning'], label: 'HVAC and cooling' },
      { cues: ['furnace', 'boiler', 'heat', 'oven', 'thermal'], label: 'process heating' },
      { cues: ['lighting', 'light'], label: 'lighting' },
    ],
    contextQuestion: 'Roughly what is the annual energy bill at the sites you have in mind, and which equipment uses the most: compressed air, cooling, process heat or something else?',
    contextChips: ['About ₹25 Cr a year across 3 plants', 'Compressed air is the biggest user', 'Process heating and boilers', "I'm not sure of the figure"],
    challenges: ['Machines run idle between shifts', 'Compressed air leaks are common', 'Energy is only measured on the monthly bill', 'Old, inefficient motors and pumps', 'Peak-hour tariffs drive up cost'],
    rootCauses: [
      { text: 'Energy is not measured at machine level, so waste is invisible and nobody owns it.', cues: ['measure', 'bill', 'monthly', 'visibility', 'meter', 'idle'] },
      { text: 'Maintenance focuses on breakdowns, so leaks and inefficient equipment go unfixed.', cues: ['leak', 'old', 'inefficient', 'motor', 'pump', 'maintenance'] },
      { text: 'Production is scheduled without regard to energy tariffs or load.', cues: ['peak', 'tariff', 'schedule', 'shift'] },
    ],
    solutions: [
      {
        id: 'energy-monitoring',
        title: 'Machine-level energy monitoring with AI alerts',
        titleNoun: 'machine-level energy monitoring',
        summary: 'Fit smart meters on the largest loads in {scope}, stream the data to an energy dashboard and use AI to flag abnormal consumption, idle running and leaks, with alerts to shift supervisors. Start with {segment}.',
        cues: ['measure', 'bill', 'idle', 'visibility', 'meter', 'monthly'],
        effort: 'Medium',
        savingPct: [8, 15],
        costCr: [0.6, 1.2],
        pros: ['Makes waste visible to the people who can act', 'Savings are measurable from week one'],
        cons: ['Meters and connectivity on old equipment', 'Alerts only help if someone acts on them'],
        assumptions: [
          { assumption: 'Supervisors will act on energy alerts during a busy shift', challenge: 'Who owns energy on the shop floor today?', evidence: 'Sites that added energy to daily stand-ups kept 2× the savings.', test: 'Run alerts on one line for 4 weeks and log the response rate.' },
          { assumption: 'Idle running is a large share of consumption', challenge: 'Has anyone measured non-production consumption?', evidence: 'Weekend baseload is a quick proxy for idle waste.', test: 'Compare weekend and weekday consumption from the last 3 bills.' },
        ],
        considerations: ['OT network security for connected meters', 'Ownership of energy KPIs per line', 'Budget for fixing leaks found'],
        metrics: [
          { name: 'Energy per unit produced', target: '-10% kWh/unit within 12 months' },
          { name: 'Scope 2 emissions', target: '-8% tCO2e' },
          { name: 'Idle-time consumption', target: '-50%' },
        ],
      },
      {
        id: 'solar-ppa',
        title: 'Rooftop solar with a power purchase agreement',
        titleNoun: 'rooftop solar PPA',
        summary: 'Install rooftop solar on {scope} through a power purchase agreement, so a developer funds the installation and we buy the power at a fixed tariff below the grid rate.',
        cues: ['tariff', 'peak', 'emission', 'carbon', 'renewable', 'solar', 'bill'],
        effort: 'Low',
        savingPct: [10, 18],
        costCr: [0.05, 0.15],
        pros: ['No capital outlay', 'Locks in a lower tariff for 15–25 years', 'Large emissions cut'],
        cons: ['Long contract commitment', 'Roof condition and structural approvals'],
        assumptions: [
          { assumption: 'Roofs can carry the panels for 25 years', challenge: 'When were the roofs last assessed?', evidence: 'Two of five plants needed roof repairs before solar in a peer company.', test: 'Commission a structural survey of the largest roofs.' },
        ],
        considerations: ['State net-metering regulations', 'Roof structural survey', 'Contract length and exit terms'],
        metrics: [
          { name: 'Share of renewable electricity', target: '≥ 30%' },
          { name: 'Average electricity cost', target: '-12% ₹/kWh' },
        ],
      },
    ],
    benefitTemplates: ['Lower energy cost: about {saving} a year', 'Lower Scope 2 emissions', 'Progress towards net-zero targets', 'Fewer unplanned stops from failing equipment'],
    outcome: 'cut energy use and emissions',
  },
  {
    id: 'quality',
    subject: 'defects and downtime',
    keywords: ['defect', 'quality', 'scrap', 'rework', 'rejection', 'downtime', 'breakdown', 'oee', 'yield', 'inspection', 'maintenance', 'machine failure', 'line stop'],
    theme: 'operational-excellence',
    fn: 'manufacturing',
    category: 'Process improvement',
    baselineCr: 18,
    baselineLabel: 'cost of poor quality and downtime',
    segments: [
      { cues: ['paint', 'painting'], label: 'the paint shop' },
      { cues: ['weld', 'welding'], label: 'welding lines' },
      { cues: ['assembly'], label: 'final assembly' },
      { cues: ['machining', 'cnc'], label: 'machining' },
    ],
    contextQuestion: 'Which line or process has the biggest problem, and roughly what do scrap, rework and lost production cost a year?',
    contextChips: ['Paint shop rework, about ₹18 Cr a year', 'Unplanned breakdowns on the machining line', 'Final assembly defects found by customers', "I'm not sure of the figure"],
    challenges: ['Defects are found at final inspection, too late', 'Unplanned breakdowns stop the line', 'Inspection is manual and inconsistent', 'Root causes are not tracked', 'Process parameters drift between shifts'],
    rootCauses: [
      { text: 'Quality is inspected at the end rather than controlled in the process, so defects are found after value has been added.', cues: ['final', 'late', 'inspection', 'customer', 'found'] },
      { text: 'Maintenance is reactive: equipment condition is not monitored, so failures come without warning.', cues: ['breakdown', 'downtime', 'failure', 'unplanned', 'stop'] },
      { text: 'Process settings vary by shift and operator because standards are not enforced.', cues: ['drift', 'shift', 'operator', 'inconsistent', 'parameter'] },
    ],
    solutions: [
      {
        id: 'vision-inspection',
        title: 'AI vision inspection at the source',
        titleNoun: 'AI vision inspection',
        summary: 'Install cameras with AI defect detection at key stations in {segment}, so defects are caught at the step that creates them and operators get instant feedback. Pilot on one station in {scope}.',
        cues: ['final', 'late', 'inspection', 'manual', 'inconsistent', 'defect'],
        effort: 'Medium',
        savingPct: [15, 30],
        costCr: [0.5, 1.1],
        pros: ['Consistent 100% inspection', 'Builds a defect database for root-cause analysis'],
        cons: ['Needs labelled defect images to train', 'Lighting and part variation affect accuracy'],
        assumptions: [
          { assumption: 'Defects are visible to a camera', challenge: 'What share of defects are surface-visible versus internal?', evidence: 'Vision projects stalled where most defects were dimensional.', test: 'Classify the last 500 defects by type.' },
        ],
        considerations: ['Collect and label defect images', 'Line-side IT and network', 'Operator training and response process'],
        metrics: [
          { name: 'Defects per million', target: '-25% within 9 months' },
          { name: 'Rework hours', target: '-30%' },
          { name: 'Customer complaints', target: '-20%' },
        ],
      },
      {
        id: 'predictive-maintenance',
        title: 'Predictive maintenance with vibration sensors',
        titleNoun: 'predictive maintenance',
        summary: 'Fit vibration and temperature sensors on critical equipment in {segment} and use AI models to predict failures days ahead, so maintenance is planned in breaks rather than during production.',
        cues: ['breakdown', 'downtime', 'failure', 'unplanned', 'stop', 'maintenance'],
        effort: 'Medium',
        savingPct: [10, 20],
        costCr: [0.7, 1.3],
        pros: ['Directly raises OEE', 'Extends equipment life'],
        cons: ['Models need months of failure history', 'Maintenance planning has to change'],
        assumptions: [
          { assumption: 'Failures have a detectable warning period', challenge: 'Which failure modes cause most downtime?', evidence: 'Bearing and motor failures predict well; electrical faults do not.', test: 'Pareto the last 12 months of breakdowns by failure mode.' },
        ],
        considerations: ['Sensor installation during planned shutdowns', 'Integration with the maintenance system', 'Spare parts planning'],
        metrics: [
          { name: 'Unplanned downtime', target: '-30% hours per month' },
          { name: 'Overall equipment effectiveness', target: '+6 points' },
        ],
      },
    ],
    benefitTemplates: ['Lower cost of poor quality and downtime: about {saving} a year', 'Higher overall equipment effectiveness', 'Fewer customer complaints', 'Less overtime to recover lost production'],
    outcome: 'reduce defects and downtime',
  },
  {
    id: 'customer-service',
    subject: 'customer service',
    keywords: ['customer', 'service', 'support', 'complaint', 'call centre', 'call center', 'ticket', 'nps', 'satisfaction', 'response time', 'chatbot', 'warranty', 'dealer'],
    theme: 'customer-experience',
    fn: 'customer-service',
    category: 'Customer experience',
    baselineCr: 12,
    baselineLabel: 'cost to serve',
    segments: [
      { cues: ['warranty', 'claim'], label: 'warranty claims' },
      { cues: ['dealer', 'partner'], label: 'dealer support' },
      { cues: ['call', 'phone'], label: 'the contact centre' },
      { cues: ['email', 'chat', 'whatsapp', 'online'], label: 'digital channels' },
    ],
    contextQuestion: 'Which part of the customer journey is the problem, and how many contacts or complaints do you handle a month?',
    contextChips: ['About 40,000 calls a month, slow response', 'Warranty claims take weeks to resolve', 'Dealers struggle to get answers', "I'm not sure of the numbers"],
    challenges: ['Long waiting times on the phone', 'Customers have to call more than once', 'Agents search several systems for answers', 'No self-service for simple questions', 'Complaints are not analysed for patterns'],
    rootCauses: [
      { text: 'Knowledge and case history are spread across systems, so agents cannot resolve issues on the first contact.', cues: ['search', 'systems', 'more than once', 'repeat', 'first contact', 'transfer'] },
      { text: 'Simple, repetitive questions take agent time because there is no self-service.', cues: ['simple', 'self-service', 'waiting', 'volume', 'faq'] },
      { text: 'Complaint data is not analysed, so the same problems keep coming back.', cues: ['pattern', 'analys', 'repeat', 'same'] },
    ],
    solutions: [
      {
        id: 'agent-assist',
        title: 'GenAI agent assist with one customer view',
        titleNoun: 'GenAI agent assist',
        summary: 'Give agents in {segment} a single customer view and a GenAI assistant that suggests answers from manuals, past cases and policies during the call, and drafts the case summary afterwards.',
        cues: ['search', 'systems', 'repeat', 'more than once', 'first contact', 'agent'],
        effort: 'Medium',
        savingPct: [12, 20],
        costCr: [0.6, 1.2],
        pros: ['Faster, more consistent answers', 'Shorter handling time'],
        cons: ['Knowledge base must be cleaned up', 'Needs guardrails against wrong answers'],
        assumptions: [
          { assumption: 'Answers exist in documents the AI can read', challenge: 'How much know-how sits only in experienced agents’ heads?', evidence: 'Agent-assist pilots doubled value after a knowledge clean-up sprint.', test: 'Check 50 recent cases: could the answer be found in a document?' },
        ],
        considerations: ['Data privacy for customer records', 'Knowledge base clean-up', 'Agent training and feedback loop'],
        metrics: [
          { name: 'First-contact resolution', target: '≥ 80% (from about 65%)' },
          { name: 'Average handling time', target: '-20%' },
          { name: 'Net Promoter Score', target: '+6 points' },
        ],
      },
      {
        id: 'self-service',
        title: 'WhatsApp and web self-service assistant',
        titleNoun: 'self-service assistant',
        summary: 'Launch a self-service assistant on WhatsApp and the website that answers common questions, tracks orders and warranty claims, and hands over to an agent with full context when needed.',
        cues: ['simple', 'self-service', 'waiting', 'volume', 'faq', 'status', 'track'],
        effort: 'Low',
        savingPct: [10, 18],
        costCr: [0.3, 0.6],
        pros: ['Available 24/7', 'Deflects simple contacts from agents'],
        cons: ['Poor bots frustrate customers', 'Needs integration for order and claim status'],
        assumptions: [
          { assumption: 'A large share of contacts are simple status questions', challenge: 'What are the top 10 contact reasons?', evidence: 'Deflection above 25% needs status questions to be at least a third of volume.', test: 'Tag 1,000 recent contacts by reason.' },
        ],
        considerations: ['WhatsApp Business API approval', 'Hand-over rules to agents', 'Multilingual support'],
        metrics: [
          { name: 'Contacts resolved by self-service', target: '≥ 25%' },
          { name: 'Average wait time', target: '-40%' },
        ],
      },
    ],
    benefitTemplates: ['Lower cost to serve: about {saving} a year', 'Higher customer satisfaction and NPS', 'Faster resolution of issues', 'More agent time for complex cases'],
    outcome: 'improve customer service',
  },
  {
    id: 'procurement',
    subject: 'procurement spend',
    keywords: ['procurement', 'purchas', 'sourcing', 'supplier', 'vendor', 'spend', 'buying', 'raw material', 'contract', 'tail spend', 'invoice'],
    theme: 'supply-chain',
    fn: 'procurement',
    category: 'Cost reduction',
    baselineCr: 120,
    baselineLabel: 'addressable spend',
    segments: [
      { cues: ['indirect', 'tail', 'mro', 'consumable'], label: 'indirect and tail spend' },
      { cues: ['raw material', 'steel', 'resin', 'commodity'], label: 'raw materials' },
      { cues: ['packaging'], label: 'packaging' },
      { cues: ['service', 'contractor'], label: 'services' },
    ],
    contextQuestion: 'Which spend category are you thinking of, and roughly how large is it per year?',
    contextChips: ['Indirect and tail spend, about ₹120 Cr', 'Raw materials prices keep rising', 'Packaging costs', "I'm not sure of the figure"],
    challenges: ['Many small purchases outside contracts', 'Prices vary between plants for the same item', 'No consolidated view of spend', 'Supplier performance is not measured', 'Manual purchase approvals slow things down'],
    rootCauses: [
      { text: 'Spend data is fragmented across plants and systems, so we cannot see or negotiate total volume.', cues: ['view', 'vary', 'between plants', 'fragment', 'data'] },
      { text: 'Buying outside contracts is easy and not monitored, so negotiated prices are not used.', cues: ['outside', 'small', 'tail', 'maverick', 'off-contract'] },
    ],
    solutions: [
      {
        id: 'spend-analytics',
        title: 'AI spend analytics and category strategy',
        titleNoun: 'AI spend analytics',
        summary: 'Classify all purchase lines in {segment} with AI to build one view of spend by category, supplier and plant, then use it to consolidate suppliers and renegotiate the largest categories.',
        cues: ['view', 'vary', 'fragment', 'data', 'between plants'],
        effort: 'Low',
        savingPct: [3, 6],
        costCr: [0.3, 0.6],
        pros: ['Finds savings quickly', 'Reusable insight for every negotiation'],
        cons: ['Data quality in item descriptions', 'Savings depend on follow-through'],
        assumptions: [
          { assumption: 'Purchase line descriptions are good enough to classify', challenge: 'How many purchase lines have free-text descriptions only?', evidence: 'AI classification reached 90% accuracy after one review cycle in a peer company.', test: 'Classify a sample of 2,000 lines and check accuracy.' },
        ],
        considerations: ['Access to purchase data from all ERPs', 'Category managers to act on insights', 'Supplier communication plan'],
        metrics: [
          { name: 'Spend under management', target: '≥ 85%' },
          { name: 'Price variance between plants', target: '-50%' },
          { name: 'Negotiated savings', target: '≥ 4% of addressable spend' },
        ],
      },
      {
        id: 'guided-buying',
        title: 'Guided buying catalogue for tail spend',
        titleNoun: 'guided buying catalogue',
        summary: 'Give employees a guided buying catalogue for {segment} with pre-negotiated items and automatic approvals, so purchases go through contracts by default.',
        cues: ['outside', 'small', 'tail', 'approval', 'manual', 'slow'],
        effort: 'Low',
        savingPct: [5, 9],
        costCr: [0.2, 0.5],
        pros: ['Easier for employees', 'Contract compliance rises'],
        cons: ['Catalogue must be maintained', 'Adoption needs a push'],
        assumptions: [
          { assumption: 'Most tail items can be catalogued', challenge: 'What share of tail spend is repeat purchases?', evidence: 'Catalogues worked where repeat items were over half of tail spend.', test: 'Analyse repeat purchases over 12 months.' },
        ],
        considerations: ['Supplier onboarding to the catalogue', 'Approval rules', 'Change management for requesters'],
        metrics: [
          { name: 'Contract compliance', target: '≥ 90%' },
          { name: 'Purchase order cycle time', target: '-50%' },
        ],
      },
    ],
    benefitTemplates: ['Lower procurement cost: about {saving} a year', 'More spend under contract', 'Faster purchasing for employees', 'Better supplier performance'],
    outcome: 'reduce procurement spend',
  },
)

/** Fallback when no domain matches: the assistant still works from the user's own words. */
export const GENERIC_DOMAIN: ProblemDomain = {
  id: 'generic',
  subject: 'this challenge',
  keywords: [],
  theme: 'operational-excellence',
  fn: 'manufacturing',
  category: 'Process improvement',
  baselineCr: 5,
  baselineLabel: 'annual cost of the problem',
  segments: [],
  contextQuestion: 'Where does this happen, and roughly what does it cost or how often does it occur?',
  contextChips: ['It affects all our plants', 'It costs about ₹5 Cr a year', 'It happens every week', "I'm not sure of the numbers"],
  challenges: ['The process is manual and slow', 'Information is spread across systems', 'Different teams do it differently', 'Problems are found too late'],
  rootCauses: [
    { text: 'The process depends on manual work and spreadsheets, so it is slow and error-prone.', cues: ['manual', 'slow', 'spreadsheet', 'error'] },
    { text: 'There is no shared data or single owner, so issues fall between teams.', cues: ['spread', 'systems', 'teams', 'differently', 'owner'] },
  ],
  solutions: [
    {
      id: 'digitise',
      title: 'Digitise and standardise the process',
      titleNoun: 'digital, standardised process',
      summary: 'Map the current process in {scope}, agree one standard way of working and digitise it with a simple workflow tool and dashboard, then automate the repetitive steps.',
      cues: ['manual', 'slow', 'spreadsheet', 'differently', 'error'],
      effort: 'Low',
      savingPct: [10, 20],
      costCr: [0.1, 0.4],
      pros: ['Low cost', 'Quick to pilot'],
      cons: ['Needs agreement across teams'],
      assumptions: [{ assumption: 'Teams will agree on one standard process', challenge: 'Who decides when teams disagree?', evidence: 'Standardisation stalls without a named process owner.', test: 'Run a one-day process-mapping workshop with all teams.' }],
      considerations: ['Name a process owner', 'Choose a workflow tool IT supports', 'Train users'],
      metrics: [
        { name: 'Process cycle time', target: '-30%' },
        { name: 'Errors or rework', target: '-50%' },
      ],
    },
  ],
  benefitTemplates: ['Lower cost: about {saving} a year', 'Faster, more reliable process', 'Less manual effort'],
  outcome: 'solve this challenge',
}

export const DOMAIN_BY_ID: Record<string, ProblemDomain> = Object.fromEntries([...DOMAINS, GENERIC_DOMAIN].map((d) => [d.id, d]))
