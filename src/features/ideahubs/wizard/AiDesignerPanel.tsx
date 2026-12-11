import { useEffect, useRef } from 'react'
import { AiBadge, AiSparkle } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Button } from '../../../components/ui/Button'
import { Textarea } from '../../../components/ui/Input'
import { AI_SECTION_LABEL, AI_SECTION_STEP, pendingAiSections } from '../../../domain/readiness'
import { cx } from '../../../lib/cx'
import { FULL_DESIGN } from '../../../services/ai/campaignDesigner'
import type { CampaignDraft } from './useCampaignDraft'

const EXAMPLES = ['Reduce inbound logistics cost using AI and better supplier collaboration', 'Cut energy use and emissions in our plants by 2028', 'Make it easier for customers to get support on any channel']

/**
 * AI Campaign Designer panel: brief, full-campaign generation with per-section progress,
 * and the list of AI sections still awaiting approval.
 */
export function AiDesignerPanel({
  draft,
  prompt,
  setPrompt,
  goTo,
  autoFocus,
  disabled,
}: {
  draft: CampaignDraft
  prompt: string
  setPrompt: (v: string) => void
  goTo: (step: number, section?: string) => void
  autoFocus?: boolean
  disabled?: boolean
}) {
  const { generating } = draft.ai
  const pending = pendingAiSections(draft.hub)
  const approved = (Object.keys(draft.hub.ai) as (keyof typeof draft.hub.ai)[]).filter((k) => draft.hub.ai[k] === 'approved').length
  const input = useRef<HTMLTextAreaElement>(null)
  const hasContent = Boolean(draft.hub.title || draft.hub.objective || draft.hub.description)

  useEffect(() => {
    if (autoFocus) input.current?.focus()
  }, [autoFocus])

  return (
    <aside aria-label="AI Campaign Designer" className="ih-ai-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <AiBadge>AI Campaign Designer</AiBadge>
      </div>
      <h2 className="mt-2 text-base font-semibold">Describe the challenge</h2>
      <p className="mt-0.5 text-xs text-fg-muted">The AI drafts objectives, theme, goals, metrics, schedule, participants and evaluators. You review and approve each one.</p>

      <label htmlFor="ai-brief" className="sr-only">
        Campaign brief
      </label>
      <Textarea
        id="ai-brief"
        ref={input}
        rows={4}
        className="mt-3 border-ai-200 bg-white"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="e.g. Reduce inbound logistics cost using AI and better supplier collaboration"
        disabled={Boolean(generating) || disabled}
      />
      {!prompt && (
        <div className="mt-2 flex flex-col gap-1.5">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => setPrompt(e)} className="rounded-md px-2 py-1 text-left text-xs text-ai-700 hover:bg-ai-50" disabled={disabled}>
              “{e}”
            </button>
          ))}
        </div>
      )}
      <Button
        variant="ai"
        fullWidth
        className="mt-3"
        loading={Boolean(generating)}
        disabled={prompt.trim().length < 8 || disabled}
        onClick={() => draft.ai.generateAll(prompt)}
      >
        {generating ? 'Generating…' : hasContent ? 'Regenerate campaign' : 'Generate campaign'}
      </Button>
      {hasContent && !generating && <p className="mt-1.5 text-2xs text-fg-muted">Replaces generated sections. Discard any section to restore your earlier text.</p>}

      {generating && (
        <ol className="mt-4 space-y-1.5" aria-live="polite">
          {FULL_DESIGN.map((s) => {
            const done = generating.done.includes(s)
            const next = !done && FULL_DESIGN.find((x) => !generating.done.includes(x)) === s
            return (
              <li key={s} className={cx('flex items-center gap-2 text-xs', done ? 'text-fg-secondary' : next ? 'text-ai-700' : 'text-fg-subtle')}>
                {done ? <Icon name="check" size={14} className="text-success-600" /> : next ? <AiSparkle size={14} className="animate-ai-pulse" /> : <span className="size-3.5 rounded-full border border-gray-300" />}
                {AI_SECTION_LABEL[s]}
              </li>
            )
          })}
        </ol>
      )}

      {!generating && (pending.length > 0 || approved > 0) && (
        <div className="mt-4 border-t border-ai-100 pt-3">
          <p className="text-xs font-semibold text-fg">
            {pending.length > 0 ? `${pending.length} awaiting your approval` : 'All AI content approved'}
            {approved > 0 && <span className="font-normal text-fg-muted"> · {approved} approved</span>}
          </p>
          {pending.length > 0 && (
            <ul className="mt-2 space-y-1">
              {pending.map((s) => (
                <li key={s}>
                  <button type="button" onClick={() => goTo(AI_SECTION_STEP[s], s)} className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs text-ai-800 hover:bg-ai-50">
                    {AI_SECTION_LABEL[s]}
                    <span className="text-fg-muted">Step {AI_SECTION_STEP[s]}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  )
}
