import type { IdeaContent, IdeaRecord } from '../../domain/idea'

/**
 * Lightweight text similarity for the duplicate check and "Research Similar Ideas" (spec AI-04).
 * Weighted token overlap with light stemming; good enough to find genuinely similar ideas in the
 * seed data. A production system would use embeddings.
 */

const STOP = new Set(
  'a an the and or of for to in on at by with from our we us is are be this that it its as into using use more less can will would should about across all each per their them they which who what how when where why not no yes i my me you your than then also very just'.split(
    ' ',
  ),
)

function stem(w: string): string {
  return w.replace(/(ations?|ings?|ies|ed|es|s)$/, '')
}

export function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map(stem),
  )
}

function ideaText(i: Pick<IdeaContent, 'title' | 'problem' | 'solution'>): { title: Set<string>; body: Set<string> } {
  return { title: tokens(i.title), body: tokens(`${i.problem} ${i.solution}`) }
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let n = 0
  for (const t of a) if (b.has(t)) n++
  return n / Math.min(a.size, b.size)
}

/** 0–1 similarity between two ideas; titles weigh more than body text. */
export function similarity(a: Pick<IdeaContent, 'title' | 'problem' | 'solution' | 'theme'>, b: Pick<IdeaContent, 'title' | 'problem' | 'solution' | 'theme'>): number {
  const ta = ideaText(a)
  const tb = ideaText(b)
  const s = 0.55 * overlap(ta.title, tb.title) + 0.35 * overlap(ta.body, tb.body) + (a.theme && a.theme === b.theme ? 0.1 : 0)
  return Math.min(1, Math.round(s * 100) / 100)
}

/** Most similar other ideas (excluding drafts and the idea itself). */
export function mostSimilar(idea: IdeaRecord, all: IdeaRecord[], limit = 3): { idea: IdeaRecord; score: number }[] {
  if (!idea.title.trim() && !idea.problem.trim()) return []
  return all
    .filter((o) => o.id !== idea.id && o.status !== 'Draft' && o.status !== 'Withdrawn')
    .map((o) => ({ idea: o, score: similarity(idea, o) }))
    .filter((x) => x.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

export function topSimilarity(idea: IdeaRecord, all: IdeaRecord[]): number {
  const linked = new Set(idea.linkedIdeas)
  return mostSimilar(idea, all, 5).filter((x) => !linked.has(x.idea.id))[0]?.score ?? 0
}
