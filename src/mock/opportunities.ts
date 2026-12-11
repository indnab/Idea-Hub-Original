import { daysAgo } from '../domain/dates'
import type { Opportunity } from '../domain/types'

/** Opportunity backlog: the first stage of the innovation pipeline. */
const RAW: [string, Opportunity['theme'], Opportunity['fn'], Opportunity['source'], number, number, number][] = [
  ['Reduce inbound freight cost from southern suppliers', 'supply-chain', 'logistics', 'Employee', 6, 0.8, 1.6],
  ['Cut premium freight caused by late material releases', 'supply-chain', 'logistics', 'AI insight', 11, 0.5, 1.2],
  ['Lower carrying cost of slow-moving spare parts', 'supply-chain', 'procurement', 'Knowledge Hub', 19, 0.6, 1.0],
  ['Automate supplier onboarding and compliance checks', 'supply-chain', 'procurement', 'Employee', 27, 0.2, 0.4],
  ['Recover waste heat from paint-shop ovens', 'sustainability', 'manufacturing', 'Employee', 9, 0.4, 0.9],
  ['Switch forklift fleet to lithium-ion batteries', 'sustainability', 'logistics', 'Leadership', 23, 0.3, 0.5],
  ['Reuse treated water in cooling towers', 'sustainability', 'manufacturing', 'AI insight', 34, 0.2, 0.4],
  ['Reduce repeat calls about delivery dates', 'customer-experience', 'customer-service', 'AI insight', 5, 0.3, 0.7],
  ['Give dealers self-service access to warranty status', 'customer-experience', 'customer-service', 'Employee', 15, 0.2, 0.5],
  ['Cut unplanned downtime on the Chennai press line', 'operational-excellence', 'manufacturing', 'Employee', 4, 0.9, 1.8],
  ['Shorten changeovers on machining cells', 'operational-excellence', 'manufacturing', 'Knowledge Hub', 40, 0.4, 0.8],
  ['Automate three-way invoice matching', 'digital-ai', 'finance', 'Employee', 8, 0.3, 0.6],
  ['Speed up month-end close with automation', 'digital-ai', 'finance', 'AI insight', 13, 0.2, 0.5],
  ['Predict credit risk on dealer receivables', 'digital-ai', 'finance', 'Leadership', 29, 0.5, 1.1],
  ['Dynamic pricing for spare parts', 'digital-ai', 'sales-marketing', 'Employee', 17, 0.7, 1.5],
  ['Lead scoring for key-account sales', 'digital-ai', 'sales-marketing', 'AI insight', 22, 0.4, 0.9],
  ['Subscription service for connected equipment', 'product-innovation', 'rnd', 'Leadership', 31, 1.0, 2.5],
  ['Faster onboarding for shop-floor hires', 'employee-experience', 'hr', 'Employee', 12, 0.1, 0.3],
]

export const SEED_OPPORTUNITIES: Opportunity[] = RAW.map(([title, theme, fn, source, age, lo, hi], i) => ({
  id: `OPP-${String(i + 1).padStart(4, '0')}`,
  title,
  theme,
  fn,
  source,
  status: 'Open',
  createdAt: daysAgo(age),
  valueLowCr: lo,
  valueHighCr: hi,
}))
