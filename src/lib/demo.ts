/**
 * Demo controls. Every store persists under an `innovation-hub-*` key, and uploaded files live in
 * the `innovation-hub-docs` IndexedDB database. Resetting clears them all, so the next load starts
 * from the seed data. The session (current role) is kept so the presenter stays where they are.
 */
export const DEMO_PREFIX = 'innovation-hub-'
const KEEP = ['innovation-hub-session', 'innovation-hub-ui']

export function resetDemoData(): Promise<void> {
  for (const key of Object.keys(localStorage)) if (key.startsWith(DEMO_PREFIX) && !KEEP.includes(key)) localStorage.removeItem(key)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase('innovation-hub-docs')
      req.onsuccess = req.onerror = req.onblocked = () => resolve()
    } catch {
      resolve()
    }
  })
}
