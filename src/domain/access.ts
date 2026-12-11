import type { RoleId } from '../app/roles'
import { hubStatus } from './ideahub'
import type { IdeaHub } from './types'

/**
 * Record-level visibility for IdeaHubs (spec BR-SEC-02). Client-side in the prototype;
 * production enforces it on the server.
 */
export function canSeeHub(hub: IdeaHub, role: RoleId, userName: string, joined: string[]): boolean {
  if (role === 'Administrator') return true
  if (role === 'Moderator' && hub.moderator === userName) return true
  if (hubStatus(hub) === 'Draft') return false
  if (hub.visibility === 'Public') return true
  return role === 'DecisionMaker' || joined.includes(hub.id)
}

/** Edit, launch and close rights: the IdeaHub's own moderator, or an Administrator (BR-HUB-01). */
export function canManageHub(hub: IdeaHub, role: RoleId, userName: string): boolean {
  return role === 'Administrator' || (role === 'Moderator' && hub.moderator === userName)
}
