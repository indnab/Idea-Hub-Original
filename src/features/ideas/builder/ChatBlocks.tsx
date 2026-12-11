import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiSparkle } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Textarea } from '../../../components/ui/Input'
import { FIELD_LABEL, IDEA_STATUS_LABEL, type Alternative, type Assumption, type ChatBlock, type ChatMessage, type ImpactEstimate, type IdeaRecord, type Improvement } from '../../../domain/idea'
import type { IdeaHub } from '../../../domain/types'
import { cx } from '../../../lib/cx'

/** What an AI result needs to apply itself. The Idea Builder and the Idea Workspace both provide it. */
export interface BlockHandlers {
  idea: Pick<IdeaRecord, 'linkedIdeas' | 'duplicateReviewed' | 'hubId'>
  openHubs: IdeaHub[]
  chooseHub: (messageId: string, hubId: string) => void
  applyImprovement: (messageId: string, item: Improvement) => void
  adoptAlternative: (messageId: string, alt: Alternative) => void
  addAssumption: (messageId: string, a: Assumption) => void
  saveImpact: (messageId: string, e: ImpactEstimate) => void
  saveSummary: (messageId: string, text: string) => void
  linkSimilar: (messageId: string, id: string) => void
  markDifferent: (messageId?: string) => void
  /** Viewers without edit rights see results but cannot apply them. */
  readOnly?: boolean
}

const num = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/0$/, ''))

function AppliedTag({ children = 'Applied' }: { children?: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-success-700">
      <Icon name="check" size={12} /> {children}
    </span>
  )
}

