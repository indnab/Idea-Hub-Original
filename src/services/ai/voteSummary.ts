import type { IdeaRecord } from '../../domain/idea'
import { estimateImpact } from './ideaActions'

/**
 * SIMULATED one-line summary and impact indicators for voters (spec AI-11). Built from the idea's
 * own content; a production system would generate the sentence with a language model.
 */

export interface VoteSummary {
  sentence: string
  value: { band: 'Low' | 'Medium' | 'High'; text: string }
  feasibility: { band: 'Low' | 'Medium' | 'High'; score: number }
  effort: 'Low' | 'Medium' | 'High'
}

const firstSentence = (s: string) => (s.split(/(?<=\.)\s/)[0] ?? s).replace(/\.$/, '')
const num = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/0$/, ''))

export function voteSummary(idea: IdeaRecord): VoteSummary {
  const e = idea.impact ?? estimateImpact(idea)
  const solution = firstSentence(idea.solution || idea.problem || idea.title)
  const what = solution.length > 110 ? `${solution.slice(0, 107).trimEnd()}…` : solution
  const feas = idea.feasibility ?? 3
  const cost = (e.costLowCr + e.costHighCr) / 2
  return {
    sentence: `${what}. ${idea.impact ? 'Estimated' : 'Could deliver about'} ₹${num(e.lowCr)}–${num(e.highCr)} Cr a year.`,
    value: { band: e.highCr >= 3 ? 'High' : e.highCr >= 1 ? 'Medium' : 'Low', text: `₹${num(e.lowCr)}–${num(e.highCr)} Cr / yr` },
    feasibility: { band: feas >= 3.8 ? 'High' : feas >= 2.8 ? 'Medium' : 'Low', score: feas },
    effort: cost >= 1 ? 'High' : cost >= 0.4 ? 'Medium' : 'Low',
  }
}
