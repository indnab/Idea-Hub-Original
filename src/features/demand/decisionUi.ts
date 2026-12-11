import { useCallback } from 'react'
import type { IconName } from '../../components/icons/Icon'
import type { BadgeTone } from '../../components/ui/Badge'
import type { DecisionKind, DemandPriority, DemandStatus } from '../../domain/decision'
import type { IdeaRecord } from '../../domain/idea'
import { adviseDecision, type DecisionAdvice } from '../../services/ai/decisionAdvisor'
import { useCampaigns } from '../../store/campaignStore'
import { useEvaluationStore } from '../../store/evaluationStore'
import { useAllIdeas } from '../../store/ideaStore'
import { useReviewStore } from '../../store/reviewStore'

export const DECISION_TONE: Record<DecisionKind, BadgeTone> = { Accept: 'success', Reject: 'danger', Park: 'neutral', RequestInfo: 'warning', Merge: 'info' }
export const DECISION_ICON: Record<DecisionKind, IconName> = { Accept: 'checkCircle', Reject: 'x', Park: 'clock', RequestInfo: 'message', Merge: 'layers' }
export const RISK_TONE: Record<'High' | 'Medium' | 'Low', BadgeTone> = { High: 'danger', Medium: 'warning', Low: 'success' }
export const BAND_TONE: Record<'High' | 'Medium' | 'Low', BadgeTone> = { High: 'success', Medium: 'info', Low: 'neutral' }
export const PRIORITY_TONE: Record<DemandPriority, BadgeTone> = { Critical: 'danger', High: 'warning', Medium: 'info', Low: 'neutral' }
export const DEMAND_STATUS_TONE: Record<DemandStatus, BadgeTone> = { Raised: 'primary', 'In delivery': 'info', Delivered: 'success' }

/** "4–12 mo", or "1 mo" when the range is a single value. */
export function paybackText([lo, hi]: [number, number]): string {
  return lo === hi ? `${lo} mo` : `${lo}–${hi} mo`
}

/** ₹1.9–3.8 Cr / yr */
export function valueRange(a: DecisionAdvice['financial']): string {
  const n = (x: number) => (x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2))
  return `₹${n(a.lowCr)}–${n(a.highCr)} Cr / yr`
}

/** Advice for any idea, from the same idea, review and evaluation records every module uses. */
export function useAdvisor(): (idea: IdeaRecord) => DecisionAdvice {
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const runs = useReviewStore((s) => s.runs)
  const evaluations = useEvaluationStore((s) => s.evaluations)
  return useCallback(
    (idea: IdeaRecord) =>
      adviseDecision({
        idea,
        hub: hubs.find((h) => h.id === idea.hubId),
        all,
        run: runs.filter((r) => r.ideaId === idea.id && r.synthesis).at(-1),
        evaluationScores: evaluations.filter((e) => e.ideaId === idea.id && e.status === 'Completed' && e.weightedScore !== undefined).map((e) => e.weightedScore!),
      }),
    [all, hubs, runs, evaluations],
  )
}
