import { tokens } from '../similarity'

/**
 * SIMULATED semantic search. A real deployment replaces this with embeddings from the enterprise
 * RAG service (see gateway.ts); this engine imitates the behaviour well enough to demo it:
 *   - TF-IDF over stemmed tokens, with title words weighted double
 *   - a business concept lexicon, so "procurement cost reduction" also matches "sourcing savings",
 *     "supplier spend" and "tender" even when the exact words differ
 *   - cosine similarity, so scores are comparable across queries (0–1)
 */

export const CONCEPTS: Record<string, { label: string; terms: string[] }> = {
  cost: { label: 'cost & savings', terms: ['cost', 'saving', 'save', 'spend', 'expense', 'cheaper', 'reduc', 'lower', 'budget', 'price', 'rate', 'roi', 'value'] },
  procurement: { label: 'procurement', terms: ['procurement', 'sourcing', 'source', 'supplier', 'purchas', 'buying', 'buyer', 'tender', 'rfq', 'vendor', 'contract', 'negotiat', 'categor'] },
  logistics: { label: 'logistics', terms: ['logistic', 'freight', 'transport', 'truck', 'shipment', 'delivery', 'deliveri', 'route', 'carrier', 'fleet', 'dispatch', 'outbound', 'inbound', 'lane'] },
  warehouse: { label: 'warehousing & inventory', terms: ['warehouse', 'dock', 'inventor', 'stock', 'spare', 'pallet', 'storage'] },
  energy: { label: 'energy & emissions', terms: ['energy', 'power', 'electricit', 'gas', 'fuel', 'emission', 'carbon', 'co2', 'solar', 'renewable', 'heat', 'furnace', 'oven'] },
  sustainability: { label: 'sustainability', terms: ['sustainab', 'green', 'circular', 'recycl', 'waste', 'water', 'packaging', 'esg', 'returnable'] },
  quality: { label: 'quality', terms: ['quality', 'defect', 'scrap', 'inspect', 'rework', 'yield', 'escape'] },
  maintenance: { label: 'maintenance & uptime', terms: ['maintenance', 'downtime', 'breakdown', 'failure', 'reliabilit', 'oee', 'uptime', 'changeover', 'smed'] },
  customer: { label: 'customer & service', terms: ['customer', 'dealer', 'service', 'support', 'call', 'complaint', 'nps', 'satisfaction', 'warranty', 'contact'] },
  people: { label: 'people & HR', terms: ['employee', 'staff', 'onboard', 'training', 'skill', 'wellbeing', 'engagement', 'hiring', 'talent', 'hr', 'recognition', 'hybrid'] },
  ai: { label: 'AI & analytics', terms: ['ai', 'genai', 'llm', 'machine', 'model', 'predict', 'forecast', 'chatbot', 'assistant', 'agent', 'copilot', 'intelligen', 'vision', 'rag'] },
  automation: { label: 'automation', terms: ['automat', 'rpa', 'bot', 'workflow', 'touchless', 'self-service', 'robot', 'agv'] },
  data: { label: 'data & visibility', terms: ['data', 'analytic', 'dashboard', 'report', 'visibilit', 'insight', 'track', 'monitor', 'telemetr', 'sensor', 'meter'] },
  finance: { label: 'finance', terms: ['finance', 'invoice', 'payable', 'payment', 'receivable', 'credit', 'ledger', 'cash'] },
  risk: { label: 'risk & lessons', terms: ['risk', 'complian', 'safety', 'fail', 'reject', 'lesson', 'pitfall', 'mistake', 'wrong', 'stall'] },
  speed: { label: 'speed & cycle time', terms: ['cycle', 'faster', 'delay', 'lead', 'wait', 'slow', 'quick', 'speed'] },
  scale: { label: 'scale & roll-out', terms: ['scale', 'roll', 'rollout', 'replicat', 'expand', 'plant', 'site'] },
}

const termConcepts = new Map<string, string[]>()
export function conceptsOf(token: string): string[] {
  const hit = termConcepts.get(token)
  if (hit) return hit
  const out: string[] = []
  for (const [id, c] of Object.entries(CONCEPTS)) if (c.terms.some((t) => (t.length <= 3 ? token === t : token.startsWith(t) || (token.length >= 5 && t.startsWith(token))))) out.push(id)
  termConcepts.set(token, out)
  return out
}

type Vec = Map<string, number>

