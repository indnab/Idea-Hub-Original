import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_ROLE, type RoleId } from '../app/roles'
import { can, type Capability } from '../app/permissions'

export interface SessionUser {
  name: string
  email: string
  department: string
}

/**
 * Each prototype role is played by a person, so conflict-of-interest rules are meaningful:
 * the evaluator and voter are not the author of the ideas they score (BR-VOT-03, BR-EVL-06), and
 * the moderator is not the employee who submits ideas.
 */
const NABAJYOTI: SessionUser = { name: 'Nabajyoti', email: 'nabajyoti@example.com', department: 'Innovation Office' }
/** Moderates the demo IdeaHubs; a different person from the ideator, so employees can join and moderators never shortlist their own ideas. */
export const DEMO_MODERATOR = 'Ishaan Malhotra'
export const ROLE_USER: Record<RoleId, SessionUser> = {
  Moderator: { name: DEMO_MODERATOR, email: 'ishaan.malhotra@example.com', department: 'Innovation Office · Programme Lead' },
  Ideator: NABAJYOTI,
  Contributor: NABAJYOTI,
  Administrator: NABAJYOTI,
  Voter: { name: 'Pooja Joshi', email: 'pooja.joshi@example.com', department: 'HR · Employee Experience' },
  Evaluator: { name: 'Lakshmi Krishnan', email: 'lakshmi.krishnan@example.com', department: 'IT · Data Science' },
  DecisionMaker: { name: 'Arvind Menon', email: 'arvind.menon@example.com', department: 'Business Head, Supply Chain' },
}

interface SessionState {
  role: RoleId
  user: SessionUser
  setRole: (role: RoleId) => void
}

/** Prototype session: the role decides who you are. Persisted per browser. */
export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      role: DEFAULT_ROLE,
      user: ROLE_USER[DEFAULT_ROLE],
      setRole: (role) => set({ role, user: ROLE_USER[role] }),
    }),
    {
      name: 'innovation-hub-session',
      version: 2,
      // The user always follows the role, whatever was stored.
      merge: (persisted, current) => {
        const role = ((persisted as Partial<SessionState> | undefined)?.role ?? current.role) as RoleId
        return { ...current, role, user: ROLE_USER[role] ?? ROLE_USER[DEFAULT_ROLE] }
      },
      migrate: (p) => p as SessionState,
    },
  ),
)

export function useRole(): RoleId {
  return useSession((s) => s.role)
}

/** True when the current role has the capability. */
export function useCan(capability: Capability): boolean {
  return can(useSession((s) => s.role), capability)
}
