import type { RoleId } from '../app/roles'
import { can } from '../app/permissions'
import { APP_TODAY, formatDate } from './dates'
import { hubStatus } from './ideahub'
import type { IdeaRecord } from './idea'
import type { IdeaHub } from './types'

/** Voting rules (spec BR-VOT-01..07). Pure functions shared by the Voting page and tests. */

export const VOTE_BUDGET = 10

export interface StoredVote {
  ideaId: string
  hubId: string
  voter: string
  rating: number
}

/** Voting is open from submission start until the voting end date (voting may run during submissions). */
export function votingOpen(hub: IdeaHub | undefined, today = APP_TODAY): boolean {
  if (!hub || hub.lifecycle !== 'Launched' || hub.closedAt) return false
  return hub.schedule.submissionStart <= today && hub.schedule.votingEnd >= today
}

/**
 * Results are public once voting has ended, or once the shortlist is closed and no idea is
 * still waiting for votes (BR-VOT-05). Moderators of the IdeaHub always see them.
 */
export function resultsVisible(hub: IdeaHub | undefined, ideas: IdeaRecord[], viewerManages: boolean): boolean {
  if (viewerManages) return true
  if (!hub) return false
  return !votingOpen(hub) || !ideas.some((i) => i.hubId === hub.id && i.status === 'Submitted')
}

export type VoteBlock = { ok: true } | { ok: false; reason: string }

export function canVote(idea: IdeaRecord, hub: IdeaHub | undefined, role: RoleId, user: string, votesUsedInHub: number, alreadyVoted: boolean): VoteBlock {
  if (!can(role, 'idea.vote')) return { ok: false, reason: 'Your role cannot vote' }
  if (idea.author === user) return { ok: false, reason: 'You can’t vote on your own idea' }
  if (idea.contributors.some((c) => c.name === user)) return { ok: false, reason: 'You can’t vote on ideas you contribute to' }
  if (hub?.moderator === user) return { ok: false, reason: 'Moderators don’t vote in their own IdeaHub' }
  if (idea.status !== 'Submitted') return { ok: false, reason: idea.status === 'Shortlisted' ? 'Already shortlisted; voting is closed for this idea' : 'This idea is not open for voting' }
  if (!votingOpen(hub)) return { ok: false, reason: hub ? `Voting ended on ${formatDate(hub.schedule.votingEnd)}` : 'Voting is closed' }
  if (!alreadyVoted && votesUsedInHub >= VOTE_BUDGET) return { ok: false, reason: `No votes left in this IdeaHub (${VOTE_BUDGET} used). Withdraw a vote to vote again.` }
  return { ok: true }
}

/**
 * Tally for an idea: the seed's recorded votes (with an average derived from its impact score)
 * combined with votes cast in this browser.
 */
export function tally(idea: IdeaRecord, votes: StoredVote[]): { count: number; average: number; score: number } {
  const mine = votes.filter((v) => v.ideaId === idea.id)
  const seedCount = idea.votes
  const seedAvg = Math.max(2, Math.min(4.8, 2.2 + (idea.impactScore ?? 3) * 0.5))
  const count = seedCount + mine.length
  const average = count ? (seedCount * seedAvg + mine.reduce((s, v) => s + v.rating, 0)) / count : 0
  // Ranking score: average rating, with a small boost for participation.
  const score = Math.round((average + Math.log10(count + 1) * 0.6) * 100) / 100
  return { count, average: Math.round(average * 10) / 10, score }
}

export function liveVotingHubs(hubs: IdeaHub[]): IdeaHub[] {
  return hubs.filter((h) => votingOpen(h) && hubStatus(h) !== 'Draft')
}
