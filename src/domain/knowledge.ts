import { AUTHORED_KNOWLEDGE, TECHNOLOGIES, type KnowledgeKind } from '../mock/knowledge'
import { FUNCTION_NAME, THEME_NAME } from '../mock/catalog'
import { benefitRow, formatKpi } from './benefits'
import { formatCr } from './format'
import type { Decision, Demand } from './decision'
import { IDEA_STATUS_LABEL, type IdeaRecord } from './idea'
import { hubStatus } from './ideahub'
import type { FunctionId, IdeaHub, ThemeId } from './types'

/**
 * Knowledge Hub repository. Authored items (lessons, business cases, best practices, trends) are
 * combined with items derived from the idea records, so completed initiatives, rejected ideas and
 * historical ideas always show the same figures as Ideas for Demand and the Innovation Portfolio.
 */

export interface KnowledgeItem {
  id: string
  kind: KnowledgeKind
  title: string
  summary: string
  body: string[]
  keyPoints: string[]
  author: string
  date: string
  functions: FunctionId[]
  themes: ThemeId[]
  technologies: string[]
  tags: string[]
  metric?: string
  /** Ideas this item is about or applies to. */
  ideaIds: string[]
  /** Demand records (initiatives) linked through those ideas. */
  demandIds: string[]
  source: 'authored' | 'idea'
  /** For idea-derived items: the idea itself. */
  ideaId?: string
}

/** Technologies mentioned in free text. */
const esc = (s: string) => s.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Cues match at a word start; short cues ("app", "ev") must be whole words. */
const TECH_RE = TECHNOLOGIES.map((x) => ({ id: x.id, re: new RegExp(x.cues.map((c) => `\\b${esc(c)}${c.trim().length <= 4 ? 's?\\b' : ''}`).join('|'), 'i') }))
export function technologiesIn(text: string): string[] {
  return TECH_RE.filter((x) => x.re.test(text)).map((x) => x.id)
}

const ideaText = (i: IdeaRecord) => `${i.title} ${i.problem} ${i.solution} ${i.considerations.join(' ')}`
const first = (s: string) => (s.split(/(?<=\.)\s/)[0] ?? s).trim()
const cr = formatCr

export interface KnowledgeSources {
  /** Ideas the viewer may see. */
  ideas: IdeaRecord[]
  hubs: IdeaHub[]
  demands: Demand[]
  decisions: Decision[]
}

