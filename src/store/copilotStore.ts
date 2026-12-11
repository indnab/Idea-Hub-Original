import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiContext, CopilotAnswer } from '../services/ai/platform/types'
import { APP_TODAY } from '../domain/dates'

export interface CopilotMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  at: string
  answer?: CopilotAnswer
  error?: string
  /** Page the question was asked on. */
  page?: string
}

interface CopilotState {
  messages: CopilotMessage[]
  pending: boolean
  ask: (question: string, context: AiContext) => Promise<void>
  clear: () => void
}

/** Timestamp on the prototype's fixed date (same format as the review and decision stores). */
const nowStamp = () => `${APP_TODAY}T${new Date().toTimeString().slice(0, 8)}`

let seq = 0
const uid = () => `cp-${Date.now().toString(36)}-${++seq}`
const MAX = 40

/** One conversation shared by the Copilot panel (every page) and the Copilot page. */
export const useCopilotStore = create<CopilotState>()(
  persist(
    (set, get) => ({
      messages: [],
      pending: false,
      ask: async (question, context) => {
        const q = question.trim()
        if (!q || get().pending) return
        const history = get().messages.slice(-6).map((m) => ({ role: m.role, text: m.text }))
        set((s) => ({ pending: true, messages: [...s.messages, { id: uid(), role: 'user' as const, text: q, at: nowStamp(), page: context.pageLabel }].slice(-MAX) }))
        try {
          // Loaded on first use so the AI layer stays out of the initial bundle.
          const { getAiPlatform } = await import('../services/ai/platform/gateway')
          const answer = await getAiPlatform().copilot.answer({ question: q, history, context })
          set((s) => ({ pending: false, messages: [...s.messages, { id: uid(), role: 'assistant' as const, text: answer.text, at: nowStamp(), answer }].slice(-MAX) }))
        } catch (e) {
          set((s) => ({ pending: false, messages: [...s.messages, { id: uid(), role: 'assistant' as const, text: '', at: nowStamp(), error: e instanceof Error ? e.message : 'Something went wrong.' }].slice(-MAX) }))
        }
      },
      clear: () => set({ messages: [] }),
    }),
    { name: 'innovation-hub-copilot', version: 1, partialize: (s) => ({ messages: s.messages }) },
  ),
)
