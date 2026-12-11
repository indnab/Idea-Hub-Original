import type { HubSchedule, IdeaHub } from '../../../domain/types'
import type { CampaignDraft } from './useCampaignDraft'

export interface StepProps {
  draft: CampaignDraft
  /** The moderator's brief, passed to per-section regeneration. */
  prompt: string
  goTo: (step: number) => void
  /** Fields that can no longer change (e.g. the start date of a live IdeaHub). */
  locked: (keyof IdeaHub | keyof HubSchedule)[]
}
