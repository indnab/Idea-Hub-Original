import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

/**
 * AI visual identity, used only on AI-generated content and AI actions:
 *   - violet (ai-*) accent, never on ordinary actions
 *   - the solid four-point sparkle mark
 *   - the "AI" badge next to AI-generated content
 */
export function AiSparkle({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={cx('shrink-0 text-ai-600', className)} aria-hidden focusable="false">
      <path fill="currentColor" d="M11.1 2.9a.95.95 0 0 1 1.8 0l1.4 4.2a4 4 0 0 0 2.6 2.6l4.2 1.4a.95.95 0 0 1 0 1.8l-4.2 1.4a4 4 0 0 0-2.6 2.6l-1.4 4.2a.95.95 0 0 1-1.8 0l-1.4-4.2a4 4 0 0 0-2.6-2.6l-4.2-1.4a.95.95 0 0 1 0-1.8l4.2-1.4a4 4 0 0 0 2.6-2.6z" />
      <path fill="currentColor" opacity="0.55" d="M19 1.5c.15 0 .28.1.33.24l.42 1.25c.1.3.33.53.63.63l1.25.42a.35.35 0 0 1 0 .66l-1.25.42a1 1 0 0 0-.63.63l-.42 1.25a.35.35 0 0 1-.66 0l-.42-1.25a1 1 0 0 0-.63-.63l-1.25-.42a.35.35 0 0 1 0-.66l1.25-.42a1 1 0 0 0 .63-.63l.42-1.25A.35.35 0 0 1 19 1.5Z" />
    </svg>
  )
}

/** Small "AI" label marking AI-generated content (BR-AI-04). */
export function AiBadge({ children = 'AI', className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-ai-200 bg-ai-50 px-1.5 text-2xs font-semibold text-ai-700', className)}>
      <AiSparkle size={11} />
      {children}
    </span>
  )
}

/** Three pulsing dots while the AI is working. */
export function AiThinking({ label = 'AI is thinking' }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-ai-700">
      <AiSparkle size={14} />
      <span className="inline-flex gap-1" aria-hidden>
        {[0, 150, 300].map((d) => (
          <span key={d} className="size-1.5 animate-ai-pulse rounded-full bg-ai-500" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  )
}
