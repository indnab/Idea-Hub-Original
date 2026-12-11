import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { resetDemoData } from '../lib/demo'
import { SHOWCASE_ID } from '../mock/ideas'
import { ROLE_BY_ID } from '../app/roles'
import { Icon } from '../components/icons/Icon'
import { Avatar } from '../components/ui/Avatar'
import { MenuDivider, MenuItem, Popover } from '../components/ui/Popover'
import { toast } from '../components/ui/toastStore'
import { useSession } from '../store/sessionStore'
import { RoleList } from './RoleSwitcher'

export function ProfileMenu() {
  const user = useSession((s) => s.user)
  const role = ROLE_BY_ID[useSession((s) => s.role)]
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)

  return (
    <>
    <Modal
      open={confirm}
      onClose={() => setConfirm(false)}
      size="sm"
      title="Reset the demo data?"
      description="Everything created in this browser (ideas, votes, evaluations, decisions, demands, benefits, AI runs and approvals, uploaded files) is removed and the seed data is restored. Your current role is kept."
      footer={
        <>
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            icon="refresh"
            onClick={async () => {
              await resetDemoData()
              window.location.hash = '#/'
              window.location.reload()
            }}
          >
            Reset demo data
          </Button>
        </>
      }
    />
    <Popover
      label="Account"
      role="menu"
      width={300}
      trigger={(p) => (
        <button type="button" {...p} aria-label={`Account: ${user.name}, ${role.label}`} className="inline-flex items-center gap-2 rounded-full p-0.5 pr-1 transition-colors hover:bg-gray-100 lg:pr-2">
          <Avatar name={user.name} size="sm" ring={role.color} />
          <span className="hidden text-left leading-tight lg:block">
            <span className="block text-sm font-medium text-fg">{user.name}</span>
            <span className="block text-2xs text-fg-muted">{role.label}</span>
          </span>
          <Icon name="chevronDown" size={14} className="hidden text-fg-muted lg:block" />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-3 border-b border-border px-3 py-3">
            <Avatar name={user.name} size="md" ring={role.color} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-fg-muted">{user.email}</p>
              <p className="truncate text-xs text-fg-muted">{user.department}</p>
            </div>
          </div>
          {/* On phones the top-bar role switcher is hidden, so the roles live here. */}
          <div className="border-b border-border py-1 md:hidden">
            <p className="ih-overline px-3 pt-2 pb-1 text-fg-subtle">Switch role</p>
            <div className="ih-scroll max-h-[40dvh] overflow-y-auto">
              <RoleList onDone={close} />
            </div>
          </div>
          <div className="py-1">
            <MenuItem leading={<Icon name="user" size={16} className="mt-0.5 text-fg-muted" />} onSelect={() => (close(), navigate('/profile'))}>
              My profile
            </MenuItem>
            <MenuItem leading={<Icon name="bell" size={16} className="mt-0.5 text-fg-muted" />} onSelect={() => (close(), navigate('/notifications'))}>
              Notifications
            </MenuItem>
            <MenuDivider />
            <p className="ih-overline px-3 pt-2 pb-1 text-fg-subtle">Demo</p>
            <MenuItem leading={<Icon name="trendingUp" size={16} className="mt-0.5 text-fg-muted" />} onSelect={() => (close(), navigate(`/ideas/${SHOWCASE_ID}?tab=journey`))}>
              Showcase idea journey
            </MenuItem>
            <MenuItem leading={<Icon name="refresh" size={16} className="mt-0.5 text-fg-muted" />} onSelect={() => (close(), setConfirm(true))}>
              Reset demo data
            </MenuItem>
            <MenuDivider />
            <MenuItem
              leading={<Icon name="logOut" size={16} className="mt-0.5" />}
              onSelect={() => {
                close()
                toast('Sign-in arrives with enterprise SSO. In the prototype, switch roles instead.')
              }}
            >
              Sign out
            </MenuItem>
          </div>
        </>
      )}
    </Popover>
    </>
  )
}
