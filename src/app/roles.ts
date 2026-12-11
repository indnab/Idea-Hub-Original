/**
 * Prototype roles. Release 1 has no SSO, so a role switcher stands in for sign-in
 * (product spec FR-X-05, NFR-SEC-07).
 */
export type RoleId = 'Moderator' | 'Ideator' | 'Contributor' | 'Voter' | 'Evaluator' | 'DecisionMaker' | 'Administrator'

export interface RoleMeta {
  id: RoleId
  label: string
  /** One line shown in the role switcher. */
  summary: string
  /** Avatar ring / chip colour. */
  color: string
}

export const ROLES: RoleMeta[] = [
  { id: 'Moderator', label: 'Moderator', summary: 'Runs IdeaHubs, invites the community, shortlists ideas', color: '#4f46e5' },
  { id: 'Ideator', label: 'Ideator', summary: 'Submits and improves ideas', color: '#0ea5e9' },
  { id: 'Contributor', label: 'Contributor', summary: 'Co-develops ideas they are invited to', color: '#14b8a6' },
  { id: 'Voter', label: 'Voter', summary: 'Reviews, rates and votes on ideas', color: '#f59e0b' },
  { id: 'Evaluator', label: 'Evaluator', summary: 'Scores shortlisted ideas against weighted criteria', color: '#f43f5e' },
  { id: 'DecisionMaker', label: 'Business Decision Maker', summary: 'Accepts, rejects or parks ideas; owns demand and value', color: '#027a48' },
  { id: 'Administrator', label: 'Administrator', summary: 'Users, roles, criteria templates and AI agents', color: '#475467' },
]

export const ROLE_BY_ID: Record<RoleId, RoleMeta> = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<RoleId, RoleMeta>

export const DEFAULT_ROLE: RoleId = 'Ideator'
