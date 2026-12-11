import { useState } from 'react'
import { AiSparkle } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Badge, type BadgeTone } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import type { IdeaRecord } from '../../domain/idea'
import type { IdeaHub } from '../../domain/types'
import type { VoteBlock } from '../../domain/voting'
import { cx } from '../../lib/cx'
import { THEME_NAME } from '../../mock/catalog'
import { voteSummary } from '../../services/ai/voteSummary'
import type { Vote } from '../../store/voteStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'

const BAND: Record<'Low' | 'Medium' | 'High', BadgeTone> = { Low: 'neutral', Medium: 'info', High: 'success' }
const RATING_LABEL = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Outstanding']

/** Accessible 1–5 star rating (radio group). */
export function StarRating({ value, onChange, disabled, label, size = 22 }: { value: number; onChange?: (v: number) => void; disabled?: boolean; label: string; size?: number }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}: ${RATING_LABEL[n]}`}
          disabled={disabled || !onChange}
          onMouseEnter={() => onChange && !disabled && setHover(n)}
          onClick={() => onChange?.(n)}
          className={cx('rounded p-0.5 transition-transform', onChange && !disabled && 'hover:scale-110', n <= shown ? 'text-warning-500' : 'text-gray-300')}
        >
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </button>
      ))}
      {shown > 0 && <span className="ml-1.5 text-xs font-medium text-fg-secondary">{RATING_LABEL[shown]}</span>}
    </div>
  )
}

export function VoteCard({
  idea,
  hub,
  myVote,
  block,
  tallyText,
  onVote,
  onWithdraw,
  onOpen,
}: {
  idea: IdeaRecord
  hub?: IdeaHub
  myVote?: Vote
  block: VoteBlock
  /** Shown only when results are visible (BR-VOT-05). */
  tallyText?: string
  onVote: (rating: number, comment: string) => void
  onWithdraw: () => void
  onOpen: () => void
}) {
  const s = voteSummary(idea)
  const [rating, setRating] = useState(myVote?.rating ?? 0)
  const [comment, setComment] = useState(myVote?.comment ?? '')
  const [editing, setEditing] = useState(!myVote)
  const voted = Boolean(myVote) && !editing

  return (
    <article aria-label={idea.title} className={cx('ih-card ih-idea-card flex h-full flex-col p-4 sm:p-5', voted && 'ring-1 ring-success-100')}>
      <div className="flex flex-wrap items-center gap-2">
        <IdeaStatusBadge status={idea.status} />
        {idea.theme && <Badge size="sm">{THEME_NAME[idea.theme]}</Badge>}
        <span className="ml-auto text-2xs text-fg-subtle">{idea.id}</span>
      </div>
      <button type="button" onClick={onOpen} className="mt-2 text-left text-base leading-snug font-semibold text-fg hover:text-primary-700 hover:underline">
        {idea.title}
      </button>
      <p className="mt-0.5 text-xs text-fg-muted">
        {hub?.title} · by {idea.author}
      </p>
      <div className="mt-3 rounded-lg border border-ai-100 bg-ai-25/70 p-3">
        <p className="flex items-center gap-1.5 text-2xs font-semibold text-ai-700">
          <AiSparkle size={11} /> AI summary · simulated
        </p>
        <p className="mt-1 text-sm text-fg-secondary">{s.sentence}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge size="sm" tone={BAND[s.value.band]} icon="rupee">
            {s.value.band} value · {s.value.text}
          </Badge>
          <Badge size="sm" tone={BAND[s.feasibility.band]} icon="cpu">
            {s.feasibility.band} feasibility
          </Badge>
          <Badge size="sm" icon="wrench">
            {s.effort} effort
          </Badge>
        </div>
      </div>

      <div className="mt-auto pt-4">
        {tallyText && <p className="mb-2 text-xs text-fg-muted">{tallyText}</p>}
        {voted ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-success-50 px-3 py-2">
            <Icon name="checkCircle" size={16} className="text-success-600" />
            <span className="text-sm font-medium text-success-700">Your vote</span>
            <StarRating value={myVote!.rating} label="Your rating" size={16} />
            {block.ok && (
              <span className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                  Change
                </Button>
                <Button size="sm" variant="ghost" onClick={onWithdraw}>
                  Withdraw
                </Button>
              </span>
            )}
          </div>
        ) : block.ok ? (
          <div className="space-y-2">
            <StarRating value={rating} onChange={setRating} label={`Rate ${idea.title}`} />
            <Input size="sm" aria-label="Optional comment" placeholder="Add a comment (optional)" value={comment} maxLength={280} onChange={(e) => setComment(e.target.value)} />
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="primary"
                icon="vote"
                disabled={!rating}
                onClick={() => {
                  onVote(rating, comment.trim())
                  setEditing(false)
                }}
              >
                {myVote ? 'Update vote' : 'Submit vote'}
              </Button>
              {myVote && (
                <Button size="sm" variant="ghost" onClick={() => (setEditing(false), setRating(myVote.rating), setComment(myVote.comment ?? ''))}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        ) : (
          <p className="flex items-start gap-1.5 rounded-lg bg-gray-50 px-3 py-2 text-xs text-fg-muted">
            <Icon name="lock" size={13} className="mt-0.5 shrink-0" /> {block.reason}
          </p>
        )}
      </div>
    </article>
  )
}
