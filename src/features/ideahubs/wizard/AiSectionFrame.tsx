import type { ReactNode } from 'react'
import { AiBadge, AiThinking } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Button } from '../../../components/ui/Button'
import type { AiSection } from '../../../domain/types'
import { cx } from '../../../lib/cx'
import type { CampaignDraft } from './useCampaignDraft'

/**
 * Wraps the fields of one AI-capable section and shows its review state:
 *   - written by a person:  plain section with an optional "Suggest with AI" button
 *   - AI, pending:          violet frame, the AI's note, Approve / Regenerate / Discard
 *   - AI, approved:         quiet "AI-assisted · approved" line; still editable
 */
export function AiSectionFrame({
  section,
  title,
  description,
  draft,
  prompt,
  children,
  suggestLabel = 'Suggest with AI',
  locked,
  compact,
}: {
  section: AiSection
  title: string
  description?: ReactNode
  draft: CampaignDraft
  prompt: string
  children: ReactNode
  suggestLabel?: string
  /** Hides AI actions (e.g. a field locked after launch). */
  locked?: boolean
  /** Smaller heading, instructions moved into a tooltip. */
  compact?: boolean
}) {
  const state = draft.hub.ai[section]
  const { notes, edited, busy, generating, backup } = draft.ai
  const isBusy = busy.includes(section) || Boolean(generating && !generating.done.includes(section) && state !== 'approved')
  const pending = state === 'pending'
  const headingId = `sec-${section}`

  return (
    <section
      id={`section-${section}`}
      aria-labelledby={headingId}
      className={cx('scroll-mt-24 rounded-xl transition-colors', pending ? 'border border-ai-200 bg-ai-25/60 p-4 shadow-[var(--shadow-ai)] sm:p-5' : 'py-1')}
    >
      <div className={cx('flex flex-wrap items-start justify-between gap-2', compact ? 'mb-1.5' : 'mb-3')}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={headingId} className={cx('font-semibold text-fg', compact ? 'text-xs' : 'text-sm')}>
              {title}
            </h3>
            {compact && description && typeof description === 'string' && (
              <span title={description} aria-label={description} className="inline-flex cursor-help text-fg-subtle">
                <Icon name="info" size={13} />
              </span>
            )}
            {pending && <AiBadge>{edited.includes(section) ? 'AI-generated · edited · pending approval' : 'AI-generated · pending approval'}</AiBadge>}
            {state === 'approved' && (
              <span className="inline-flex items-center gap-1 text-2xs font-medium text-success-700">
                <Icon name="checkCircle" size={12} /> AI-assisted · approved by you
              </span>
            )}
          </div>
          {description && !compact && <p className="mt-0.5 text-xs text-fg-muted">{description}</p>}
          {pending && notes[section] && <p className="mt-1.5 text-xs text-ai-800">{notes[section]}</p>}
        </div>
        {!locked && (
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {isBusy ? (
              <AiThinking label={`Generating ${title}`} />
            ) : pending ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => draft.ai.discard(section)} title={backup[section] ? 'Restore what was there before' : 'Clear the AI content'}>
                  Discard
                </Button>
                <Button size="sm" variant="ai-soft" icon="refresh" onClick={() => draft.ai.regenerate(section, prompt)}>
                  Regenerate
                </Button>
                <Button size="sm" variant="primary" icon="check" onClick={() => draft.ai.approve(section)}>
                  Approve
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ai-soft" onClick={() => draft.ai.regenerate(section, prompt)}>
                {state === 'approved' ? 'Regenerate' : suggestLabel}
              </Button>
            )}
          </div>
        )}
      </div>
      <div className={cx(isBusy && 'pointer-events-none opacity-60')}>{children}</div>
    </section>
  )
}
