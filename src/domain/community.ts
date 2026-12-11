import { DISTRIBUTION_LIST_BY_ID, GROUP_BY_ID } from '../mock/catalog'
import type { CommunityPlan, IdeaHub } from './types'

export const EMPTY_COMMUNITY: CommunityPlan = { individuals: [], lists: [], groupRows: [] }

export const communityOf = (hub: Pick<IdeaHub, 'community'>): CommunityPlan => hub.community ?? EMPTY_COMMUNITY

/** Number of entries added through the three participant types. */
export function communityEntryCount(hub: Pick<IdeaHub, 'community'>): number {
  const c = communityOf(hub)
  return c.individuals.length + c.lists.length + c.groupRows.length
}

/** Approximate reach: catalogue groups, distribution lists and named people (people counted once). */
export function communityReach(hub: Pick<IdeaHub, 'community' | 'groups'>): number {
  const c = communityOf(hub)
  const people = new Set([...c.individuals.map((i) => i.personId), ...c.groupRows.map((r) => r.personId)])
  return (
    hub.groups.reduce((n, id) => n + (GROUP_BY_ID[id]?.members ?? 0), 0) +
    c.lists.reduce((n, l) => n + (DISTRIBUTION_LIST_BY_ID[l.listId]?.members ?? 0), 0) +
    people.size
  )
}
