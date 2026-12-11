import { useNavigate } from 'react-router-dom'
import { PRIMARY_ACTION } from '../app/navigation'
import { Button, IconButton } from '../components/ui/Button'
import { useViewport } from '../lib/useMediaQuery'
import { useRole } from '../store/sessionStore'
import { useUi } from '../store/uiStore'
import { CopilotButton } from './CopilotPanel'
import { SearchTrigger } from './GlobalSearch'
import { LogoMark } from './Logo'
import { NotificationsMenu } from './NotificationsMenu'
import { ProfileMenu } from './ProfileMenu'
import { RoleSwitcher } from './RoleSwitcher'

export function Topbar() {
  const viewport = useViewport()
  const setNavDrawer = useUi((s) => s.setNavDrawer)
  const role = useRole()
  const action = PRIMARY_ACTION[role]
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-[var(--z-topbar)] flex h-[var(--layout-topbar-h)] shrink-0 items-center gap-2 [background:var(--topbar-bg)] px-3 sm:gap-3 sm:px-5">
      {viewport !== 'desktop' && <IconButton icon="menu" label="Open navigation" onClick={() => setNavDrawer(true)} />}
      {viewport === 'mobile' && (
        <span className="mr-auto inline-flex items-center gap-2">
          <LogoMark size={28} />
          <span className="text-sm font-semibold whitespace-nowrap">Original Idea Hub</span>
        </span>
      )}

      <div className="flex min-w-0 flex-1 justify-end md:justify-start">
        <SearchTrigger />
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Visibility lives on a wrapper: Button sets its own display, which would override `hidden`. */}
        {action && (
          <div className="hidden xl:block">
            <Button variant="primary" icon={action.icon} onClick={() => navigate(action.to)}>
              {action.label}
            </Button>
          </div>
        )}
        <CopilotButton />
        <div className="hidden md:block">
          <RoleSwitcher />
        </div>
        <NotificationsMenu />
        <ProfileMenu />
      </div>
    </header>
  )
}
