import type { RoleId } from '../../../app/roles'

/**
 * Shared AI service layer contracts (spec §6). The Copilot, the Knowledge Hub search and future
 * AI features talk only to these interfaces. The prototype binds them to simulated, in-browser
 * implementations; gateway.ts binds them to an enterprise RAG and LLM gateway instead.
 */

export type SourceKind = 'idea' | 'knowledge' | 'ideahub' | 'demand'

/** A record an answer is grounded on. Shown to the user so every claim can be checked. */
export interface Citation {
  kind: SourceKind
  id: string
  title: string
  /** In-app route to open the record. */
  to: string
}

/** One passage returned by retrieval. */
export interface RetrievedChunk extends Citation {
  text: string
  /** 0–1 relevance. */
  score: number
  /** Why it matched (concepts or terms), for transparency. */
  matched: string[]
}

export interface RetrievalQuery {
  query: string
  kinds?: SourceKind[]
  limit?: number
}

/** Retrieval-augmented search. Results must already respect the user's permissions. */
export interface Retriever {
  id: string
  simulated: boolean
  search(q: RetrievalQuery): Promise<RetrievedChunk[]>
}

/** Who is asking, and from where, so answers and suggested prompts fit the page. */
export interface AiContext {
  role: RoleId
  userName: string
  /** Current route, e.g. /ideas/IDEA-0342 */
  path: string
  pageId?: string
  pageLabel?: string
  /** Record open on the page, if any. */
  entity?: { kind: SourceKind; id: string; title?: string }
}

export interface AnswerItem {
  id: string
  title: string
  subtitle?: string
  to: string
  /** Short figure, e.g. "₹2.4 Cr" or "92% match". */
  metric?: string
  badge?: string
}

export interface CopilotAnswer {
  /** Skill or intent that produced the answer (for analytics and tests). */
  intent: string
  text: string
  findings: string[]
  items: AnswerItem[]
  /** Titled sections (reports). */
  sections?: { title: string; lines: string[] }[]
  citations: Citation[]
  followUps: string[]
  actions?: { label: string; to: string }[]
  /** Downloadable version of a report. */
  markdown?: string
  /** What was read to produce the answer. */
  grounding: { records: number; label: string }
  /** 0–1. Below the agent's threshold the UI asks the user to verify (governance G5). */
  confidence?: number
  /** Agent's configured threshold at the time of the answer. */
  minConfidence?: number
  provider: string
  simulated: boolean
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface CopilotRequest {
  question: string
  history: ChatTurn[]
  context: AiContext
}

export interface CopilotProvider {
  id: string
  label: string
  simulated: boolean
  answer(req: CopilotRequest, signal?: AbortSignal): Promise<CopilotAnswer>
}

export interface AiPlatform {
  copilot: CopilotProvider
  retriever: Retriever
}
