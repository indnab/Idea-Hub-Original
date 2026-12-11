import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AiBadge, AiThinking } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { filledFields, IDEA_FIELDS } from '../../../domain/idea'
import { cx } from '../../../lib/cx'
import { ACTION_LABEL, type ActionId } from '../../../services/ai/ideaAssistant'
import { AiAvatar, ChatBlockView } from './ChatBlocks'
import type { IdeaBuilderState } from './useIdeaBuilder'

const ACTION_ICON: Record<ActionId, Parameters<typeof Icon>[0]['name']> = {
  improve: 'wand',
  similar: 'search',
  alternatives: 'layers',
  assumptions: 'alertTriangle',
  impact: 'rupee',
  summary: 'fileText',
}

/** Right panel: the conversational assistant, contextual suggestions and AI output. */
export function AssistantPanel({ b, className }: { b: IdeaBuilderState; className?: string }) {
  const { idea, thinking } = b
  const [text, setText] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const filled = filledFields(idea).length
  const canAct = Boolean(idea.problem)
  const lastAi = [...idea.conversation].reverse().find((m) => m.from === 'ai')
  const lastIsAi = idea.conversation.at(-1)?.from === 'ai'

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [idea.conversation.length, thinking])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim() || thinking) return
    b.send(text)
    setText('')
    input.current?.focus()
  }

  return (
    <section aria-label="AI Idea Assistant" className={cx('flex min-h-0 flex-col overflow-hidden rounded-[var(--card-radius)] border border-ai-200 bg-white shadow-[var(--shadow-ai)]', className)}>
      <header className="flex items-center justify-between gap-3 border-b border-ai-100 bg-ai-25 px-4 py-3">
        <div className="min-w-0">
          <AiBadge>Idea Assistant</AiBadge>
          <p className="mt-1 text-xs text-fg-muted">
            {filled < IDEA_FIELDS.length ? `Drafting your idea · ${filled} of ${IDEA_FIELDS.length} fields` : 'All fields drafted · strengthen it with AI actions'}
          </p>
        </div>
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ai-100" aria-hidden>
          <div className="h-full rounded-full bg-ai-500 transition-[width] duration-500" style={{ width: `${(filled / IDEA_FIELDS.length) * 100}%` }} />
        </div>
      </header>

      {/* Conversation */}
      <div ref={list} className="ih-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-busy={Boolean(thinking)}>
        {idea.conversation.map((m) =>
          m.from === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary-600 px-3.5 py-2.5 text-sm text-white">{m.blocks[0]?.kind === 'text' ? m.blocks[0].text : ''}</div>
            </div>
          ) : (
            <div key={m.id} className="flex items-start gap-2.5">
              <AiAvatar />
              <div className="min-w-0 flex-1 space-y-2 rounded-2xl rounded-tl-md border border-ai-100 bg-ai-25/70 px-3.5 py-3 text-sm text-fg-secondary">
                {m.blocks.map((block, i) => (
                  <ChatBlockView key={i} block={block} message={m} b={b} />
                ))}
              </div>
            </div>
          ),
        )}
        {thinking && (
          <div className="flex items-center gap-2.5 pl-1">
            <AiThinking label={thinking === 'Thinking' ? 'The assistant is thinking' : `Running ${thinking}`} />
            {thinking !== 'Thinking' && <span className="text-xs text-ai-700">{thinking}…</span>}
          </div>
        )}
      </div>

      {/* Suggested replies / follow-up questions */}
      {!thinking && lastIsAi && lastAi?.chips && lastAi.chips.length > 0 && (
        <div className="border-t border-ai-100 px-4 pt-3">
          <p className="ih-overline mb-1.5 text-fg-subtle">Suggested replies</p>
          <div className="flex flex-wrap gap-1.5">
            {lastAi.chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => b.send(c)}
                className="rounded-full border border-ai-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-ai-800 transition-colors hover:border-ai-400 hover:bg-ai-50"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Contextual AI actions */}
      <div className="border-t border-ai-100 px-4 pt-3">
        <p className="ih-overline mb-1.5 text-fg-subtle">AI actions</p>
        <div className="ih-no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {(Object.keys(ACTION_LABEL) as ActionId[]).map((a) => (
            <button
              key={a}
              type="button"
              disabled={!canAct || Boolean(thinking)}
              onClick={() => b.runAiAction(a)}
              title={canAct ? ACTION_LABEL[a] : 'Describe your problem first'}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-fg-secondary transition-colors hover:border-ai-300 hover:text-ai-800 disabled:opacity-40"
            >
              <Icon name={ACTION_ICON[a]} size={13} className="text-ai-600" />
              {ACTION_LABEL[a]}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <form onSubmit={submit} className="flex items-end gap-2 px-4 pt-2 pb-4">
        <label htmlFor="idea-chat" className="sr-only">
          Message the Idea Assistant
        </label>
        <textarea
          id="idea-chat"
          ref={input}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder={idea.conversation.length <= 1 ? 'Describe the problem or opportunity…' : 'Type your reply…'}
          className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-ai-200 px-3 py-2.5 text-sm focus:border-ai-400 focus:shadow-[0_0_0_4px_rgb(124_58_237/0.12)] focus:outline-none"
        />
        <button type="submit" aria-label="Send" disabled={!text.trim() || Boolean(thinking)} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-ai-600 text-white hover:bg-ai-700 disabled:opacity-40">
          <Icon name="send" size={16} />
        </button>
      </form>
    </section>
  )
}
