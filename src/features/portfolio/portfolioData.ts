import { useCallback, useMemo } from 'react'
import { can } from '../../app/permissions'
import { canSeeHub } from '../../domain/access'
import type { BadgeTone } from '../../components/ui/Badge'
import { benefitRow, type BenefitRow, type BenefitStatus } from '../../domain/benefits'
import type { Demand } from '../../domain/decision'
import type { IdeaRecord, IdeaStatus } from '../../domain/idea'
import { useBenefitStore } from '../../store/benefitStore'
import { useCampaigns } from '../../store/campaignStore'
import { useAllDemands } from '../../store/decisionStore'
import { useAllIdeas } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'

/** Lifecycle stages of the portfolio, by where each idea is today. */
export const LIFECYCLE: { id: string; label: string; statuses: IdeaStatus[] }[] = [
  { id: 'submitted', label: 'Submitted', statuses: ['Submitted'] },
  { id: 'shortlisted', label: 'Shortlisted', statuses: ['Shortlisted'] },
  { id: 'evaluation', label: 'Evaluation', statuses: ['InEvaluation'] },
  { id: 'decision', label: 'Decision', statuses: ['ForDecision', 'MoreInfoRequested'] },
  { id: 'approved', label: 'Approved', statuses: ['Accepted'] },
  { id: 'implementation', label: 'Implementation', statuses: ['InImplementation'] },
  { id: 'realized', label: 'Implemented', statuses: ['Implemented'] },
  { id: 'closed', label: 'Parked & closed', statuses: ['NotShortlisted', 'Rejected', 'Parked', 'Merged'] },
]
export const LIFECYCLE_BY_ID = Object.fromEntries(LIFECYCLE.map((s) => [s.id, s]))

export const BENEFIT_TONE: Record<BenefitStatus, BadgeTone> = { 'Not started': 'neutral', 'On track': 'success', 'At risk': 'warning', Behind: 'danger', Achieved: 'success' }

export const APPROVED: IdeaStatus[] = ['Accepted', 'InImplementation', 'Implemented']

export interface PortfolioKpis {
  total: number
  approved: number
  potentialCr: number
  realizedCr: number
  underImplementation: number
  implemented: number
  /** Approved ÷ submitted ideas. */
  conversion: number
  /** Approved ÷ decided ideas. */
  acceptance: number
}

export function portfolioKpis(ideas: IdeaRecord[]): PortfolioKpis {
  const approved = ideas.filter((i) => APPROVED.includes(i.status))
  const decided = ideas.filter((i) => [...APPROVED, 'Rejected', 'Parked', 'Merged'].includes(i.status))
  return {
    total: ideas.length,
    approved: approved.length,
    potentialCr: approved.reduce((s, i) => s + (i.potentialCr ?? 0), 0),
    realizedCr: approved.reduce((s, i) => s + (i.realizedCr ?? 0), 0),
    underImplementation: ideas.filter((i) => i.status === 'InImplementation').length,
    implemented: ideas.filter((i) => i.status === 'Implemented').length,
    conversion: ideas.length ? approved.length / ideas.length : 0,
    acceptance: decided.length ? approved.length / decided.length : 0,
  }
}

/**
 * Ideas in the viewer's portfolio scope (record-level visibility; roles without the enterprise
 * view see only ideas they wrote, contribute to or evaluated), plus demand and benefit lookups.
 */
export function usePortfolioData() {
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const demands = useAllDemands()
  const entries = useBenefitStore((s) => s.entries)
  const enterprise = can(role, 'portfolio.viewEnterprise')
  const scope = useMemo(() => {
    const ok = new Set(hubs.filter((h) => canSeeHub(h, role, user.name, joined)).map((h) => h.id))
    const mine = (i: IdeaRecord) => i.author === user.name || i.contributors.some((c) => c.name === user.name) || Boolean(i.evaluators?.includes(user.name))
    return all.filter((i) => ok.has(i.hubId) && (enterprise || mine(i)))
  }, [all, hubs, joined, role, user.name, enterprise])
  const demandByIdea = useMemo(() => new Map(demands.map((d) => [d.ideaId, d])), [demands])
  const demandOf = useCallback((id: string): Demand | undefined => demandByIdea.get(id), [demandByIdea])
  const benefitOf = useCallback((i: IdeaRecord): BenefitRow => benefitRow(i, demandByIdea.get(i.id), entries), [demandByIdea, entries])
  return { all, scope, hubs, demands, demandOf, benefitOf, enterprise, role, user }
}
