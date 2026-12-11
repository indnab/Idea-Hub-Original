import { useRole } from '../store/sessionStore'
import type { ModuleAction } from './navigation'
import { can } from './permissions'

/** Page actions the current role may take. */
export function useModuleActions(actions: ModuleAction[]): ModuleAction[] {
  const role = useRole()
  return actions.filter((a) => can(role, a.capability))
}
