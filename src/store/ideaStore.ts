import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { APP_TODAY } from '../domain/dates'
import { hubStatus } from '../domain/ideahub'
import {
  CONTENT_LABEL,
  changedFields,
  contentOf,
  ideaChecks,
  IDEA_STATUS_LABEL,
  nextIdeaId,
  versionsOf,
  type ActivityEntry,
  type IdeaRecord,
  type IdeaStatus,
} from '../domain/idea'
import { SEED_IDEAS } from '../mock/ideas'
import { topSimilarity } from '../services/ai/similarity'
import { useCampaigns } from './campaignStore'

export type IdeaResult = { ok: true; idea: IdeaRecord } | { ok: false; reason: string }

export interface MutateOptions {
  actor: string
  /** Activity line, e.g. "commented". Omit for silent changes. */
  activity?: { kind: ActivityEntry['kind']; text: string }
  /** Version summary when content changed (a default lists the changed fields). */
  versionSummary?: string
  aiAssisted?: boolean
}

interface IdeaState {
  /** Ideas created or changed in this browser. Seed ideas with the same id are replaced by these. */
  ideas: IdeaRecord[]
  saveDraft: (idea: IdeaRecord, actor?: string) => IdeaRecord
  /** Submits after re-checking readiness; the UI check is not the only gate. */
  submit: (idea: IdeaRecord, actor?: string) => IdeaResult
  withdraw: (id: string, actor?: string) => void
  /** Moderator actions that move a submitted idea along (shortlist, start evaluation). */
  setStatus: (id: string, status: IdeaStatus, actor?: string) => void
  /**
   * The single write path for the Idea Workspace. Applies a change to one idea and, when its
   * content changed, appends a version; optionally logs an activity entry.
   */
  mutate: (id: string, change: (i: IdeaRecord) => IdeaRecord, opts: MutateOptions) => IdeaRecord | undefined
  resetDemo: () => void
}

function allIdeas(user: IdeaRecord[]): IdeaRecord[] {
  const overridden = new Set(user.map((i) => i.id))
  return [...SEED_IDEAS.filter((i) => !overridden.has(i.id)), ...user]
}

function upsert(list: IdeaRecord[], idea: IdeaRecord): IdeaRecord[] {
  return list.some((i) => i.id === idea.id) ? list.map((i) => (i.id === idea.id ? idea : i)) : [...list, idea]
}

function findIdea(user: IdeaRecord[], id: string): IdeaRecord | undefined {
  return user.find((i) => i.id === id) ?? SEED_IDEAS.find((i) => i.id === id)
}

let seq = 0
export function uid(prefix: string): string {
  seq += 1
  return `${prefix}-${Date.now().toString(36)}-${seq}`
}

function log(i: IdeaRecord, actor: string, kind: ActivityEntry['kind'], text: string): IdeaRecord {
  return { ...i, activity: [...(i.activity ?? []), { id: uid('a'), at: APP_TODAY, actor, kind, text }] }
}

/** Appends a version when the content differs from the latest version. */
function versioned(prev: IdeaRecord | undefined, next: IdeaRecord, actor: string, summary?: string, aiAssisted = false): IdeaRecord {
  const history = prev ? versionsOf(prev) : (next.versions ?? [])
  const last = history.at(-1)
  const changed = last ? changedFields(last.snapshot, next) : (['title'] as const)
  if (last && changed.length === 0) return { ...next, versions: history }
  const text = summary ?? (last ? `Changed ${changed.map((f) => CONTENT_LABEL[f].toLowerCase()).join(', ')}` : 'First draft')
  return { ...next, versions: [...history, { no: (last?.no ?? 0) + 1, at: APP_TODAY, author: actor, summary: text, aiAssisted, snapshot: contentOf(next) }] }
}

