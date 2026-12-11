import { useMemo, useState } from 'react'
import { toast } from '../../../components/ui/toastStore'
import { canSeeHub } from '../../../domain/access'
import { APP_TODAY } from '../../../domain/dates'
import { hubStatus } from '../../../domain/ideahub'
import {
  canDiscuss,
  canEditIdea,
  CONTENT_LABEL,
  contentOf,
  FIELD_LABEL,
  type ActionItem,
  type ActivityEntry,
  type Alternative,
  type Assumption,
  type Attachment,
  type ChatMessage,
  type Contributor,
  type IdeaContent,
  type IdeaField,
  type IdeaRecord,
  type IdeaVersion,
  type ImpactEstimate,
  type Improvement,
} from '../../../domain/idea'
import { ACTION_LABEL, msgId, type ActionId } from '../../../services/ai/ideaAssistant'
import { runAction } from '../../../services/ai/ideaActions'
import { DOMAIN_BY_ID } from '../../../services/ai/ideaKnowledge'
import { useCampaigns } from '../../../store/campaignStore'
import { uid, useAllIdeas, useIdea, useIdeaStore } from '../../../store/ideaStore'
import { useSession } from '../../../store/sessionStore'
import type { BlockHandlers } from '../builder/ChatBlocks'

const ARRAY_FIELDS: IdeaField[] = ['challenges', 'benefits', 'considerations']

/** Turns an improvement's "after" text back into the field's value. */
function improvementValue(item: Improvement): unknown {
  if (item.field === 'metrics')
    return item.after
      .split('; ')
      .filter(Boolean)
      .map((s, n) => {
        const at = s.indexOf(': ')
        return { id: uid(`m${n}`), name: at > 0 ? s.slice(0, at) : s, target: at > 0 ? s.slice(at + 2) : '' }
      })
  if (ARRAY_FIELDS.includes(item.field)) return item.after.split('; ').filter(Boolean)
  return item.after
}

/**
 * Everything the Idea Workspace tabs need, bound to one idea record. All writes go through
 * the store's `mutate`, which versions content changes and logs activity.
 */
