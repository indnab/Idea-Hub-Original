import type { ThemeId } from '../../domain/types'

/**
 * Knowledge the mock AI Campaign Designer draws on, per theme. A real model would ground on the
 * Knowledge Hub and past IdeaHubs; the mock uses curated content so output is realistic and stable.
 */
export interface ThemeTemplate {
  keywords: string[]
  titles: string[]
  objective: string[]
  description: string
  focusAreas: string[]
  goals: string[]
  metrics: { name: string; target: string }[]
  criteria: { name: string; weight: number }[]
  groups: string[]
}

export const TEMPLATES: Record<ThemeId, ThemeTemplate> = {
  'supply-chain': {
    keywords: ['supply', 'logistic', 'freight', 'warehouse', 'inventory', 'route', 'transport', 'procure', 'supplier', 'sourcing', 'distribution', 'fleet'],
    titles: ['Reimagining the Supply Chain with AI', 'Smarter Logistics Challenge', 'Resilient Supply Chain 2027'],
    objective: [
      'Find practical ideas that lower end-to-end logistics cost and make delivery more reliable, using data and AI where they add value.',
      'Generate ideas that improve supply chain visibility, cut inventory carrying cost and protect us from supplier disruption.',
    ],
    description:
      'Our supply chain moves materials and finished goods across plants, warehouses and customers every day. Rising freight rates, longer lead times and limited real-time visibility are increasing cost and putting delivery promises at risk. We are asking everyone who plans, buys, stores or moves goods to share ideas, big or small, that make the chain faster, cheaper and more resilient.',
    focusAreas: ['Route and load optimisation', 'Demand forecasting', 'Real-time shipment visibility', 'Warehouse automation', 'Supplier risk management', 'Inventory optimisation'],
    goals: ['Reduce logistics cost per unit shipped', 'Improve on-time-in-full (OTIF) delivery', 'Lower inventory carrying cost', 'Increase real-time shipment visibility', 'Reduce supplier-related disruptions'],
    metrics: [
      { name: 'Logistics cost per unit', target: '-8% within 12 months of implementation' },
      { name: 'OTIF delivery rate', target: '≥ 96% (from 91%)' },
      { name: 'Ideas submitted', target: '≥ 60 ideas' },
      { name: 'Inventory days on hand', target: '-5 days' },
      { name: 'Participating employees', target: '≥ 300 participants' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 20 },
      { name: 'Business Impact', weight: 25 },
      { name: 'Financial Viability', weight: 20 },
      { name: 'Technical Feasibility', weight: 15 },
      { name: 'Operational Feasibility', weight: 10 },
      { name: 'Risk & Dependencies', weight: 10 },
    ],
    groups: ['g-logistics', 'g-procurement', 'g-plants', 'g-data'],
  },
  sustainability: {
    keywords: ['sustain', 'carbon', 'emission', 'green', 'energy', 'water', 'waste', 'circular', 'recycl', 'esg', 'net-zero', 'net zero', 'packaging'],
    titles: ['Net-Zero Ideas Challenge', 'Sustainability Innovation Challenge', 'Circular by Design'],
    objective: [
      'Find ideas that cut Scope 1 and 2 emissions, energy use and waste across our operations while keeping costs flat or lower.',
      'Generate ideas that move us towards circular materials and lower the carbon footprint of our products and packaging.',
    ],
    description:
      'We have committed to net-zero operations by 2040 and a 30% emissions cut by 2030. Getting there needs ideas from the people who run our plants, design our products and move our goods. Share ideas that reduce energy, water and waste, switch to cleaner sources or redesign products and packaging for reuse.',
    focusAreas: ['Energy efficiency', 'Renewable energy', 'Water stewardship', 'Waste reduction', 'Circular packaging', 'Green logistics'],
    goals: ['Reduce Scope 1 and 2 emissions', 'Cut energy consumption per unit produced', 'Increase recycled and reusable packaging', 'Reduce waste sent to landfill', 'Lower water use per unit'],
    metrics: [
      { name: 'Scope 1 and 2 emissions', target: '-10% tCO2e within 18 months' },
      { name: 'Energy per unit produced', target: '-6% kWh/unit' },
      { name: 'Recycled packaging share', target: '≥ 40% (from 22%)' },
      { name: 'Ideas submitted', target: '≥ 45 ideas' },
      { name: 'Waste to landfill', target: '-25% tonnes' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 15 },
      { name: 'Environmental Impact', weight: 25 },
      { name: 'Business Impact', weight: 15 },
      { name: 'Financial Viability', weight: 20 },
      { name: 'Technical Feasibility', weight: 15 },
      { name: 'Risk & Dependencies', weight: 10 },
    ],
    groups: ['g-green', 'g-plants', 'g-procurement', 'g-logistics'],
  },
  'customer-experience': {
    keywords: ['customer', 'service', 'experience', 'cx', 'satisfaction', 'nps', 'complaint', 'support', 'dealer', 'retention'],
    titles: ['Customer Delight Challenge', 'Enhance Customer Experience', 'Effortless Service 2027'],
    objective: [
      'Find ideas that make it easier for customers to buy from us, get support and stay with us, measured by NPS and repeat business.',
      'Generate ideas that resolve customer issues faster and personalise service across every channel.',
    ],
    description:
      'Customers expect fast, personal and consistent service on every channel. Today, response times vary and too many issues need more than one contact to resolve. We want ideas from everyone who talks to, sells to or supports customers on how to remove friction and create moments that build loyalty.',
    focusAreas: ['First-contact resolution', 'Self-service and chatbots', 'Personalisation', 'Dealer and partner experience', 'Voice of the customer', 'Onboarding journeys'],
    goals: ['Increase Net Promoter Score', 'Improve first-contact resolution', 'Reduce average handling time', 'Grow repeat purchase rate', 'Reduce complaints per 1,000 orders'],
    metrics: [
      { name: 'Net Promoter Score', target: '+8 points within 12 months' },
      { name: 'First-contact resolution', target: '≥ 80% (from 68%)' },
      { name: 'Average handling time', target: '-15%' },
      { name: 'Ideas submitted', target: '≥ 40 ideas' },
      { name: 'Repeat purchase rate', target: '+5 percentage points' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 15 },
      { name: 'Customer Impact', weight: 25 },
      { name: 'Business Impact', weight: 20 },
      { name: 'Financial Viability', weight: 15 },
      { name: 'Technical Feasibility', weight: 15 },
      { name: 'Risk & Dependencies', weight: 10 },
    ],
    groups: ['g-service', 'g-sales', 'g-data', 'g-ambassadors'],
  },
  'operational-excellence': {
    keywords: ['operation', 'efficien', 'lean', 'quality', 'defect', 'downtime', 'productivity', 'cost', 'process', 'plant', 'factory', 'maintenance', 'yield'],
    titles: ['Operational Excellence Challenge', 'Zero-Waste Operations', 'Smart Factory 2027'],
    objective: [
      'Find ideas that raise productivity and quality on the shop floor and remove waste from everyday processes.',
      'Generate ideas that reduce unplanned downtime, defects and conversion cost across our plants.',
    ],
    description:
      'Small improvements repeated across every line and shift add up to large savings. We want ideas from operators, engineers and support teams that remove waste, prevent defects, reduce downtime and simplify how work gets done. Ideas can be quick fixes or bigger changes that need investment.',
    focusAreas: ['Predictive maintenance', 'Defect prevention', 'Changeover reduction', 'Energy and utilities', 'Process automation', 'Standard work and digital SOPs'],
    goals: ['Increase overall equipment effectiveness (OEE)', 'Reduce defects per million', 'Cut unplanned downtime', 'Lower conversion cost per unit', 'Reduce changeover time'],
    metrics: [
      { name: 'Overall equipment effectiveness', target: '≥ 82% (from 74%)' },
      { name: 'Defects per million', target: '-20%' },
      { name: 'Unplanned downtime', target: '-15% hours per month' },
      { name: 'Ideas submitted', target: '≥ 50 ideas' },
      { name: 'Conversion cost per unit', target: '-4%' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 15 },
      { name: 'Business Impact', weight: 25 },
      { name: 'Financial Viability', weight: 20 },
      { name: 'Technical Feasibility', weight: 10 },
      { name: 'Operational Feasibility', weight: 20 },
      { name: 'Risk & Dependencies', weight: 10 },
    ],
    groups: ['g-plants', 'g-ambassadors', 'g-data'],
  },
  'digital-ai': {
    keywords: ['ai', 'genai', 'artificial', 'digital', 'automation', 'data', 'analytics', 'machine learning', 'ml', 'bot', 'cloud', 'software', 'copilot'],
    titles: ['GenAI for the Enterprise', 'AI Quick Wins Challenge', 'Digital Acceleration 2027'],
    objective: [
      'Find high-value, low-risk ways to use AI and automation in everyday work, with clear owners and measurable benefits.',
      'Generate ideas that turn our data into decisions and automate repetitive work safely and responsibly.',
    ],
    description:
      'AI and automation can take repetitive work off our people and help them decide faster. We are looking for use cases with real business value, from drafting documents and answering questions to forecasting and quality inspection. Ideas should respect our data, security and responsible AI policies.',
    focusAreas: ['Generative AI assistants', 'Process automation', 'Forecasting and analytics', 'Computer vision', 'Data products', 'Responsible AI'],
    goals: ['Automate repetitive manual work', 'Shorten decision cycle times', 'Increase adoption of AI tools', 'Create reusable data products', 'Reduce manual errors'],
    metrics: [
      { name: 'Hours of manual work automated', target: '≥ 20,000 hours per year' },
      { name: 'Use cases in production', target: '≥ 8 within 9 months' },
      { name: 'Ideas submitted', target: '≥ 50 ideas' },
      { name: 'Active AI tool users', target: '≥ 2,000 employees' },
      { name: 'Manual error rate', target: '-30%' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 20 },
      { name: 'Business Impact', weight: 25 },
      { name: 'Financial Viability', weight: 15 },
      { name: 'Technical Feasibility', weight: 20 },
      { name: 'Operational Feasibility', weight: 5 },
      { name: 'Risk & Dependencies', weight: 15 },
    ],
    groups: ['g-it', 'g-data', 'g-ambassadors', 'g-finance'],
  },
  'product-innovation': {
    keywords: ['product', 'feature', 'design', 'launch', 'portfolio', 'new market', 'r&d', 'prototype', 'variant'],
    titles: ['Next-Gen Product Ideas', 'Product Ideas Sprint', 'Customer-Led Product Innovation'],
    objective: [
      'Find new product and feature ideas that open new revenue, grounded in customer needs and our engineering strengths.',
      'Generate ideas that differentiate our product range and shorten time to market.',
    ],
    description:
      'Our next growth wave depends on products customers love. We want ideas for new products, features, services and business models, plus ways to design, test and launch them faster. Bring insight from customers, competitors, technology trends and your own experience.',
    focusAreas: ['New features and variants', 'Connected products', 'Services and subscriptions', 'Design for cost', 'Faster prototyping', 'Adjacent markets'],
    goals: ['Grow revenue from new products', 'Shorten time to market', 'Increase customer-validated concepts', 'Reduce product cost', 'Enter adjacent markets'],
    metrics: [
      { name: 'Revenue from products under 3 years old', target: '≥ 18% of revenue' },
      { name: 'Concept-to-launch time', target: '-20%' },
      { name: 'Customer-validated concepts', target: '≥ 10 concepts' },
      { name: 'Ideas submitted', target: '≥ 35 ideas' },
      { name: 'Prototype tests completed', target: '≥ 6 within 6 months' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 20 },
      { name: 'Market Potential', weight: 25 },
      { name: 'Financial Viability', weight: 20 },
      { name: 'Technical Feasibility', weight: 20 },
      { name: 'Risk & Dependencies', weight: 15 },
    ],
    groups: ['g-rnd', 'g-sales', 'g-service', 'g-ambassadors'],
  },
  'employee-experience': {
    keywords: ['employee', 'people', 'hr', 'talent', 'hybrid', 'work', 'wellbeing', 'learning', 'onboarding', 'engagement', 'skills', 'culture'],
    titles: ['Future of Work', 'Great Place to Work Ideas', 'Hybrid Work Experience'],
    objective: [
      'Find ideas that make work simpler, fairer and more rewarding, measured by engagement and retention.',
      'Generate ideas that help people learn faster, collaborate better across sites and stay with us longer.',
    ],
    description:
      'Our people are our advantage. We want ideas that remove everyday friction, improve wellbeing, speed up onboarding and help people grow. Everyone can contribute, from any site, function or level.',
    focusAreas: ['Onboarding', 'Learning and skills', 'Wellbeing', 'Hybrid collaboration', 'Recognition', 'HR self-service'],
    goals: ['Increase employee engagement', 'Reduce voluntary attrition', 'Shorten time to productivity for new joiners', 'Increase learning hours per employee', 'Simplify HR processes'],
    metrics: [
      { name: 'Engagement score', target: '+6 points in the next survey' },
      { name: 'Voluntary attrition', target: '-2 percentage points' },
      { name: 'Time to productivity', target: '-25% for new joiners' },
      { name: 'Ideas submitted', target: '≥ 40 ideas' },
      { name: 'Participating employees', target: '≥ 400 participants' },
    ],
    criteria: [
      { name: 'Strategic Fit', weight: 20 },
      { name: 'People Impact', weight: 30 },
      { name: 'Financial Viability', weight: 15 },
      { name: 'Operational Feasibility', weight: 20 },
      { name: 'Risk & Dependencies', weight: 15 },
    ],
    groups: ['g-hr', 'g-ambassadors', 'g-it'],
  },
}
