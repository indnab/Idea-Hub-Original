import type { Recommendation } from '../../services/ai/review/types'

export const REC_TONE: Record<Recommendation, 'success' | 'warning' | 'danger'> = { 'Proceed to evaluation': 'success', 'Refine before evaluation': 'warning', 'Do not proceed': 'danger' }

export function scoreTone(s: number) {
  return s >= 4 ? 'text-success-700' : s >= 3 ? 'text-warning-700' : 'text-danger-700'
}
