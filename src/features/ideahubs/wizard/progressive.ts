import type { IdeaHub } from '../../../domain/types'

/** AI-drafted or launched IdeaHubs are already filled in, so their steps open in full. */
export const hasAiContent = (hub: IdeaHub): boolean => Object.keys(hub.ai).length > 0 || hub.lifecycle === 'Launched'