export function ImpactCard({ e, compact }: { e: ImpactEstimate; compact?: boolean }) {
  return (
    <div className={cx('rounded-lg border border-border bg-white', compact ? 'p-3' : 'p-4')}>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <p className="text-2xs text-fg-muted uppercase">Annual value</p>
          <p className="text-lg font-semibold text-fg tabular">
            ₹{num(e.lowCr)}–{num(e.highCr)} Cr
          </p>
        </div>
        <div>
          <p className="text-2xs text-fg-muted uppercase">One-off cost</p>
          <p className="text-lg font-semibold text-fg tabular">
            ₹{num(e.costLowCr)}–{num(e.costHighCr)} Cr
          </p>
        </div>
        <div>
          <p className="text-2xs text-fg-muted uppercase">Payback</p>
          <p className="text-lg font-semibold text-fg tabular">
            {e.paybackMonths[0]}–{e.paybackMonths[1]} mo
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <Badge tone={e.confidence === 'High' ? 'success' : e.confidence === 'Medium' ? 'warning' : 'neutral'} dot>
          {e.confidence} confidence
        </Badge>
        <span className="text-fg-muted">Baseline ₹{num(e.baselineCr)} Cr ({e.baselineSource === 'you' ? 'your figure' : 'benchmark'})</span>
      </div>
      {!compact && <p className="mt-2 text-xs text-fg-muted">{e.method}</p>}
      {!compact && e.kpis.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-fg-secondary">
          {e.kpis.map((k) => (
            <li key={k}>• {k}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AlternativeCard({ alt, applied, onUse }: { alt: Alternative; applied: boolean; onUse: () => void }) {
  return (
    <div className="rounded-lg border border-border bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-fg">{alt.title}</p>
        <Badge tone="neutral" size="sm">
          {alt.effort} effort
        </Badge>
      </div>
      <p className="mt-1 text-xs text-fg-secondary">{alt.summary}</p>
      <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
        <ul className="space-y-0.5 text-success-700">
          {alt.pros.map((p) => (
            <li key={p}>+ {p}</li>
          ))}
        </ul>
        <ul className="space-y-0.5 text-warning-700">
          {alt.cons.map((c) => (
            <li key={c}>− {c}</li>
          ))}
        </ul>
      </div>
      <div className="mt-2">
        {applied ? (
          <AppliedTag>Used as your solution</AppliedTag>
        ) : (
          <Button size="sm" variant="secondary" onClick={onUse}>
            Use as my solution
          </Button>
        )}
      </div>
    </div>
  )
}

function SummaryBlock({ text, applied, onSave }: { text: string; applied: boolean; onSave: (t: string) => void }) {
  const [value, setValue] = useState(text)
  return (
    <div className="rounded-lg border border-border bg-white p-3">
      <Textarea aria-label="Executive summary" rows={9} value={value} onChange={(e) => setValue(e.target.value)} className="text-xs leading-relaxed" disabled={applied} />
      <div className="mt-2">{applied ? <AppliedTag>Saved to the idea</AppliedTag> : <Button size="sm" variant="primary" icon="check" onClick={() => onSave(value)}>Save to idea</Button>}</div>
    </div>
  )
}

/** Renders one block of an assistant message, with Apply controls bound to the builder. */
export function ChatBlockView({ block, message, b }: { block: ChatBlock; message: ChatMessage; b: BlockHandlers }) {
  const view = <BlockBody block={block} message={message} b={b} />
  // A disabled fieldset turns every Apply button off for read-only viewers.
  return b.readOnly && block.kind !== 'text' && block.kind !== 'updates' ? <fieldset disabled className="min-w-0 [&_button]:hidden">{view}</fieldset> : view
}

function BlockBody({ block, message, b }: { block: ChatBlock; message: ChatMessage; b: BlockHandlers }) {
  const applied = (id: string) => (message.applied ?? []).includes(id)
  switch (block.kind) {
    case 'text':
      return <p className="whitespace-pre-line">{block.text}</p>
    case 'updates':
      return (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ai-700">
          <Icon name="pencil" size={12} /> Updated: {block.fields.map((f) => FIELD_LABEL[f]).join(', ')}
        </p>
      )
    case 'hub': {
      const hub = b.openHubs.find((h) => h.id === block.hubId)
      if (!hub) return null
      return (
        <div className="rounded-lg border border-border bg-white p-3">
          <p className="text-sm font-semibold text-fg">{hub.title}</p>
          <p className="mt-0.5 text-xs text-fg-muted">{block.reason}</p>
          <div className="mt-2">{b.idea.hubId === hub.id ? <AppliedTag>Selected</AppliedTag> : <Button size="sm" variant="secondary" onClick={() => b.chooseHub(message.id, hub.id)}>Submit to this IdeaHub</Button>}</div>
        </div>
      )
    }
    case 'improve':
      return (
        <ul className="space-y-2">
          {block.items.map((it) => (
            <li key={it.id} className="rounded-lg border border-border bg-white p-3">
              <p className="text-xs font-semibold text-fg">{FIELD_LABEL[it.field]}</p>
              <p className="mt-0.5 text-xs text-fg-muted">{it.reason}</p>
              <p className="mt-2 rounded bg-danger-50/60 px-2 py-1 text-xs text-fg-muted line-through decoration-danger-300">{it.before}</p>
              <p className="mt-1 rounded bg-success-50 px-2 py-1 text-xs text-fg">{it.after}</p>
              <div className="mt-2">{applied(it.id) ? <AppliedTag /> : <Button size="sm" variant="secondary" icon="check" onClick={() => b.applyImprovement(message.id, it)}>Apply</Button>}</div>
            </li>
          ))}
        </ul>
      )
    case 'alternatives':
      return (
        <div className="space-y-2">
          {block.items.map((a) => (
            <AlternativeCard key={a.id} alt={a} applied={applied(a.id)} onUse={() => b.adoptAlternative(message.id, a)} />
          ))}
        </div>
      )
    case 'assumptions':
      return (
        <ul className="space-y-2">
          {block.items.map((a) => (
            <li key={a.id} className="rounded-lg border border-border bg-white p-3 text-xs">
              <p className="font-semibold text-fg">{a.assumption}</p>
              <p className="mt-1 text-fg-secondary">
                <span className="font-medium text-ai-700">Challenge: </span>
                {a.challenge}
              </p>
              <p className="mt-1 text-fg-muted">
                <span className="font-medium">Evidence: </span>
                {a.evidence}
              </p>
              <p className="mt-1 text-fg-muted">
                <span className="font-medium">How to test: </span>
                {a.test}
              </p>
              <div className="mt-2">{applied(a.id) ? <AppliedTag>Added to considerations</AppliedTag> : <Button size="sm" variant="secondary" icon="plus" onClick={() => b.addAssumption(message.id, a)}>Add to considerations</Button>}</div>
            </li>
          ))}
        </ul>
      )
    case 'impact':
      return (
        <div className="space-y-2">
          <ImpactCard e={block.estimate} />
          {applied('impact') ? <AppliedTag>Saved to the idea</AppliedTag> : <Button size="sm" variant="primary" icon="check" onClick={() => b.saveImpact(message.id, block.estimate)}>Save estimate to idea</Button>}
        </div>
      )
    case 'summary':
      return <SummaryBlock text={block.text} applied={applied('summary')} onSave={(t) => b.saveSummary(message.id, t)} />
    case 'similar':
      return (
        <div className="space-y-2">
          {block.items.map((s) => (
            <div key={s.id} className="rounded-lg border border-border bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/ideas/${s.id}`} target="_blank" className="text-sm font-semibold text-fg hover:text-primary-700 hover:underline">
                  {s.title}
                </Link>
                <Badge tone={s.similarity >= 0.8 ? 'warning' : 'neutral'} size="sm">
                  {Math.round(s.similarity * 100)}% match
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-fg-muted">
                {s.id} · {IDEA_STATUS_LABEL[s.status]} · {s.note}
              </p>
              <div className="mt-2">{applied(s.id) || b.idea.linkedIdeas.includes(s.id) ? <AppliedTag>Linked as related</AppliedTag> : <Button size="sm" variant="ghost" icon="link" onClick={() => b.linkSimilar(message.id, s.id)}>Link as related</Button>}</div>
            </div>
          ))}
          {block.items.length > 0 && (
            <div>{applied('different') || b.idea.duplicateReviewed ? <AppliedTag>You confirmed your idea is different</AppliedTag> : <Button size="sm" variant="secondary" onClick={() => b.markDifferent(message.id)}>My idea is different</Button>}</div>
          )}
          {block.knowledge.length > 0 && (
            <div className="rounded-lg border border-border bg-white p-3">
              <p className="mb-1 text-xs font-semibold text-fg">From the Knowledge Hub</p>
              <ul className="space-y-1">
                {block.knowledge.map((k) => (
                  <li key={k.id} className="flex items-center gap-1.5 text-xs text-fg-secondary">
                    <Icon name="book" size={12} className="text-fg-subtle" />
                    <Link to={`/knowledge/${k.id}`} target="_blank" rel="noopener" className="text-link hover:underline">
                      {k.title}
                    </Link>{' '}
                    <span className="text-fg-subtle">· {k.kind}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )
  }
}

export function AiAvatar() {
  return (
    <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-ai-50 ring-1 ring-ai-200">
      <AiSparkle size={14} />
    </span>
  )
}
