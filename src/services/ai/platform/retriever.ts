import { IDEA_STATUS_LABEL } from '../../../domain/idea'
import { takeSnapshot } from './snapshot'
import type { RetrievedChunk, Retriever } from './types'

/**
 * SIMULATED retriever: semantic search over ideas, Knowledge Hub items and IdeaHubs the user may
 * see. Same contract as the enterprise RAG retriever in gateway.ts.
 */
export const simulatedRetriever: Retriever = {
  id: 'simulated-semantic',
  simulated: true,
  async search({ query, kinds = ['idea', 'knowledge'], limit = 10 }) {
    const s = takeSnapshot()
    const out: RetrievedChunk[] = []
    if (kinds.includes('idea'))
      for (const h of s.ideaIndex.search(query, { limit }))
        out.push({ kind: 'idea', id: h.item.id, title: h.item.title, to: s.ideaRoute(h.item.id), text: `${IDEA_STATUS_LABEL[h.item.status]}. ${h.item.problem} ${h.item.solution}`, score: h.score, matched: h.concepts.length ? h.concepts : h.terms })
    if (kinds.includes('knowledge'))
      for (const h of s.knowledgeIndex.search(query, { limit }))
        out.push({ kind: 'knowledge', id: h.item.id, title: h.item.title, to: `/knowledge/${h.item.id}`, text: `${h.item.kind}. ${h.item.summary}`, score: h.score, matched: h.concepts.length ? h.concepts : h.terms })
    return out.sort((a, b) => b.score - a.score).slice(0, limit)
  },
}
