import { can } from '../../../app/permissions'
import type { RoleId } from '../../../app/roles'
import type { AiContext } from '../platform/types'

/**
 * Context-aware suggested prompts (FR-CPL-02): the page you are on and the record you have open
 * come first, then prompts that fit your role. Every prompt maps to a Copilot skill.
 */

const PAGE: Record<string, string[]> = {
  overview: ['Prepare an executive innovation report', 'Show the five highest-value ideas', 'Summarize pending business decisions'],
  discover: ['Recommend new innovation campaigns', 'Find ideas related to procurement cost reduction', 'What technology trends apply to procurement?'],
  ideahubs: ['Recommend new innovation campaigns', 'Identify overlapping ideas', 'Identify stalled evaluations'],
  ideas: ['Find ideas related to procurement cost reduction', 'Identify overlapping ideas', 'Show the five highest-value ideas'],
  studio: ['Find lessons learned on supplier onboarding', 'Identify overlapping ideas', 'Find ideas related to energy cost'],
  voting: ['Summarise ideas open for voting', 'Identify overlapping ideas', 'Find ideas related to customer service'],
  evaluations: ['Identify stalled evaluations', 'Identify overlapping ideas', 'Show the five highest-value ideas'],
  demand: ['Summarize pending business decisions', 'Identify overlapping ideas', 'Which ideas are quick wins?'],
  portfolio: ['Prepare an executive innovation report', 'Which initiatives are behind on benefits?', 'Show the five highest-value ideas'],
  knowledge: ['Find lessons learned on predictive maintenance', 'What technology trends apply to procurement?', 'Show best practices for running a pilot'],
  copilot: ['Find ideas related to procurement cost reduction', 'Show the five highest-value ideas', 'Identify overlapping ideas'],
}

const ROLE: Record<RoleId, string[]> = {
  Moderator: ['Identify stalled evaluations', 'Recommend new innovation campaigns', 'Identify overlapping ideas'],
  Ideator: ['Find ideas related to procurement cost reduction', 'Find lessons learned on cost reduction', 'Show the five highest-value ideas'],
  Contributor: ['Find lessons learned on supplier onboarding', 'Identify overlapping ideas', 'Find ideas related to warehouse automation'],
  Voter: ['Summarise ideas open for voting', 'Find ideas related to cost reduction', 'Show the five highest-value ideas'],
  Evaluator: ['Identify stalled evaluations', 'Find ideas related to automation', 'Find lessons learned on GenAI'],
  DecisionMaker: ['Summarize pending business decisions', 'Prepare an executive innovation report', 'Which ideas are quick wins?'],
  Administrator: ['Prepare an executive innovation report', 'Identify stalled evaluations', 'Recommend new innovation campaigns'],
}

export function suggestedPrompts(ctx: AiContext, limit = 5): string[] {
  const entity: string[] =
    ctx.entity?.kind === 'idea'
      ? ['Summarise this idea', 'Find ideas similar to this one', 'What lessons learned apply to this idea?']
      : ctx.entity?.kind === 'knowledge'
        ? ['Find ideas related to this topic', 'Recommend new innovation campaigns']
        : []
  const page = PAGE[ctx.pageId ?? ''] ?? PAGE.copilot
  const role = ROLE[ctx.role].filter((p) => !/executive/.test(p) || can(ctx.role, 'portfolio.viewEnterprise'))
  return [...new Set([...entity, ...page, ...role])].slice(0, limit)
}

/** The example questions from the brief, shown on the Copilot page. */
export const EXAMPLE_QUESTIONS = [
  'Find ideas related to procurement cost reduction.',
  'Show the five highest-value ideas.',
  'Identify overlapping ideas.',
  'Summarize pending business decisions.',
  'Recommend new innovation campaigns.',
  'Identify stalled evaluations.',
  'Prepare an executive innovation report.',
]