export function buildKnowledge({ ideas, hubs, demands, decisions }: KnowledgeSources): KnowledgeItem[] {
  const hubOf = (id: string) => hubs.find((h) => h.id === id)
  const demandOf = new Map(demands.map((d) => [d.ideaId, d]))
  const lastDecision = (id: string) => decisions.filter((d) => d.ideaId === id).sort((a, b) => a.at.localeCompare(b.at)).at(-1)
  const evaluated = (i: IdeaRecord) => ['ForDecision', 'Accepted', 'InImplementation', 'Implemented', 'Rejected', 'Parked'].includes(i.status)

  const authored: KnowledgeItem[] = AUTHORED_KNOWLEDGE.map((k) => {
    const linked = ideas
      .filter((i) => k.concepts?.includes(i.concept ?? '') || (k.concepts?.some((c) => i.title.toLowerCase().startsWith(c.toLowerCase())) ?? false))
      .sort((a, b) => Number(evaluated(b)) - Number(evaluated(a)) || (b.potentialCr ?? 0) - (a.potentialCr ?? 0))
      .slice(0, 12)
    return {
      ...k,
      ideaIds: linked.map((i) => i.id),
      demandIds: linked.flatMap((i) => demandOf.get(i.id)?.id ?? []),
      source: 'authored' as const,
    }
  })

  const fromIdea = (i: IdeaRecord, kind: KnowledgeKind, prefix: string, summary: string, body: string[], keyPoints: string[], metric?: string): KnowledgeItem => ({
    id: `${prefix}-${i.id.slice(5)}`,
    kind,
    title: i.title,
    summary,
    body,
    keyPoints,
    author: i.author,
    date: i.statusSince ?? i.submittedAt ?? i.createdAt,
    functions: i.fn ? [i.fn] : [],
    themes: i.theme ? [i.theme] : [],
    technologies: technologiesIn(ideaText(i)),
    tags: [i.category, i.concept ?? ''].filter(Boolean).map((x) => x.toLowerCase()),
    metric,
    ideaIds: [i.id, ...(i.mergedFrom ?? []), ...(i.mergedInto ? [i.mergedInto] : [])],
    demandIds: demandOf.get(i.id) ? [demandOf.get(i.id)!.id] : [],
    source: 'idea',
    ideaId: i.id,
  })

  const derived: KnowledgeItem[] = []
  for (const i of ideas) {
    const hub = hubOf(i.hubId)
    const where = hub ? ` in ${hub.title}` : ''
    if (i.status === 'Implemented') {
      const d = demandOf.get(i.id)
      const b = benefitRow(i, d, [])
      derived.push(
        fromIdea(
          i,
          'Completed initiative',
          'CI',
          `Delivered${d ? ` as ${d.id}` : ''}: ${cr(b.actualCr)} a year realised against ${cr(b.expectedCr)} planned (${Math.round(b.realization * 100)}%). ${b.kpi.name} moved from ${formatKpi(b.kpi.baseline, b.kpi.unit)} to ${formatKpi(b.actualKpi, b.kpi.unit)}.`,
          [first(i.problem), first(i.solution), d ? `Sponsor ${d.sponsor}; ${d.phases.length} phases from ${d.phases[0].start} to ${d.phases.at(-1)!.end}.` : ''].filter(Boolean),
          [`${Math.round(b.realization * 100)}% of the business case realised`, `${b.kpi.name}: ${formatKpi(b.kpi.baseline, b.kpi.unit)} → ${formatKpi(b.actualKpi, b.kpi.unit)}`, `Net evaluation score ${i.netScore?.toFixed(1) ?? '—'}`],
          `${cr(b.actualCr)} a year realised`,
        ),
      )
    } else if (i.status === 'Rejected' || i.status === 'NotShortlisted') {
      const dec = lastDecision(i.id)
      const reason = dec?.rationale ?? (i.status === 'NotShortlisted' ? 'Other ideas had stronger votes and expected value.' : 'Rejected at decision.')
      derived.push(
        fromIdea(
          i,
          'Rejected idea',
          'RI',
          `${IDEA_STATUS_LABEL[i.status]}${where}. ${reason}`,
          [first(i.problem), first(i.solution), `Reason: ${reason}`],
          [`${IDEA_STATUS_LABEL[i.status]}${i.netScore !== undefined ? ` with net score ${i.netScore.toFixed(1)}` : ''}`, `${i.votes} votes`, 'Check before resubmitting a similar idea'],
        ),
      )
    } else if (hub && hubStatus(hub) === 'Closed' && ['Parked', 'Merged', 'Accepted', 'InImplementation', 'Shortlisted'].includes(i.status)) {
      derived.push(
        fromIdea(
          i,
          'Historical idea',
          'HI',
          `From ${hub.title} (closed). ${IDEA_STATUS_LABEL[i.status]}${i.netScore !== undefined ? `, net score ${i.netScore.toFixed(1)}` : ''}. ${first(i.solution)}`,
          [first(i.problem), first(i.solution)],
          [`Status: ${IDEA_STATUS_LABEL[i.status]}`, `${i.votes} votes`, i.potentialCr ? `Potential ${cr(i.potentialCr)} a year` : 'No value estimate'],
          i.potentialCr ? `${cr(i.potentialCr)} potential` : undefined,
        ),
      )
    }
  }
  return [...authored, ...derived]
}

/** Text the semantic index reads for an item. */
export function knowledgeDoc(k: KnowledgeItem) {
  return {
    title: k.title,
    text: `${k.kind} ${k.summary} ${k.body.join(' ')} ${k.keyPoints.join(' ')} ${k.tags.join(' ')} ${k.functions.map((f) => FUNCTION_NAME[f]).join(' ')} ${k.themes.map((t) => THEME_NAME[t]).join(' ')} ${k.technologies.map((t) => TECHNOLOGIES.find((x) => x.id === t)?.name ?? t).join(' ')}`,
  }
}

/** Text the semantic index reads for an idea. */
export function ideaDoc(i: IdeaRecord) {
  return { title: i.title, text: `${i.problem} ${i.solution} ${i.benefits.join(' ')} ${i.category} ${i.fn ? FUNCTION_NAME[i.fn] : ''} ${i.theme ? THEME_NAME[i.theme] : ''}` }
}
