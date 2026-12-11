import { canOpen } from '../../../app/navigation'
import type { RoleId } from '../../../app/roles'
import { canSeeHub } from '../../../domain/access'
import type { BenefitEntry } from '../../../domain/benefits'
import type { Decision, Demand } from '../../../domain/decision'
import type { Evaluation } from '../../../domain/evaluation'
import type { IdeaRecord } from '../../../domain/idea'
import { buildKnowledge, ideaDoc, knowledgeDoc, type KnowledgeItem } from '../../../domain/knowledge'
import type { IdeaHub } from '../../../domain/types'
import { useBenefitStore } from '../../../store/benefitStore'
import { useCampaigns } from '../../../store/campaignStore'
import { getAllDecisions, getAllDemands, useDecisionStore } from '../../../store/decisionStore'
import { useEvaluationStore } from '../../../store/evaluationStore'
import { getAllIdeas, useIdeaStore } from '../../../store/ideaStore'
import { useReviewStore } from '../../../store/reviewStore'
import { useSession } from '../../../store/sessionStore'
import type { ReviewRun } from '../review/types'
import { buildIndex, type SemanticIndex } from './semantic'

/**
 * Everything the AI layer may read, already filtered to what the current user is allowed to see
 * (spec BR-SEC-02: AI never reveals records the user can't open). Built from the same stores as
 * every module; cached until one of them changes.
 */
export interface InnovationSnapshot {
  role: RoleId
  userName: string
  ideas: IdeaRecord[]
  hubs: IdeaHub[]
  demands: Demand[]
  decisions: Decision[]
  evaluations: Evaluation[]
  runs: ReviewRun[]
  benefitEntries: BenefitEntry[]
  knowledge: KnowledgeItem[]
  ideaIndex: SemanticIndex<IdeaRecord>
  knowledgeIndex: SemanticIndex<KnowledgeItem>
  /** Route for an idea, given what the role can open (decision pack for decision makers). */
  ideaRoute: (id: string) => string
}

export function visibleIdeas(all: IdeaRecord[], hubs: IdeaHub[], role: RoleId, userName: string, joined: string[]): IdeaRecord[] {
  const ok = new Set(hubs.filter((h) => canSeeHub(h, role, userName, joined)).map((h) => h.id))
  return all.filter((i) => (i.author === userName || (i.status !== 'Draft' && i.status !== 'Withdrawn')) && (ok.has(i.hubId) || i.author === userName))
}

let cacheKey: unknown[] = []
let cache: InnovationSnapshot | undefined

export function takeSnapshot(): InnovationSnapshot {
  const { role, user } = useSession.getState()
  const camp = useCampaigns.getState()
  const key = [role, user.name, useIdeaStore.getState().ideas, camp.hubs, camp.joined, useDecisionStore.getState(), useEvaluationStore.getState().evaluations, useReviewStore.getState().runs, useBenefitStore.getState().entries]
  if (cache && key.length === cacheKey.length && key.every((k, n) => k === cacheKey[n])) return cache
  const hubs = camp.hubs.filter((h) => canSeeHub(h, role, user.name, camp.joined))
  const ideas = visibleIdeas(getAllIdeas(), camp.hubs, role, user.name, camp.joined)
  const ids = new Set(ideas.map((i) => i.id))
  const demands = getAllDemands().filter((d) => ids.has(d.ideaId))
  const decisions = getAllDecisions().filter((d) => ids.has(d.ideaId))
  const knowledge = buildKnowledge({ ideas, hubs, demands, decisions })
  const packs = canOpen(role, 'demand')
  const decisionStatuses = ['ForDecision', 'MoreInfoRequested', 'Accepted', 'Rejected', 'Parked', 'Merged', 'InImplementation', 'Implemented']
  cache = {
    role,
    userName: user.name,
    ideas,
    hubs,
    demands,
    decisions,
    evaluations: useEvaluationStore.getState().evaluations.filter((e) => ids.has(e.ideaId)),
    runs: useReviewStore.getState().runs.filter((r) => ids.has(r.ideaId)),
    benefitEntries: useBenefitStore.getState().entries.filter((e) => ids.has(e.ideaId)),
    knowledge,
    ideaIndex: buildIndex(ideas.filter((i) => i.status !== 'Draft'), ideaDoc),
    knowledgeIndex: buildIndex(knowledge, knowledgeDoc),
    ideaRoute: (id) => {
      const i = ideas.find((x) => x.id === id)
      return packs && i && decisionStatuses.includes(i.status) ? `/demand/${id}` : `/ideas/${id}`
    },
  }
  cacheKey = key
  return cache
}