export const useIdeaStore = create<IdeaState>()(
  persist(
    (set, get) => ({
      ideas: [],
      saveDraft: (idea, actor = idea.author) => {
        const user = get().ideas
        const prev = idea.id ? findIdea(user, idea.id) : undefined
        const aiAssisted = Object.values(idea.origin).some(Boolean)
        let stored: IdeaRecord = { ...idea, id: idea.id || nextIdeaId(allIdeas(user)), updatedAt: APP_TODAY, version: idea.version + 1 }
        stored = versioned(prev, stored, actor, prev ? undefined : aiAssisted ? 'First draft, created with the AI Idea Builder' : 'First draft', aiAssisted)
        stored = log(stored, actor, prev ? 'saved' : 'created', prev ? 'saved the draft' : 'created the idea')
        set({ ideas: upsert(user, stored) })
        return stored
      },
      submit: (idea, actor = idea.author) => {
        const user = get().ideas
        const all = allIdeas(user)
        const hub = useCampaigns.getState().hubs.find((h) => h.id === idea.hubId)
        const checks = ideaChecks(idea, { hubOpen: Boolean(hub && hubStatus(hub) === 'Live'), topSimilarity: topSimilarity(idea, all) })
        const missing = checks.find((c) => c.required && !c.ok)
        if (missing) return { ok: false, reason: `${missing.label}${missing.detail ? `: ${missing.detail}` : ''}` }
        const prev = idea.id ? findIdea(user, idea.id) : undefined
        const resubmit = idea.status === 'MoreInfoRequested'
        let stored: IdeaRecord = {
          ...idea,
          id: idea.id || nextIdeaId(all),
          status: resubmit ? 'ForDecision' : 'Submitted',
          submittedAt: idea.submittedAt ?? APP_TODAY,
          statusSince: APP_TODAY,
          updatedAt: APP_TODAY,
          version: idea.version + 1,
        }
        stored = versioned(prev, stored, actor, resubmit ? 'Updated in response to the Decision Maker' : `Submitted to ${hub?.title ?? stored.hubId}`, Object.values(idea.origin).some(Boolean))
        stored = log(stored, actor, 'submitted', resubmit ? 'sent the requested information' : `submitted the idea to ${hub?.title ?? stored.hubId}`)
        set({ ideas: upsert(user, stored) })
        if (idea.status === 'Draft') useCampaigns.getState().addIdea(idea.hubId)
        return { ok: true, idea: stored }
      },
      withdraw: (id, actor) => {
        const idea = findIdea(get().ideas, id)
        if (!idea || !['Draft', 'Submitted'].includes(idea.status)) return
        set({ ideas: upsert(get().ideas, log({ ...idea, status: 'Withdrawn', statusSince: APP_TODAY, updatedAt: APP_TODAY }, actor ?? idea.author, 'status', 'withdrew the idea')) })
      },
      setStatus: (id, status, actor = 'Moderator') => {
        const idea = findIdea(get().ideas, id)
        if (!idea) return
        set({ ideas: upsert(get().ideas, log({ ...idea, status, statusSince: APP_TODAY, updatedAt: APP_TODAY }, actor, 'status', `moved the idea to ${IDEA_STATUS_LABEL[status].toLowerCase()}`)) })
      },
      mutate: (id, change, opts) => {
        const user = get().ideas
        const prev = findIdea(user, id)
        if (!prev) return undefined
        let next = change({ ...prev, versions: versionsOf(prev) })
        next = versioned(prev, { ...next, updatedAt: APP_TODAY }, opts.actor, opts.versionSummary, opts.aiAssisted)
        if (opts.activity) next = log(next, opts.actor, opts.activity.kind, opts.activity.text)
        set({ ideas: upsert(user, next) })
        return next
      },
      resetDemo: () => set({ ideas: [] }),
    }),
    { name: 'innovation-hub-ideas', version: 2, migrate: () => ({ ideas: [] }) },
  ),
)

/** Seed ideas merged with this browser's ideas. */
export function useAllIdeas(): IdeaRecord[] {
  const user = useIdeaStore((s) => s.ideas)
  return useMemo(() => allIdeas(user), [user])
}

export function getAllIdeas(): IdeaRecord[] {
  return allIdeas(useIdeaStore.getState().ideas)
}

export function useIdea(id: string | undefined): IdeaRecord | undefined {
  const user = useIdeaStore((s) => s.ideas)
  return useMemo(() => (id ? findIdea(user, id) : undefined), [user, id])
}
