import type { BusinessFunction, CommunityGroup, DistributionList, FunctionId, Person, Theme, ThemeId } from '../domain/types'
import type { IconName } from '../components/icons/Icon'

/** Reference data shared by every module, so names and counts match across screens. */

export const THEMES: Theme[] = [
  { id: 'supply-chain', name: 'Supply Chain' },
  { id: 'sustainability', name: 'Sustainability' },
  { id: 'customer-experience', name: 'Customer Experience' },
  { id: 'operational-excellence', name: 'Operational Excellence' },
  { id: 'digital-ai', name: 'Digital & AI' },
  { id: 'product-innovation', name: 'Product Innovation' },
  { id: 'employee-experience', name: 'Employee Experience' },
]

export const THEME_ICON: Record<ThemeId, IconName> = {
  'supply-chain': 'layers',
  sustainability: 'heart',
  'customer-experience': 'users',
  'operational-excellence': 'wrench',
  'digital-ai': 'cpu',
  'product-innovation': 'lightbulb',
  'employee-experience': 'user',
}

export const FUNCTIONS: BusinessFunction[] = [
  { id: 'manufacturing', name: 'Manufacturing' },
  { id: 'procurement', name: 'Procurement' },
  { id: 'logistics', name: 'Logistics' },
  { id: 'sales-marketing', name: 'Sales & Marketing' },
  { id: 'finance', name: 'Finance' },
  { id: 'it', name: 'IT' },
  { id: 'rnd', name: 'R&D' },
  { id: 'hr', name: 'HR' },
  { id: 'customer-service', name: 'Customer Service' },
]

export const THEME_NAME = Object.fromEntries(THEMES.map((t) => [t.id, t.name])) as Record<ThemeId, string>
export const FUNCTION_NAME = Object.fromEntries(FUNCTIONS.map((f) => [f.id, f.name])) as Record<FunctionId, string>

export const PEOPLE: Person[] = [
  { id: 'p-ananya', name: 'Ananya Iyer', title: 'Head of Logistics Analytics', fn: 'logistics', expertise: ['supply-chain', 'digital-ai'], speciality: 'logistics analytics and route optimisation' },
  { id: 'p-sanjay', name: 'Sanjay Gupta', title: 'VP Supply Chain', fn: 'logistics', expertise: ['supply-chain', 'operational-excellence'], speciality: 'end-to-end supply chain strategy' },
  { id: 'p-vikram', name: 'Vikram Singh', title: 'Director, Procurement', fn: 'procurement', expertise: ['supply-chain', 'operational-excellence'], speciality: 'strategic sourcing and supplier management' },
  { id: 'p-nikhil', name: 'Nikhil Bansal', title: 'Fleet Operations Manager', fn: 'logistics', expertise: ['supply-chain', 'sustainability'], speciality: 'fleet operations and EV transition' },
  { id: 'p-ritu', name: 'Ritu Agarwal', title: 'Category Manager, Packaging', fn: 'procurement', expertise: ['sustainability', 'supply-chain'], speciality: 'packaging and circular materials' },
  { id: 'p-meera', name: 'Meera Nair', title: 'Sustainability Lead', fn: 'manufacturing', expertise: ['sustainability'], speciality: 'decarbonisation and ESG reporting' },
  { id: 'p-manish', name: 'Manish Tiwari', title: 'EHS Manager', fn: 'manufacturing', expertise: ['sustainability', 'operational-excellence'], speciality: 'environment, health and safety' },
  { id: 'p-rohan', name: 'Rohan Das', title: 'Plant Head, Pune', fn: 'manufacturing', expertise: ['operational-excellence', 'sustainability'], speciality: 'plant operations and energy efficiency' },
  { id: 'p-farhan', name: 'Farhan Ali', title: 'Lean Six Sigma Black Belt', fn: 'manufacturing', expertise: ['operational-excellence'], speciality: 'lean and continuous improvement' },
  { id: 'p-suresh', name: 'Suresh Babu', title: 'Head of Quality', fn: 'manufacturing', expertise: ['operational-excellence', 'product-innovation'], speciality: 'quality systems and defect reduction' },
  { id: 'p-karthik', name: 'Karthik Reddy', title: 'Chief Architect', fn: 'it', expertise: ['digital-ai'], speciality: 'enterprise architecture and integration' },
  { id: 'p-lakshmi', name: 'Lakshmi Krishnan', title: 'Data Science Manager', fn: 'it', expertise: ['digital-ai', 'customer-experience'], speciality: 'machine learning and analytics' },
  { id: 'p-divya', name: 'Divya Pillai', title: 'Digital Transformation Lead', fn: 'it', expertise: ['digital-ai', 'operational-excellence'], speciality: 'digital adoption and automation' },
  { id: 'p-aisha', name: 'Aisha Khan', title: 'Director, Customer Experience', fn: 'customer-service', expertise: ['customer-experience'], speciality: 'customer journeys and service design' },
  { id: 'p-sneha', name: 'Sneha Kulkarni', title: 'Head of Marketing', fn: 'sales-marketing', expertise: ['customer-experience', 'product-innovation'], speciality: 'brand, pricing and go-to-market' },
  { id: 'p-arjun', name: 'Arjun Mehta', title: 'Product Director', fn: 'rnd', expertise: ['product-innovation', 'digital-ai'], speciality: 'product strategy and roadmaps' },
  { id: 'p-neha', name: 'Neha Kapoor', title: 'HR Business Partner', fn: 'hr', expertise: ['employee-experience'], speciality: 'workforce planning and engagement' },
  { id: 'p-pooja', name: 'Pooja Joshi', title: 'Employee Experience Lead', fn: 'hr', expertise: ['employee-experience', 'digital-ai'], speciality: 'employee journeys and digital workplace' },
  { id: 'p-kavita', name: 'Kavita Rao', title: 'Finance Controller', fn: 'finance', expertise: ['operational-excellence'], speciality: 'business cases and financial viability' },
  { id: 'p-deepak', name: 'Deepak Menon', title: 'Risk & Compliance Lead', fn: 'finance', expertise: [], speciality: 'risk, compliance and dependencies' },
]

