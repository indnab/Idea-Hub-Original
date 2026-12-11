import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NAV_BY_ID, type NavId } from '../app/navigation'
import { ROLE_BY_ID } from '../app/roles'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/Feedback'
import { Page } from '../components/layout/Page'
import { useRole } from '../store/sessionStore'
import { useSwitchRole } from './useSwitchRole'

/**
 * Blocks pages the current role cannot open (deep links, bookmarks). Hiding the nav item is not
 * enough on its own (spec AC-HUB-06, AC-AGT-04).
 */
export function RouteGuard({ id, children }: { id: NavId; children: ReactNode }) {
  const role = useRole()
  const item = NAV_BY_ID[id]
  const switchRole = useSwitchRole()
  const navigate = useNavigate()
  if (item.roles.includes(role)) return <>{children}</>
  return (
    <Page>
      <div className="ih-card">
        <EmptyState
          icon="lock"
          title={`${item.label} isn't available to the ${ROLE_BY_ID[role].label} role`}
          description={`This page is for: ${item.roles.map((r) => ROLE_BY_ID[r].label).join(', ')}. Ask an administrator if you need access.`}
          action={
            <>
              <Button variant="secondary" icon="dashboard" onClick={() => navigate('/')}>
                Go to Overview
              </Button>
              <Button variant="primary" onClick={() => switchRole(item.roles[0])}>
                Switch to {ROLE_BY_ID[item.roles[0]].label}
              </Button>
            </>
          }
        />
      </div>
    </Page>
  )
}
