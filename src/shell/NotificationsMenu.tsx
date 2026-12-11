import { Link } from 'react-router-dom'
import { NAV_BY_ID } from '../app/navigation'
import { AiSparkle } from '../components/ai/AiMark'
import { IconButton } from '../components/ui/Button'
import { Popover } from '../components/ui/Popover'
import { cx } from '../lib/cx'
import type { NotificationRecord } from '../mock/shell'
import { useNotificationStore } from '../store/notificationStore'
import { useOpenNotification, useRoleNotifications } from './hooks'

/** One notification row; shared by the bell menu and the Notifications page. */
export function NotificationRow({ n, read, onOpen }: { n: NotificationRecord; read: boolean; onOpen: (n: NotificationRecord) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cx('flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50', !read && 'bg-primary-25/60')}
    >
      <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', read ? 'bg-transparent' : 'bg-primary-500')} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-fg">
          {n.ai && <AiSparkle size={13} />}
          {n.title}
          {!read && <span className="sr-only">(unread)</span>}
        </span>
        <span className="mt-0.5 block text-xs text-fg-muted">{n.body}</span>
        <span className="mt-1 block text-2xs text-fg-subtle">
          {n.time} · {NAV_BY_ID[n.nav].label}
        </span>
      </span>
    </button>
  )
}

export function NotificationsMenu() {
  const { items, unread, readIds } = useRoleNotifications()
  const markAllRead = useNotificationStore((s) => s.markAllRead)
  const open = useOpenNotification()

  return (
    <Popover
      label="Notifications"
      width={380}
      trigger={(p) => <IconButton icon="bell" label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'} dot={unread.length > 0} {...p} />}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">
              Notifications {unread.length > 0 && <span className="ml-1 font-normal text-fg-muted">· {unread.length} unread</span>}
            </p>
            {unread.length > 0 && (
              <button type="button" onClick={() => markAllRead(items.map((n) => n.id))} className="text-xs font-medium text-link hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="ih-scroll max-h-[60dvh] divide-y divide-border overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-fg-muted">You're all caught up.</p>
            ) : (
              items.slice(0, 6).map((n) => (
                <NotificationRow
                  key={n.id}
                  n={n}
                  read={readIds.includes(n.id)}
                  onOpen={(x) => {
                    close()
                    open(x)
                  }}
                />
              ))
            )}
          </div>
          <Link to="/notifications" onClick={close} className="block border-t border-border px-4 py-2.5 text-center text-sm font-medium text-link hover:bg-gray-50">
            View all notifications
          </Link>
        </>
      )}
    </Popover>
  )
}