export function useIdeaWorkspace(id: string | undefined) {
  const idea = useIdea(id)
  const all = useAllIdeas()
  const mutate = useIdeaStore((s) => s.mutate)
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  /** AI results from this session, newest last (they are suggestions, so they aren't stored). */
  const [results, setResults] = useState<(ChatMessage & { action: string })[]>([])
  const [running, setRunning] = useState<string | null>(null)

  const hub = hubs.find((h) => h.id === idea?.hubId)
  const isAuthor = idea?.author === user.name
  const isContributor = Boolean(idea?.contributors.some((c) => c.name === user.name))
  const visible = Boolean(idea && (isAuthor || isContributor || (idea.status !== 'Draft' && (!hub || canSeeHub(hub, role, user.name, joined)))))
  const canEdit = Boolean(idea && canEditIdea(idea, user.name))
  const discuss = Boolean(idea && visible && canDiscuss(idea) && (idea.status !== 'Draft' || isAuthor || isContributor))
  const openHubs = useMemo(() => hubs.filter((h) => hubStatus(h) === 'Live'), [hubs])

  const change = (fn: (i: IdeaRecord) => IdeaRecord, activity?: { kind: ActivityEntry['kind']; text: string }, versionSummary?: string, aiAssisted = false) => {
    if (!idea) return undefined
    return mutate(idea.id, fn, { actor: user.name, activity, versionSummary, aiAssisted })
  }

  const markApplied = (messageId: string, itemId: string) => setResults((r) => r.map((m) => (m.id === messageId ? { ...m, applied: [...(m.applied ?? []), itemId] } : m)))

  /* ---------- AI enrichment (shared with the builder's result blocks) ---------- */
  const runAi = (action: ActionId) => {
    if (!idea) return
    setRunning(ACTION_LABEL[action])
    const result = runAction(action, idea, all)
    window.setTimeout(() => {
      setResults((r) => [...r, { id: msgId(), from: 'ai', blocks: result.blocks, chips: result.chips, action: ACTION_LABEL[action] }])
      setRunning(null)
    }, 900 + result.blocks.length * 200)
  }

  const handlers: BlockHandlers = {
    idea: idea ?? { linkedIdeas: [], duplicateReviewed: false, hubId: '' },
    openHubs,
    readOnly: !canEdit,
    chooseHub: () => undefined,
    applyImprovement: (mid, item) => {
      change((i) => ({ ...i, [item.field]: improvementValue(item), origin: { ...i.origin, [item.field]: 'ai' } }), { kind: 'ai', text: `applied an Improve My Idea suggestion to ${FIELD_LABEL[item.field].toLowerCase()}` }, `AI suggestion applied: ${FIELD_LABEL[item.field].toLowerCase()} (Improve My Idea)`, true)
      markApplied(mid, item.id)
      toast(`${FIELD_LABEL[item.field]} updated. A new version was saved.`, 'success')
    },
    adoptAlternative: (mid, alt: Alternative) => {
      const known = idea && DOMAIN_BY_ID[idea.assistant.domainId]?.solutions.some((s) => s.id === alt.id)
      change(
        (i) => ({ ...i, solution: alt.summary.replace(/\s*Estimated saving:.*$/, ''), origin: { ...i.origin, solution: 'ai' }, assistant: known ? { ...i.assistant, solutionId: alt.id } : i.assistant, impact: undefined }),
        { kind: 'ai', text: `switched the solution to “${alt.title}”` },
        `Solution changed to “${alt.title}” (Generate Alternatives)`,
        true,
      )
      markApplied(mid, alt.id)
      toast('Solution replaced. The previous one is in Version History.', 'success')
    },
    addAssumption: (mid, a: Assumption) => {
      change((i) => ({ ...i, considerations: [...i.considerations, `Validate: ${a.assumption.charAt(0).toLowerCase()}${a.assumption.slice(1)} (${a.test.replace(/\.$/, '')})`] }), { kind: 'ai', text: 'added an assumption to validate' }, 'Added an assumption to validate (Challenge Assumptions)', true)
      markApplied(mid, a.id)
    },
    saveImpact: (mid, e: ImpactEstimate) => {
      change((i) => ({ ...i, impact: e, potentialCr: Math.round(((e.lowCr + e.highCr) / 2) * 100) / 100 }), { kind: 'ai', text: `saved a business impact estimate of ₹${e.lowCr}–${e.highCr} Cr a year` })
      markApplied(mid, 'impact')
    },
    saveSummary: (mid, text: string) => {
      change((i) => ({ ...i, executiveSummary: text }), { kind: 'ai', text: 'saved an executive summary' })
      markApplied(mid, 'summary')
    },
    linkSimilar: (mid, otherId: string) => {
      change((i) => ({ ...i, linkedIdeas: Array.from(new Set([...i.linkedIdeas, otherId])), duplicateReviewed: true }), { kind: 'edited', text: `linked ${otherId} as a related idea` })
      markApplied(mid, otherId)
    },
    markDifferent: (mid?: string) => {
      change((i) => ({ ...i, duplicateReviewed: true }), { kind: 'edited', text: 'confirmed the idea is different from similar ideas' })
      if (mid) markApplied(mid, 'different')
    },
  }

  /** Applies a field change suggested by the Brainstorming Facilitator. */
  const applyFieldChange = (item: Improvement, source: string) => {
    change((i) => ({ ...i, [item.field]: improvementValue(item), origin: { ...i.origin, [item.field]: 'ai' } }), { kind: 'ai', text: `applied a ${source} suggestion to ${FIELD_LABEL[item.field].toLowerCase()}` }, `AI suggestion applied: ${FIELD_LABEL[item.field].toLowerCase()} (${source})`, true)
  }

  /* ---------- Collaboration ---------- */
  const addComment = (text: string, parentId?: string, ai?: 'facilitator' | 'devils-advocate', author = user.name) => {
    const body = text.trim()
    if (!body) return
    change((i) => ({ ...i, comments: [...(i.comments ?? []), { id: uid('c'), author, text: body, at: APP_TODAY, parentId, ai }] }), { kind: parentId ? 'reply' : 'comment', text: parentId ? 'replied in a discussion' : ai ? `posted an AI ${ai === 'facilitator' ? 'facilitator' : "devil's advocate"} point for discussion` : `started a discussion: “${body.slice(0, 60)}${body.length > 60 ? '…' : ''}”` })
  }
  const toggleResolved = (commentId: string) => {
    const c = idea?.comments?.find((x) => x.id === commentId)
    change((i) => ({ ...i, comments: (i.comments ?? []).map((x) => (x.id === commentId ? { ...x, resolved: !x.resolved } : x)) }), { kind: 'resolved', text: c?.resolved ? 'reopened a discussion' : 'resolved a discussion' })
  }
  const addAction = (a: Pick<ActionItem, 'title' | 'owner' | 'due'> & { source?: string }) =>
    change((i) => ({ ...i, actionItems: [...(i.actionItems ?? []), { id: uid('ai'), ...a, done: false, createdBy: user.name, at: APP_TODAY }] }), { kind: 'action', text: `created an action for ${a.owner}: “${a.title}”` })
  const toggleAction = (actionId: string) => {
    const a = idea?.actionItems?.find((x) => x.id === actionId)
    change((i) => ({ ...i, actionItems: (i.actionItems ?? []).map((x) => (x.id === actionId ? { ...x, done: !x.done } : x)) }), { kind: 'action-done', text: a?.done ? `reopened “${a?.title}”` : `completed “${a?.title}”` })
  }
  const addContributor = (c: Contributor) =>
    change((i) => ({ ...i, contributors: [...i.contributors.filter((x) => x.name !== c.name), c] }), { kind: 'contributor', text: `invited ${c.name} (can ${c.permission.toLowerCase()})` })
  const removeContributor = (name: string) => change((i) => ({ ...i, contributors: i.contributors.filter((x) => x.name !== name) }), { kind: 'contributor', text: `removed ${name} as a contributor` })
  const setPermission = (name: string, permission: Contributor['permission']) =>
    change((i) => ({ ...i, contributors: i.contributors.map((x) => (x.name === name ? { ...x, permission } : x)) }), { kind: 'contributor', text: `changed ${name} to can ${permission.toLowerCase()}` })

  /* ---------- Attachments ---------- */
  const addAttachment = (a: Attachment) => change((i) => ({ ...i, attachments: [...(i.attachments ?? []), a] }), { kind: 'attachment', text: `attached “${a.name}”` })
  const updateAttachment = (attId: string, patch: Partial<Attachment>) => change((i) => ({ ...i, attachments: (i.attachments ?? []).map((x) => (x.id === attId ? { ...x, ...patch } : x)) }))
  const removeAttachment = (attId: string) => {
    const a = idea?.attachments?.find((x) => x.id === attId)
    change((i) => ({ ...i, attachments: (i.attachments ?? []).filter((x) => x.id !== attId) }), { kind: 'attachment', text: `removed “${a?.name}”` })
  }

  /* ---------- Versions ---------- */
  const restore = (v: IdeaVersion) => {
    const snap: IdeaContent = contentOf(v.snapshot)
    change((i) => ({ ...i, ...snap, hubId: i.hubId }), { kind: 'restored', text: `restored version ${v.no}` }, `Restored version ${v.no}`)
    toast(`Version ${v.no} restored as a new version.`, 'success')
  }

  return {
    idea,
    all,
    hub,
    hubs,
    user,
    role,
    visible,
    isAuthor,
    isContributor,
    canEdit,
    discuss,
    results,
    running,
    runAi,
    handlers,
    applyFieldChange,
    addComment,
    toggleResolved,
    addAction,
    toggleAction,
    addContributor,
    removeContributor,
    setPermission,
    addAttachment,
    updateAttachment,
    removeAttachment,
    restore,
    contentLabel: CONTENT_LABEL,
  }
}

export type IdeaWorkspaceState = ReturnType<typeof useIdeaWorkspace>
