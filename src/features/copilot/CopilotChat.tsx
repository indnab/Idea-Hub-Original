import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AiBadge, AiSparkle, AiThinking } from '../../components/ai/AiMark'
import { Confidence } from '../../components/ai/Confidence'
import { Icon } from '../../components/icons/Icon'
import { Button } from '../../components/ui/Button'
import { toast } from '../../components/ui/toastStore'
import { cx } from '../../lib/cx'
import { suggestedPrompts } from '../../services/ai/copilot/suggestions'
import type { CopilotAnswer } from '../../services/ai/platform/types'
import { useCopilotStore } from '../../store/copilotStore'
import { useUi } from '../../store/uiStore'
import { useCopilotContext } from './useCopilotContext'

const KIND_ICON = { idea: 'lightbulb', knowledge: 'book', ideahub: 'layers', demand: 'briefcase' } as const

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoking straight away can cancel the download in some browsers.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** One Copilot answer: summary, findings, linked records, report sections, sources and follow-ups. */
export function AnswerView({ answer, onAsk, onOpen, last }: { answer: CopilotAnswer; onAsk: (q: string) => void; onOpen: (to: string) => void; last: boolean }) {
  const [sources, setSources] = useState(false)
  return (
    <div className="space-y-3" data-intent={answer.intent}>
      <div className="flex flex-wrap items-center gap-1.5">
        <AiBadge>{answer.simulated ? 'Copilot · simulated' : 'Copilot'}</AiBadge>
        <span className="text-2xs text-fg-subtle">Grounded on {answer.grounding.label}</span>
        {answer.confidence !== undefined && <Confidence value={answer.confidence} threshold={answer.minConfidence} compact className="ml-auto" />}
      </div>
      <p className="text-sm text-fg">{answer.text}</p>
      {answer.findings.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-sm text-fg-secondary" aria-label="Findings">
          {answer.findings.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
      {answer.sections?.map((sec) => (
        <section key={sec.title} aria-label={sec.title} className="rounded-lg border border-ai-100 bg-white p-3">
          <h4 className="mb-1 text-xs font-semibold tracking-wide text-fg-subtle uppercase">{sec.title}</h4>
          <ul className="space-y-1 text-sm text-fg-secondary">
            {sec.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
      {answer.items.length > 0 && (
        <ul className="divide-y divide-ai-100 overflow-hidden rounded-lg border border-ai-100 bg-white" aria-label="Linked records">
          {answer.items.map((it) => (
            <li key={`${it.id}-${it.to}`}>
              <button type="button" onClick={() => onOpen(it.to)} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-ai-25">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-link">{it.title}</span>
                  {it.subtitle && <span className="block text-xs text-fg-muted">{it.subtitle}</span>}
                </span>
                {(it.metric || it.badge) && <span className="shrink-0 text-right text-xs font-medium text-fg-secondary tabular">{it.metric ?? it.badge}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(answer.actions?.length || answer.markdown) && (
        <div className="flex flex-wrap gap-2">
          {answer.actions?.map((a) => (
            <Button key={a.to} size="sm" variant="secondary" iconRight="arrowRight" onClick={() => onOpen(a.to)}>
              {a.label}
            </Button>
          ))}
          {answer.markdown && (
            <>
              <Button size="sm" variant="secondary" icon="download" onClick={() => download('executive-innovation-report.md', answer.markdown!)}>
                Download report
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon="copy"
                onClick={() => {
                  void navigator.clipboard?.writeText(answer.markdown!)
                  toast('Report copied.', 'success')
                }}
              >
                Copy
              </Button>
            </>
          )}
        </div>
      )}
      {answer.citations.length > 0 && (
        <div>
          <button type="button" className="text-xs font-medium text-ai-700 hover:underline" aria-expanded={sources} onClick={() => setSources((v) => !v)}>
            {sources ? 'Hide' : 'Show'} sources ({answer.citations.length})
          </button>
          {sources && (
            <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Sources">
              {answer.citations.map((c) => (
                <li key={`${c.kind}-${c.id}`}>
                  <button type="button" title={c.title} onClick={() => onOpen(c.to)} className="inline-flex max-w-[220px] items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-2xs text-fg-secondary hover:border-ai-300">
                    <Icon name={KIND_ICON[c.kind]} size={10} className="shrink-0 text-fg-subtle" />
                    <span className="truncate">
                      {c.id} {c.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {last && answer.followUps.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Follow-up questions">
          {answer.followUps.map((f) => (
            <button key={f} type="button" onClick={() => onAsk(f)} className="rounded-full border border-ai-200 bg-white px-2.5 py-1 text-xs text-ai-700 hover:bg-ai-25">
              {f}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** The conversation, with context-aware suggested prompts when it is empty. */
export function CopilotConversation({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const messages = useCopilotStore((s) => s.messages)
  const pending = useCopilotStore((s) => s.pending)
  const ask = useCopilotStore((s) => s.ask)
  const ctx = useCopilotContext()
  const navigate = useNavigate()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages.length, pending])
  const open = (to: string) => {
    onNavigate?.()
    navigate(to)
  }
  const prompts = suggestedPrompts(ctx)
  const lastAi = [...messages].reverse().find((m) => m.role === 'assistant')
  return (
    <div className={cx('flex flex-col', className)}>
      <div className="flex items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ai-50 ring-1 ring-ai-200">
          <AiSparkle size={18} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-fg">Hi {ctx.userName}, I'm your Original Idea Hub Copilot.</p>
          <p className="text-sm text-fg-muted">I answer from the ideas, decisions, portfolio and Knowledge Hub you can see, and I link to every record I use.</p>
        </div>
      </div>
      <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 self-start rounded-full border border-border bg-white px-2.5 py-1 text-xs text-fg-muted">
        <Icon name="eye" size={12} /> Context: {ctx.pageLabel ?? 'Original Idea Hub'}
        {ctx.entity && <span className="font-medium text-fg-secondary">· {ctx.entity.id}</span>}
      </p>

      <div className="mt-4" aria-label="Suggested prompts">
        <p className="ih-overline mb-2 text-fg-subtle">{messages.length ? 'Suggested for this page' : 'Try asking'}</p>
        <div className="flex flex-wrap gap-1.5">
          {prompts.map((s) => (
            <button key={s} type="button" disabled={pending} onClick={() => void ask(s, ctx)} className="inline-flex items-center gap-1.5 rounded-lg border border-ai-100 bg-white px-2.5 py-1.5 text-left text-xs text-fg-secondary transition-colors hover:border-ai-300 hover:bg-ai-25 disabled:opacity-50">
              <Icon name="sparkles" size={12} className="text-ai-500" />
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-4" aria-live="polite" aria-label="Conversation">
        {messages.map((m) => (
          <div key={m.id} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            {m.role === 'user' ? (
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary-600 px-3.5 py-2.5 text-sm text-white" data-role="user">
                {m.text}
              </div>
            ) : (
              <div className="w-full rounded-2xl rounded-bl-md border border-ai-100 bg-ai-25 px-3.5 py-3" data-role="assistant">
                {m.answer ? <AnswerView answer={m.answer} last={m.id === lastAi?.id} onAsk={(q) => void ask(q, ctx)} onOpen={open} /> : <p className="text-sm text-danger-700">{m.error}</p>}
              </div>
            )}
          </div>
        ))}
        {pending && <AiThinking label="Copilot is searching ideas and knowledge" />}
        <div ref={end} />
      </div>
    </div>
  )
}

/** Message input. Enter sends; Shift+Enter adds a line. */
export function CopilotComposer({ autoFocus }: { autoFocus?: boolean }) {
  const ask = useCopilotStore((s) => s.ask)
  const pending = useCopilotStore((s) => s.pending)
  const messages = useCopilotStore((s) => s.messages.length)
  const clear = useCopilotStore((s) => s.clear)
  const draft = useUi((s) => s.copilotDraft)
  const ctx = useCopilotContext()
  const [text, setText] = useState(draft)
  const [seenDraft, setSeenDraft] = useState(draft)
  if (draft !== seenDraft) {
    setSeenDraft(draft)
    if (draft) setText(draft)
  }
  const send = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim() || pending) return
    void ask(text, ctx)
    setText('')
  }
  return (
    <form onSubmit={send} className="flex w-full flex-col gap-1.5">
      <div className="flex items-end gap-2">
        <label htmlFor="copilot-input" className="sr-only">
          Ask Copilot
        </label>
        <textarea
          id="copilot-input"
          rows={1}
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Ask about ideas, decisions, the portfolio or lessons learned…"
          className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-ai-200 bg-white px-3 py-2.5 text-sm focus:border-ai-400 focus:shadow-[0_0_0_4px_rgb(124_58_237/0.12)] focus:outline-none"
        />
        <button type="submit" disabled={!text.trim() || pending} aria-label="Send" className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-ai-600 text-white hover:bg-ai-700 disabled:opacity-40">
          <Icon name="send" size={16} />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 text-2xs text-fg-subtle">
        <span>Simulated AI. It only reads records you can open and never changes data.</span>
        {messages > 0 && (
          <button type="button" onClick={clear} className="shrink-0 font-medium text-fg-muted hover:text-fg">
            Clear conversation
          </button>
        )}
      </div>
    </form>
  )
}
