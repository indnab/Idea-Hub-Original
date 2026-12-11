import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { NAV_BY_ID } from '../app/navigation'
import type { NotificationRecord } from '../mock/shell'
import { notificationsFor, useNotificationStore } from '../store/notificationStore'
import { useRole } from '../store/sessionStore'
import { useUi } from '../store/uiStore'

/** Notifications for the current role, with read state. */
export function useRoleNotifications() {
  const role = useRole()
  const readIds = useNotificationStore((s) => s.readIds)
  const items = notificationsFor(role)
  const unread = items.filter((n) => !readIds.includes(n.id))
  return { items, unread, readIds }
}

/** Marks a notification read and opens the page it refers to. */
export function useOpenNotification() {
  const navigate = useNavigate()
  const markRead = useNotificationStore((s) => s.markRead)
  return (n: NotificationRecord) => {
    markRead(n.id)
    navigate(NAV_BY_ID[n.nav].path)
  }
}

/** Ctrl/⌘ + J toggles the Copilot from anywhere. */
export function useCopilotShortcut() {
  const setCopilot = useUi((s) => s.setCopilot)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setCopilot(!useUi.getState().copilotOpen)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [setCopilot])
}
