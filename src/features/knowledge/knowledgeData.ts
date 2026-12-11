import { useMemo } from 'react'
import type { IconName } from '../../components/icons/Icon'
import type { BadgeTone } from '../../components/ui/Badge'
import type { KnowledgeKind } from '../../mock/knowledge'
import { takeSnapshot, type InnovationSnapshot } from '../../services/ai/platform/snapshot'
import { useBenefitStore } from '../../store/benefitStore'
import { useCampaigns } from '../../store/campaignStore'
import { useDecisionStore } from '../../store/decisionStore'
import { useEvaluationStore } from '../../store/evaluationStore'
import { useIdeaStore } from '../../store/ideaStore'
import { useReviewStore } from '../../store/reviewStore'
import { useSession } from '../../store/sessionStore'

export const KIND_ICON: Record<KnowledgeKind, IconName> = {
  'Historical idea': 'history',
  'Completed initiative': 'checkCircle',
  'Rejected idea': 'x',
  'Lesson learned': 'lightbulb',
  'Business case': 'rupee',
  'Best practice': 'star',
  'Technology trend': 'cpu',
}

export const KIND_TONE: Record<KnowledgeKind, BadgeTone> = {
  'Historical idea': 'neutral',
  'Completed initiative': 'success',
  'Rejected idea': 'danger',
  'Lesson learned': 'warning',
  'Business case': 'primary',
  'Best practice': 'info',
  'Technology trend': 'ai',
}

/**
 * The same snapshot the Copilot reads (records the user may see, knowledge items and semantic
 * indexes), recomputed when any underlying store changes.
 */
export function useInnovationSnapshot(): InnovationSnapshot {
  const ideas = useIdeaStore((s) => s.ideas)
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user.name)
  const decisions = useDecisionStore((s) => s)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  const runs = useReviewStore((s) => s.runs)
  const entries = useBenefitStore((s) => s.entries)
  // takeSnapshot reads these stores itself; the values are listed so the memo refreshes with them.
  return useMemo(() => takeSnapshot(), [ideas, hubs, joined, role, user, decisions, evaluations, runs, entries]) // eslint-disable-line react-hooks/exhaustive-deps
}
