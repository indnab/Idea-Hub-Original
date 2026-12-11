import { useNavigate } from 'react-router-dom'
import { navForRole } from '../app/navigation'
import { ROLE_BY_ID } from '../app/roles'
import { Page, SplitLayout } from '../components/layout/Page'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { EmptyState } from '../components/ui/Feedback'
import { NotificationRow } from '../shell/NotificationsMenu'
import { useOpenNotification, useRoleNotifications } from '../shell/hooks'
import { RoleList } from '../shell/RoleSwitcher'
import { useNotificationStore } from '../store/notificationStore'
import { useSession } from '../store/sessionStore'

export function ProfilePage() {
  const user = useSession((s) => s.user)
  const role = useSession((s) => s.role)
  const meta = ROLE_BY_ID[role]
  const modules = navForRole(role)

  return (
    <Page width="narrow" header={{ title: 'My profile', breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'My profile' }] }}>
      <SplitLayout
        asideWidth={340}
        main={
          <Card>
            <div className="flex items-center gap-4">
              <Avatar name={user.name} size="lg" ring={meta.color} />
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">{user.name}</h2>
                <p className="text-sm text-fg-muted">{user.email}</p>
                <p className="text-sm text-fg-muted">{user.department}</p>
              </div>
            </div>
            <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-fg-muted">Current role</dt>
                <dd className="mt-1">
                  <Badge tone="primary" dot>
                    {meta.label}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">Modules available</dt>
                <dd className="mt-1 text-sm font-medium tabular">{modules.length}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-fg-muted">Sign-in</dt>
                <dd className="mt-1 text-sm text-fg-secondary">Prototype session. Production uses enterprise SSO.</dd>
              </div>
            </dl>
          </Card>
        }
        aside={
          <Card flush>
            <CardHeader divider title="Switch role" description="Navigation and actions follow the role." />
            <div className="py-1">
              <RoleList />
            </div>
          </Card>
        }
      />
    </Page>
  )
}

export function NotificationsPage() {
  const { items, unread, readIds } = useRoleNotifications()
  const markAllRead = useNotificationStore((s) => s.markAllRead)
  const open = useOpenNotification()

  return (
    <Page
      width="narrow"
      header={{
        title: 'Notifications',
        description: unread.length ? `${unread.length} unread` : "You're all caught up.",
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'Notifications' }],
        actions: unread.length ? (
          <Button variant="secondary" icon="check" onClick={() => markAllRead(items.map((n) => n.id))}>
            Mark all read
          </Button>
        ) : undefined,
      }}
    >
      <Card flush className="overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon="bell" title="No notifications" description="Updates about your IdeaHubs, ideas, votes and evaluations appear here." />
        ) : (
          <div className="divide-y divide-border">
            {items.map((n) => (
              <NotificationRow key={n.id} n={n} read={readIds.includes(n.id)} onOpen={open} />
            ))}
          </div>
        )}
      </Card>
    </Page>
  )
}

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <Page>
      <div className="ih-card">
        <EmptyState
          icon="compass"
          title="Page not found"
          description="The link may be out of date, or the page has moved."
          action={
            <Button variant="primary" icon="dashboard" onClick={() => navigate('/')}>
              Go to Overview
            </Button>
          }
        />
      </div>
    </Page>
  )
}
