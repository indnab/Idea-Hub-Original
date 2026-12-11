import { DEMO_MODERATOR } from './sessionStore'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { APP_TODAY } from '../domain/dates'
import { hubStatus, nextHubId } from '../domain/ideahub'
import { assessReadiness } from '../domain/readiness'
import type { IdeaHub } from '../domain/types'
import { SEED_HUBS } from '../mock/ideahubs'

export type LaunchResult = { ok: true; hub: IdeaHub } | { ok: false; reason: string }

interface CampaignState {
  hubs: IdeaHub[]
  /** IdeaHubs the demo user joined. */
  joined: string[]
  /** Creates or updates a draft; returns the stored IdeaHub (with its id). */
  saveDraft: (hub: IdeaHub) => IdeaHub
  /** Saves changes to an already launched IdeaHub. */
  saveLaunched: (hub: IdeaHub) => LaunchResult
  /** Launches a draft after re-checking readiness (the UI check is not the only gate). */
  launch: (hub: IdeaHub) => LaunchResult
  deleteDraft: (id: string) => void
  closeEarly: (id: string, reason: string) => void
  toggleJoin: (id: string) => void
  /** Counts a newly submitted idea against its IdeaHub. */
  addIdea: (hubId: string) => void
  resetDemo: () => void
}

export const useCampaigns = create<CampaignState>()(
  persist(
    (set, get) => ({
      hubs: SEED_HUBS,
      joined: [],
      saveDraft: (hub) => {
        const { hubs } = get()
        const stored: IdeaHub = { ...hub, id: hub.id || nextHubId(hubs), lifecycle: 'Draft', updatedAt: APP_TODAY }
        set({ hubs: hubs.some((h) => h.id === stored.id) ? hubs.map((h) => (h.id === stored.id ? stored : h)) : [...hubs, stored] })
        return stored
      },
      saveLaunched: (hub) => {
        const { hubs } = get()
        const r = assessReadiness(hub, hubs)
        if (!r.canLaunch) return { ok: false, reason: r.blocking[0]?.message ?? 'Fix the blocking issues first' }
        const stored: IdeaHub = { ...hub, updatedAt: APP_TODAY }
        set({ hubs: hubs.map((h) => (h.id === stored.id ? stored : h)) })
        return { ok: true, hub: stored }
      },
      launch: (hub) => {
        const { hubs } = get()
        const r = assessReadiness(hub, hubs)
        if (!r.canLaunch) return { ok: false, reason: r.blocking[0]?.message ?? 'Fix the blocking issues first' }
        const id = hub.id || nextHubId(hubs)
        const stored: IdeaHub = { ...hub, id, lifecycle: 'Launched', launchedAt: APP_TODAY, updatedAt: APP_TODAY }
        set({ hubs: hubs.some((h) => h.id === id) ? hubs.map((h) => (h.id === id ? stored : h)) : [...hubs, stored] })
        return { ok: true, hub: stored }
      },
      deleteDraft: (id) => set((s) => ({ hubs: s.hubs.filter((h) => !(h.id === id && h.lifecycle === 'Draft')) })),
      closeEarly: (id, reason) =>
        set((s) => ({ hubs: s.hubs.map((h) => (h.id === id && hubStatus(h) !== 'Draft' ? { ...h, closedAt: APP_TODAY, closedReason: reason, updatedAt: APP_TODAY } : h)) })),
      addIdea: (hubId) => set((s) => ({ hubs: s.hubs.map((h) => (h.id === hubId ? { ...h, ideaCount: h.ideaCount + 1 } : h)) })),
      toggleJoin: (id) => set((s) => ({ joined: s.joined.includes(id) ? s.joined.filter((x) => x !== id) : [...s.joined, id] })),
      resetDemo: () => set({ hubs: SEED_HUBS, joined: [] }),
    }),
    {
      name: 'innovation-hub-campaigns',
      version: 3,
      // v3: the Moderator role became its own persona; keep the user's IdeaHubs and move moderation over.
      migrate: (old, from) => {
        const prev = old as { hubs?: IdeaHub[]; joined?: string[] } | undefined
        if (from < 2 || !prev?.hubs) return { hubs: SEED_HUBS, joined: [] }
        return { hubs: prev.hubs.map((h) => (h.moderator === 'Nabajyoti' ? { ...h, moderator: DEMO_MODERATOR } : h)), joined: prev.joined ?? [] }
      },
    },
  ),
)
