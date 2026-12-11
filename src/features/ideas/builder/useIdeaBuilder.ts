import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { canSeeHub } from '../../../domain/access'
import { hubStatus } from '../../../domain/ideahub'
import {
  ideaChecks,
  readinessScore,
  type Alternative,
  type Assumption,
  type ChatMessage,
  type ImpactEstimate,
  type IdeaField,
  type IdeaRecord,
  type Improvement,
} from '../../../domain/idea'
import { ACTION_LABEL, msgId, respondTo, type ActionId } from '../../../services/ai/ideaAssistant'
import { runAction } from '../../../services/ai/ideaActions'
import { DOMAIN_BY_ID } from '../../../services/ai/ideaKnowledge'
import { topSimilarity } from '../../../services/ai/similarity'
import { useCampaigns } from '../../../store/campaignStore'
import { useAllIdeas } from '../../../store/ideaStore'
import { useSession } from '../../../store/sessionStore'

/** Simulated thinking time: longer replies take a little longer, like a real model. */
function latency(blocks: number) {
  return 650 + Math.min(900, blocks * 220)
}

const ARRAY_FIELDS: IdeaField[] = ['challenges', 'benefits', 'considerations']

/**
 * Idea Builder state: the idea, the conversation, AI actions and applying their results.
 * Every AI change goes through here, so field origins (AI-drafted or edited) stay correct.
 */
