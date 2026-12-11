import { NAV_BY_ID } from '../app/navigation'
import { AiBadge } from '../components/ai/AiMark'
import { Icon } from '../components/icons/Icon'
import { Page } from '../components/layout/Page'
import { Card, CardHeader } from '../components/ui/Card'
import { CopilotComposer, CopilotConversation } from '../features/copilot/CopilotChat'
import { useCopilotContext } from '../features/copilot/useCopilotContext'
import { EXAMPLE_QUESTIONS } from '../services/ai/copilot/suggestions'
import { getAiPlatform } from '../services/ai/platform/gateway'
import { useCopilotStore } from '../store/copilotStore'

/** /copilot. The full-page view of the same conversation the panel shows on every page. */
export function CopilotPage() {
  const item = NAV_BY_ID.copilot
  const ask = useCopilotStore((s) => s.ask)
  const pending = useCopilotStore((s) => s.pending)
  const ctx = useCopilotContext()
  const ai = getAiPlatform()
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <Page header={{ title: item.label, description: 'Ask about ideas, decisions, evaluations, the portfolio and the Knowledge Hub. Answers link to the records they use.', breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }], meta: <AiBadge /> }}>
      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="ih-ai-surface flex min-h-[560px] flex-col p-[var(--card-pad)]">
          <CopilotConversation className="flex-1" />
          <div className="mt-4 border-t border-ai-100 pt-4">
            <CopilotComposer />
          </div>
        </div>
        <div className="space-y-[var(--layout-gap)]">
          <Card>
            <CardHeader title="Example questions" icon="sparkles" />
            <ul className="space-y-1.5">
              {EXAMPLE_QUESTIONS.map((q) => (
                <li key={q}>
                  <button type="button" disabled={pending} onClick={() => void ask(q, ctx)} className="w-full rounded-md px-2 py-1.5 text-left text-sm text-link hover:bg-gray-50 disabled:opacity-50">
                    {q}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-fg-muted">Open the Copilot on any page with Ask Copilot or {mac ? '⌘' : 'Ctrl'} + J. It uses the page and record you are on as context.</p>
          </Card>
          <Card>
            <CardHeader title="How it works" icon="shield" />
            <ul className="space-y-2 text-sm text-fg-secondary">
              {[
                'Searches ideas and the Knowledge Hub by meaning, not just keywords',
                'Reads only records you are allowed to open',
                'Links and cites every idea, demand and knowledge item it uses',
                'Advisory only: it never changes data',
              ].map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <Icon name="check" size={16} className="mt-0.5 shrink-0 text-primary-600" />
                  {p}
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1 border-t border-border pt-3 text-xs text-fg-muted">
              <div className="flex justify-between gap-2">
                <dt>Language model</dt>
                <dd className="text-right font-medium text-fg-secondary">{ai.copilot.label}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Retrieval</dt>
                <dd className="text-right font-medium text-fg-secondary">{ai.retriever.simulated ? 'Simulated semantic search' : 'Enterprise RAG'}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </Page>
  )
}
