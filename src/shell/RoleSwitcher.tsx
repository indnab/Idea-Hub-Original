import { ROLES, ROLE_BY_ID } from '../app/roles'
import { Icon } from '../components/icons/Icon'
import { MenuItem, Popover } from '../components/ui/Popover'
import { useRole } from '../store/sessionStore'
import { useSwitchRole } from './useSwitchRole'

function RoleDot({ color }: { color: string }) {
  return <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
}

/** The list of roles, reused by the top-bar switcher, the mobile profile menu and the profile page. */
export function RoleList({ onDone }: { onDone?: () => void }) {
  const role = useRole()
  const switchRole = useSwitchRole()
  return (
    <div role="group" aria-label="Switch role">
      {ROLES.map((r) => (
        <MenuItem
          key={r.id}
          selected={r.id === role}
          description={r.summary}
          leading={<RoleDot color={r.color} />}
          onSelect={() => {
            switchRole(r.id)
            onDone?.()
          }}
        >
          {r.label}
        </MenuItem>
      ))}
    </div>
  )
}

/** Top-bar role switcher (tablet and desktop). */
export function RoleSwitcher() {
  const role = ROLE_BY_ID[useRole()]
  return (
    <Popover
      label="Switch role"
      role="menu"
      width={340}
      trigger={(p) => (
        <button
          type="button"
          {...p}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-white pr-2 pl-3 text-sm shadow-xs transition-colors hover:bg-gray-50"
        >
          <span className="size-2 rounded-full" style={{ background: role.color }} aria-hidden />
          <span className="hidden text-fg-muted lg:inline">Viewing as</span>
          <span className="max-w-[160px] truncate font-medium text-fg">{role.label}</span>
          <Icon name="chevronDown" size={14} className="text-fg-muted" />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="border-b border-border px-3 py-2.5">
            <p className="text-sm font-semibold">Switch role</p>
            <p className="text-xs text-fg-muted">Prototype only. Navigation and actions change with the role.</p>
          </div>
          <div className="ih-scroll max-h-[70dvh] overflow-y-auto py-1">
            <RoleList onDone={close} />
          </div>
        </>
      )}
    </Popover>
  )
}
