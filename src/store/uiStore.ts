import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiState {
  /** Desktop sidebar collapsed to the icon rail (persisted). */
  sidebarCollapsed: boolean
  /** Off-canvas navigation on phones, or the expanded overlay on tablets. */
  navDrawerOpen: boolean
  searchOpen: boolean
  copilotOpen: boolean
  /** Prompt to place in the Copilot input when it opens (e.g. a starter chosen on a page). */
  copilotDraft: string
  toggleSidebar: () => void
  setNavDrawer: (open: boolean) => void
  setSearch: (open: boolean) => void
  setCopilot: (open: boolean, draft?: string) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      navDrawerOpen: false,
      searchOpen: false,
      copilotOpen: false,
      copilotDraft: '',
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setNavDrawer: (navDrawerOpen) => set({ navDrawerOpen }),
      setSearch: (searchOpen) => set({ searchOpen }),
      setCopilot: (copilotOpen, draft) => set({ copilotOpen, copilotDraft: draft ?? '' }),
    }),
    { name: 'innovation-hub-ui', version: 1, partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) },
  ),
)
