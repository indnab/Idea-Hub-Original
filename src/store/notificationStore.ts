import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { NOTIFICATIONS, type NotificationRecord } from '../mock/shell'
import type { RoleId } from '../app/roles'

interface NotificationState {
  readIds: string[]
  markRead: (id: string) => void
  markAllRead: (ids: string[]) => void
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set) => ({
      readIds: [],
      markRead: (id) => set((s) => (s.readIds.includes(id) ? s : { readIds: [...s.readIds, id] })),
      markAllRead: (ids) => set((s) => ({ readIds: Array.from(new Set([...s.readIds, ...ids])) })),
    }),
    { name: 'innovation-hub-notifications', version: 1 },
  ),
)

export function notificationsFor(role: RoleId): NotificationRecord[] {
  return NOTIFICATIONS.filter((n) => n.roles.includes(role))
}
