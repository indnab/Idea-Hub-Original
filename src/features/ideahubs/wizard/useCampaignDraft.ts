import { useCallback, useMemo, useRef, useState } from 'react'
import { assessReadiness } from '../../../domain/readiness'
import type { AiSection, IdeaHub } from '../../../domain/types'
import { generateCampaign, generateSection, type SectionResult } from '../../../services/ai/campaignDesigner'
import { useCampaigns } from '../../../store/campaignStore'

/** IdeaHub fields owned by each AI section (used for edit tracking and discard). */
export const SECTION_FIELDS: Record<AiSection, (keyof IdeaHub)[]> = {
  objective: ['title', 'objective'],
  description: ['description'],
  themes: ['theme', 'fn', 'focusAreas'],
  goals: ['goals'],
  metrics: ['metrics'],
  schedule: ['schedule'],
  participants: ['groups'],
  evaluators: ['evaluators'],
  criteria: ['criteria'],
}

const FIELD_SECTION = Object.fromEntries(
  (Object.entries(SECTION_FIELDS) as [AiSection, (keyof IdeaHub)[]][]).flatMap(([s, fields]) => fields.map((f) => [f, s])),
) as Partial<Record<keyof IdeaHub, AiSection>>

function pickFields(hub: IdeaHub, section: AiSection): Partial<IdeaHub> {
  const out: Partial<IdeaHub> = {}
  for (const f of SECTION_FIELDS[section]) (out as Record<string, unknown>)[f] = hub[f]
  return out
}

/**
 * Wizard state: the IdeaHub being edited, AI generation, and moderator review of AI content.
 *
 * Review rules (spec BR-AI-01): AI output lands as "pending". Editing a pending section keeps it
 * pending (marked "edited"). Only an explicit Approve clears it, and launch is blocked until every
 * section is approved or discarded.
 */
export function useCampaignDraft(initial: IdeaHub) {
  const hubs = useCampaigns((s) => s.hubs)
  const [hub, setHubState] = useState<IdeaHub>(initial)
  // Mirror of the latest hub, so async AI results (which land after re-renders) apply to current data.
  const hubRef = useRef(hub)
  const setHub = useCallback((next: IdeaHub | ((h: IdeaHub) => IdeaHub)) => {
    const value = typeof next === 'function' ? next(hubRef.current) : next
    hubRef.current = value
    setHubState(value)
  }, [])
  const [dirty, setDirty] = useState(false)
  const [edited, setEdited] = useState<AiSection[]>([])
  const [notes, setNotes] = useState<Partial<Record<AiSection, string>>>({})
  /** Values before the AI replaced them, so Discard can restore them. */
  const [backup, setBackup] = useState<Partial<Record<AiSection, Partial<IdeaHub>>>>({})
  const [busy, setBusy] = useState<AiSection[]>([])
  const [variant, setVariant] = useState(0)
  const [generating, setGenerating] = useState<{ done: AiSection[] } | null>(null)

  const update = useCallback(
    (patch: Partial<IdeaHub>) => {
      const h = hubRef.current
      const touched = (Object.keys(patch) as (keyof IdeaHub)[]).map((k) => FIELD_SECTION[k]).filter((x): x is AiSection => Boolean(x) && h.ai[x as AiSection] === 'pending')
      if (touched.length) setEdited((e) => Array.from(new Set([...e, ...touched])))
      setHub({ ...h, ...patch })
      setDirty(true)
    },
    [setHub],
  )

  const applyResult = useCallback(
    (section: AiSection, result: SectionResult) => {
      const h = hubRef.current
      setBackup((b) => (b[section] ? b : { ...b, [section]: pickFields(h, section) }))
      setHub({
        ...h,
        ...result.patch,
        ai: { ...h.ai, [section]: 'pending' },
        aiReasons: result.reasons ? { ...h.aiReasons, ...result.reasons } : h.aiReasons,
      })
      setEdited((e) => e.filter((s) => s !== section))
      setNotes((n) => ({ ...n, [section]: result.note }))
      setDirty(true)
    },
    [setHub],
  )

  const generateAll = useCallback(
    async (prompt: string) => {
      setGenerating({ done: [] })
      const v = variant
      setVariant((x) => x + 1)
      await generateCampaign({ prompt, hub: hubRef.current, hubs, variant: v }, (section, result) => {
        applyResult(section, result)
        setGenerating((g) => ({ done: [...(g?.done ?? []), section] }))
      })
      setGenerating(null)
    },
    [hubs, variant, applyResult],
  )

  const regenerate = useCallback(
    async (section: AiSection, prompt: string) => {
      setBusy((b) => [...b, section])
      const v = variant + 1
      setVariant(v)
      const result = await generateSection(section, { prompt, hub: hubRef.current, hubs, variant: v })
      applyResult(section, result)
      setBusy((b) => b.filter((s) => s !== section))
    },
    [hubs, variant, applyResult],
  )

  const approve = useCallback(
    (section: AiSection) => {
      setHub((h) => ({ ...h, ai: { ...h.ai, [section]: 'approved' } }))
      setEdited((e) => e.filter((s) => s !== section))
      setDirty(true)
    },
    [setHub],
  )

  /** Removes the AI content: restores what was there before, or clears the section. */
  const discard = useCallback(
    (section: AiSection) => {
      setHub((h) => {
        const ai = { ...h.ai }
        delete ai[section]
        const restore = backup[section] ?? {}
        return { ...h, ...restore, ai }
      })
      setBackup((b) => {
        const next = { ...b }
        delete next[section]
        return next
      })
      setEdited((e) => e.filter((s) => s !== section))
      setDirty(true)
    },
    [backup, setHub],
  )

  const readiness = useMemo(() => assessReadiness(hub, hubs), [hub, hubs])

  return {
    hub,
    setHub,
    update,
    dirty,
    markSaved: () => setDirty(false),
    readiness,
    ai: { notes, edited, busy, generating, backup, generateAll, regenerate, approve, discard },
  }
}

export type CampaignDraft = ReturnType<typeof useCampaignDraft>
