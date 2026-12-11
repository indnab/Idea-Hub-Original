/**
 * The prototype runs on a fixed "today" so demo data and relative dates stay stable,
 * as the QA Activity Tracker does with DEMO_TODAY.
 */
export const APP_TODAY = '2026-12-08'

const DAY = 86_400_000
const todayMs = Date.parse(`${APP_TODAY}T00:00:00Z`)

/** ISO date `n` days before today (negative = in the future). */
export function daysAgo(n: number): string {
  return new Date(todayMs - Math.round(n) * DAY).toISOString().slice(0, 10)
}

/** Whole days between an ISO date and today (positive = in the past). */
export function ageInDays(iso: string): number {
  return Math.round((todayMs - Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)) / DAY)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** 8 Dec 2026 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "Today", "Yesterday", "5 days ago", "3 weeks ago", then the date. */
export function formatRelative(iso: string): string {
  const d = ageInDays(iso)
  if (d <= 0) return 'Today'
  if (d === 1) return 'Yesterday'
  if (d < 14) return `${d} days ago`
  if (d < 60) return `${Math.round(d / 7)} weeks ago`
  return formatDate(iso)
}
