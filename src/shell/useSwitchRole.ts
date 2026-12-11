import { useLocation, useNavigate } from 'react-router-dom'
import { NAV_ITEMS } from '../app/navigation'
import { ROLE_BY_ID, type RoleId } from '../app/roles'
import { toast } from '../components/ui/toastStore'
import { useSession } from '../store/sessionStore'

/**
 * Switches the prototype role. If the new role cannot open the current page,
 * goes to Overview and says why, instead of leaving the user on a no-access screen.
 */
export function useSwitchRole() {
  const setRole = useSession((s) => s.setRole)
  const current = useSession((s) => s.role)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  return (role: RoleId) => {
    if (role === current) return
    setRole(role)
    const item = NAV_ITEMS.find((n) => (n.path === '/' ? pathname === '/' : pathname.startsWith(n.path)))
    const label = ROLE_BY_ID[role].label
    if (item && !item.roles.includes(role)) {
      navigate('/')
      toast(`Now viewing as ${label}. ${item.label} isn't available to this role, so you're on Overview.`)
    } else {
      toast(`Now viewing as ${label}.`, 'success')
    }
  }
}