export const PERSON_BY_ID = Object.fromEntries(PEOPLE.map((p) => [p.id, p])) as Record<string, Person>

/** Specialists the AI adds to every panel so Financial Viability and Risk are covered. */
export const FINANCE_EVALUATOR = 'p-kavita'
export const RISK_EVALUATOR = 'p-deepak'

export const GROUPS: CommunityGroup[] = [
  { id: 'g-logistics', name: 'Logistics & Distribution', members: 412, fn: 'logistics' },
  { id: 'g-procurement', name: 'Procurement Community', members: 186, fn: 'procurement' },
  { id: 'g-plants', name: 'Plant Operations – All Sites', members: 1240, fn: 'manufacturing' },
  { id: 'g-it', name: 'IT & Digital', members: 530, fn: 'it' },
  { id: 'g-service', name: 'Customer Service Centres', members: 640, fn: 'customer-service' },
  { id: 'g-rnd', name: 'R&D Engineers', members: 320, fn: 'rnd' },
  { id: 'g-sales', name: 'Sales & Marketing', members: 450, fn: 'sales-marketing' },
  { id: 'g-finance', name: 'Finance', members: 210, fn: 'finance' },
  { id: 'g-hr', name: 'HR & People', members: 140, fn: 'hr' },
  { id: 'g-green', name: 'Sustainability Champions', members: 95 },
  { id: 'g-data', name: 'Data & Analytics Guild', members: 118 },
  { id: 'g-ambassadors', name: 'Innovation Ambassadors', members: 60 },
]

export const GROUP_BY_ID = Object.fromEntries(GROUPS.map((g) => [g.id, g])) as Record<string, CommunityGroup>

export const DISTRIBUTION_LISTS: DistributionList[] = [
  { id: 'dl-all-employees', name: 'All Employees', members: 4820 },
  { id: 'dl-plant-heads', name: 'Plant Heads & Managers', members: 64 },
  { id: 'dl-supply-chain', name: 'Supply Chain Leaders', members: 38 },
  { id: 'dl-it-leads', name: 'IT Leads', members: 52 },
  { id: 'dl-quality', name: 'Quality Circle', members: 140 },
  { id: 'dl-graduates', name: 'Graduate Trainees', members: 210 },
]

export const DISTRIBUTION_LIST_BY_ID = Object.fromEntries(DISTRIBUTION_LISTS.map((d) => [d.id, d])) as Record<string, DistributionList>