function features(title: string, text: string, conceptWeight: number): Vec {
  const v: Vec = new Map()
  const add = (k: string, w: number) => v.set(k, (v.get(k) ?? 0) + w)
  const t = tokens(title)
  const b = tokens(text)
  for (const tok of t) add(tok, 2)
  for (const tok of b) add(tok, 1)
  for (const tok of new Set([...t, ...b])) for (const c of conceptsOf(tok)) add(`#${c}`, conceptWeight)
  // Two-letter words the tokenizer drops but people search for.
  const all = `${title} ${text}`
  if (/\b(ai|ml)\b/i.test(all)) add('#ai', conceptWeight)
  if (/\bhr\b/i.test(all)) add('#people', conceptWeight)
  if (/\bev\b/i.test(all)) add('#energy', conceptWeight)
  return v
}

export interface SemanticDoc {
  title: string
  text: string
}

export interface SemanticHit<T> {
  item: T
  /** Cosine similarity, 0–1. */
  score: number
  /** Business concepts shared by the query and the item (for "why it matched"). */
  concepts: string[]
  /** Query words found in the item. */
  terms: string[]
}

export interface SemanticIndex<T> {
  size: number
  search(query: string, opts?: { limit?: number; minScore?: number; filter?: (item: T) => boolean; boost?: (item: T) => number }): SemanticHit<T>[]
  /** Items most like the given one. */
  related(item: T, opts?: { limit?: number; minScore?: number; filter?: (item: T) => boolean }): SemanticHit<T>[]
}

export function buildIndex<T>(items: T[], toDoc: (item: T) => SemanticDoc): SemanticIndex<T> {
  const raw = items.map((item) => {
    const d = toDoc(item)
    return { item, v: features(d.title, d.text, 1.5) }
  })
  const df = new Map<string, number>()
  for (const r of raw) for (const k of r.v.keys()) df.set(k, (df.get(k) ?? 0) + 1)
  const n = Math.max(1, raw.length)
  const idf = (k: string) => Math.log(1 + n / (1 + (df.get(k) ?? 0)))
  const weigh = (v: Vec) => {
    const out: Vec = new Map()
    let norm = 0
    for (const [k, w] of v) {
      const x = w * idf(k)
      out.set(k, x)
      norm += x * x
    }
    return { v: out, norm: Math.sqrt(norm) || 1 }
  }
  const docs = raw.map((r) => ({ item: r.item, ...weigh(r.v) }))
  const byItem = new Map(docs.map((d) => [d.item, d]))

  const score = (q: { v: Vec; norm: number }, d: { v: Vec; norm: number }) => {
    let dot = 0
    for (const [k, w] of q.v) {
      const x = d.v.get(k)
      if (x) dot += w * x
    }
    return dot / (q.norm * d.norm)
  }
  const explain = (q: Vec, d: Vec) => ({
    concepts: [...q.keys()].filter((k) => k.startsWith('#') && d.has(k)).map((k) => CONCEPTS[k.slice(1)].label),
    terms: [...q.keys()].filter((k) => !k.startsWith('#') && d.has(k)),
  })

  return {
    size: docs.length,
    search(query, opts = {}) {
      const qv = features('', query, 2.5)
      if (!qv.size) return []
      const q = weigh(qv)
      return docs
        .filter((d) => !opts.filter || opts.filter(d.item))
        .map((d) => ({ d, s: Math.min(1, score(q, d) + (opts.boost?.(d.item) ?? 0)) }))
        .filter((x) => x.s >= (opts.minScore ?? 0.08))
        .sort((a, b) => b.s - a.s)
        .slice(0, opts.limit ?? 10)
        .map(({ d, s }) => ({ item: d.item, score: Math.round(s * 100) / 100, ...explain(q.v, d.v) }))
    },
    related(item, opts = {}) {
      const me = byItem.get(item)
      if (!me) return []
      return docs
        .filter((d) => d.item !== item && (!opts.filter || opts.filter(d.item)))
        .map((d) => ({ d, s: score(me, d) }))
        .filter((x) => x.s >= (opts.minScore ?? 0.12))
        .sort((a, b) => b.s - a.s)
        .slice(0, opts.limit ?? 5)
        .map(({ d, s }) => ({ item: d.item, score: Math.round(s * 100) / 100, ...explain(me.v, d.v) }))
    },
  }
}