export function useIdeaBuilder(initial: IdeaRecord) {
  const [idea, setIdeaState] = useState<IdeaRecord>(initial)
  const ref = useRef(idea)
  const setIdea = useCallback((next: IdeaRecord | ((i: IdeaRecord) => IdeaRecord)) => {
    const value = typeof next === 'function' ? next(ref.current) : next
    ref.current = value
    setIdeaState(value)
  }, [])
  const [dirty, setDirty] = useState(false)
  const [thinking, setThinking] = useState<string | null>(null)
  /** Fields changed by the last AI turn (for the highlight in the live draft). */
  const [recent, setRecent] = useState<IdeaField[]>([])
  const [lastAction, setLastAction] = useState<Partial<Record<ActionId, string>>>({})
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const userName = useSession((s) => s.user.name)
  const all = useAllIdeas()

  const openHubs = useMemo(() => hubs.filter((h) => hubStatus(h) === 'Live' && canSeeHub(h, role, userName, joined)), [hubs, role, userName, joined])
  const ctx = useMemo(() => ({ hubs, ideas: all, openHubIds: openHubs.map((h) => h.id) }), [hubs, all, openHubs])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const pushMessage = useCallback((m: ChatMessage) => setIdea((i) => ({ ...i, conversation: [...i.conversation, m] })), [setIdea])

  /** Runs an AI action and posts the result in the conversation. */
  const runAiAction = useCallback(
    (action: ActionId, echo = true) => {
      if (echo) pushMessage({ id: msgId(), from: 'user', blocks: [{ kind: 'text', text: ACTION_LABEL[action] }] })
      setThinking(ACTION_LABEL[action])
      const result = runAction(action, ref.current, all)
      later(() => {
        pushMessage({ id: msgId(), from: 'ai', blocks: result.blocks, chips: result.chips })
        setThinking(null)
        setLastAction((l) => ({ ...l, [action]: new Date().toISOString() }))
        // A fresh similarity check counts as reviewing duplicates only once the user acts on it.
      }, latency(result.blocks.length) + 300)
    },
    [all, pushMessage],
  )

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim()
      if (!text || thinking) return
      pushMessage({ id: msgId(), from: 'user', blocks: [{ kind: 'text', text }] })
      setThinking('Thinking')
      const turn = respondTo(ref.current, text, ctx)
      if (turn.action) {
        later(() => {
          setThinking(null)
          runAiAction(turn.action as ActionId, false)
        }, 250)
        return
      }
      later(() => {
        const changed = (turn.message.blocks.flatMap((b) => (b.kind === 'updates' ? b.fields : [])) as IdeaField[]).filter(Boolean)
        setIdea((i) => ({ ...i, ...turn.patch, aiContentReviewed: changed.length ? false : i.aiContentReviewed, conversation: [...i.conversation, turn.message] }))
        setRecent(changed)
        setThinking(null)
        setDirty(true)
      }, latency(turn.message.blocks.length))
    },
    [ctx, thinking, pushMessage, runAiAction, setIdea],
  )

  /** Manual edit: marks AI-drafted fields as edited so the AI won't overwrite them. */
  const update = useCallback(
    (patch: Partial<IdeaRecord>) => {
      setIdea((i) => {
        const origin = { ...i.origin }
        for (const k of Object.keys(patch) as IdeaField[]) if (origin[k] === 'ai') origin[k] = 'edited'
        return { ...i, ...patch, origin }
      })
      setDirty(true)
    },
    [setIdea],
  )

  const markApplied = (messageId: string, itemId: string) =>
    setIdea((i) => ({ ...i, conversation: i.conversation.map((m) => (m.id === messageId ? { ...m, applied: [...(m.applied ?? []), itemId] } : m)) }))

  const aiSet = (patch: Partial<IdeaRecord>, fields: IdeaField[]) => {
    setIdea((i) => ({ ...i, ...patch, origin: { ...i.origin, ...Object.fromEntries(fields.map((f) => [f, 'ai'])) }, aiContentReviewed: false }))
    setRecent(fields)
    setDirty(true)
  }

  const applyImprovement = (messageId: string, item: Improvement) => {
    const f = item.field
    let value: unknown = item.after
    if (ARRAY_FIELDS.includes(f)) value = item.after.split('; ').filter(Boolean)
    if (f === 'metrics')
      value = item.after
        .split('; ')
        .filter(Boolean)
        .map((s, n) => {
          const at = s.indexOf(': ')
          return { id: `mi-${Date.now().toString(36)}-${n}`, name: at > 0 ? s.slice(0, at) : s, target: at > 0 ? s.slice(at + 2) : '' }
        })
    aiSet({ [f]: value } as Partial<IdeaRecord>, [f])
    markApplied(messageId, item.id)
  }

  const adoptAlternative = (messageId: string, alt: Alternative) => {
    const d = DOMAIN_BY_ID[ref.current.assistant.domainId]
    const known = d?.solutions.some((s) => s.id === alt.id)
    const solution = alt.summary.replace(/\s*Estimated saving:.*$/, '')
    setIdea((i) => ({ ...i, assistant: known ? { ...i.assistant, solutionId: alt.id } : i.assistant, impact: undefined }))
    aiSet({ solution }, ['solution'])
    markApplied(messageId, alt.id)
  }

  const addAssumption = (messageId: string, a: Assumption) => {
    aiSet({ considerations: [...ref.current.considerations, `Validate: ${a.assumption.charAt(0).toLowerCase()}${a.assumption.slice(1)} (${a.test.replace(/\.$/, '')})`] }, ['considerations'])
    markApplied(messageId, a.id)
  }

  const saveImpact = (messageId: string, e: ImpactEstimate) => {
    setIdea((i) => ({ ...i, impact: e, potentialCr: Math.round(((e.lowCr + e.highCr) / 2) * 100) / 100 }))
    markApplied(messageId, 'impact')
    setDirty(true)
  }

  const saveSummary = (messageId: string, text: string) => {
    setIdea((i) => ({ ...i, executiveSummary: text }))
    markApplied(messageId, 'summary')
    setDirty(true)
  }

  const linkSimilar = (messageId: string, id: string) => {
    setIdea((i) => ({ ...i, linkedIdeas: Array.from(new Set([...i.linkedIdeas, id])), duplicateReviewed: true }))
    markApplied(messageId, id)
    setDirty(true)
  }

  const markDifferent = (messageId?: string) => {
    setIdea((i) => ({ ...i, duplicateReviewed: true }))
    if (messageId) markApplied(messageId, 'different')
    setDirty(true)
  }

  const chooseHub = (messageId: string, hubId: string) => {
    setIdea((i) => ({ ...i, hubId }))
    markApplied(messageId, hubId)
    setDirty(true)
  }

  const hub = hubs.find((h) => h.id === idea.hubId)
  const similarityTop = useMemo(() => topSimilarity(idea, all), [idea, all])
  const checks = useMemo(() => ideaChecks(idea, { hubOpen: Boolean(hub && hubStatus(hub) === 'Live'), topSimilarity: similarityTop }), [idea, hub, similarityTop])
  const score = readinessScore(checks)
  const canSubmit = checks.every((c) => !c.required || c.ok)

  return {
    idea,
    setIdea,
    update,
    dirty,
    markSaved: () => setDirty(false),
    thinking,
    recent,
    lastAction,
    send,
    runAiAction,
    applyImprovement,
    adoptAlternative,
    addAssumption,
    saveImpact,
    saveSummary,
    linkSimilar,
    markDifferent,
    chooseHub,
    openHubs,
    hub,
    checks,
    score,
    canSubmit,
    similarityTop,
    all,
  }
}

export type IdeaBuilderState = ReturnType<typeof useIdeaBuilder>
