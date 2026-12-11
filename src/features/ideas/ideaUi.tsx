import { Badge, type BadgeTone } from '../../components/ui/Badge'
import { IDEA_STATUS_LABEL, type FieldOrigin, type IdeaStatus } from '../../domain/idea'
import { AiSparkle } from '../../components/ai/AiMark'

const TONE: Record<IdeaStatus, BadgeTone> = {
  Draft: 'neutral',
  Submitted: 'info',
  NotShortlisted: 'neutral',
  Shortlisted: 'primary',
  InEvaluation: 'warning',
  ForDecision: 'primary',
  MoreInfoRequested: 'warning',
  Accepted: 'success',
  Rejected: 'danger',
  Parked: 'neutral',
  Merged: 'neutral',
  InImplementation: 'info',
  Implemented: 'success',
  Withdrawn: 'neutral',
}

export function IdeaStatusBadge({ status }: { status: IdeaStatus }) {
  return (
    <Badge tone={TONE[status]} dot>
      {IDEA_STATUS_LABEL[status]}
    </Badge>
  )
}

/** Marks a field as AI-drafted or AI-drafted-then-edited (BR-AI-03, BR-AI-04). */
export function OriginTag({ origin }: { origin?: FieldOrigin }) {
  if (!origin) return null
  return origin === 'ai' ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-ai-200 bg-ai-50 px-1.5 py-0.5 text-2xs font-semibold text-ai-700">
      <AiSparkle size={10} /> AI-drafted
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-gray-50 px-1.5 py-0.5 text-2xs font-medium text-fg-muted">
      <AiSparkle size={10} className="text-fg-subtle" /> Edited by you
    </span>
  )
}
