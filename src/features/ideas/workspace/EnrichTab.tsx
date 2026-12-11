import { useState } from 'react'
import { AiBadge, AiSparkle, AiThinking } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Alert } from '../../../components/ui/Feedback'
import { toast } from '../../../components/ui/toastStore'
import { daysAgo } from '../../../domain/dates'
import { cx } from '../../../lib/cx'
import { ACTION_LABEL, type ActionId } from '../../../services/ai/ideaAssistant'
import { brainstorm, devilsAdvocate, type Brainstorm, type DevilsAdvocate, type Perspective, type Severity } from '../../../services/ai/ideaCritique'
import { ChatBlockView } from '../builder/ChatBlocks'
import type { IdeaWorkspaceState } from './useIdeaWorkspace'

const ACTIONS: { id: ActionId; icon: Parameters<typeof Icon>[0]['name']; description: string }[] = [
  { id: 'improve', icon: 'wand', description: 'Before-and-after fixes for clarity, numbers, ownership and the pilot plan.' },
  { id: 'similar', icon: 'search', description: 'Overlapping ideas and relevant Knowledge Hub items.' },
  { id: 'alternatives', icon: 'layers', description: 'Other ways to solve the same problem, with pros, cons and savings.' },
  { id: 'assumptions', icon: 'alertTriangle', description: 'What must be true for the idea to work, and how to test it.' },
  { id: 'impact', icon: 'rupee', description: 'Annual value, one-off cost and payback from your figures.' },
  { id: 'summary', icon: 'fileText', description: 'A one-page pitch for evaluators and decision makers.' },
]

const PERSPECTIVES: Perspective[] = ['Finance', 'Technology', 'Operations', 'Customer', 'Risk']
const PERSPECTIVE_ICON: Record<Perspective, Parameters<typeof Icon>[0]['name']> = { Finance: 'rupee', Technology: 'cpu', Operations: 'wrench', Customer: 'heart', Risk: 'shield' }
const SEVERITY_TONE: Record<Severity, 'danger' | 'warning' | 'neutral'> = { High: 'danger', Medium: 'warning', Low: 'neutral' }

function PrototypeNote() {
  return (
    <p className="mt-1 text-2xs text-fg-subtle">
      Simulated AI (prototype): reasoning is rule-based over this idea and the knowledge base. A production system would use a language model.
    </p>
  )
}

/* ---------- Brainstorming Facilitator ---------- */
function BrainstormView({ b, w, onClose }: { b: Brainstorm; w: IdeaWorkspaceState; onClose: () => void }) {
  const [done, setDone] = useState<string[]>([])
  const mark = (id: string) => setDone((d) => [...d, id])
  return (
    <section className="ih-ai-surface p-4 sm:p-5" aria-label="AI Brainstorming Facilitator">
      <div className="flex items-start justify-between gap-3">
        <div>
          <AiBadge>Brainstorming Facilitator</AiBadge>
          <p className="mt-2 text-sm text-fg-secondary">{b.framing}</p>
        </div>
        <Button size="sm" variant="ghost" icon="x" onClick={onClose}>
          Close
        </Button>
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold">Alternative approaches</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {b.approaches.map((a) => (
          <div key={a.id} className="flex flex-col rounded-lg border border-border bg-white p-3">
            <div className="flex items-center gap-2">
              <Badge tone="ai" size="sm">
                {a.technique}
              </Badge>
              <p className="text-sm font-semibold">{a.title}</p>
            </div>
            <p className="mt-1 text-xs text-ai-800 italic">{a.prompt}</p>
            <p className="mt-1 flex-1 text-xs text-fg-secondary">{a.idea}</p>
            {w.discuss && (
              <div className="mt-2 flex flex-wrap gap-2">
                {done.includes(a.id) ? (
                  <span className="inline-flex items-center gap-1 text-xs text-success-700">
                    <Icon name="check" size={12} /> Posted to the discussion
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="message"
                    onClick={() => {
                      w.addComment(`Brainstorm (${a.technique}): ${a.title}. ${a.idea}`, undefined, 'facilitator', 'AI Brainstorming Facilitator')
                      mark(a.id)
                      toast('Posted to Collaboration as an AI discussion point.', 'ai')
                    }}
                  >
                    Discuss with team
                  </Button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold">Opportunities to improve the idea</h3>
      <ul className="space-y-2">
        {b.opportunities.map((o) => (
          <li key={o.id} className="flex flex-col gap-2 rounded-lg border border-border bg-white p-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{o.title}</p>
              <p className="text-xs text-fg-muted">{o.why}</p>
              {o.improvement && <p className="mt-1 rounded bg-success-50 px-2 py-1 text-xs text-fg">{o.improvement.after}</p>}
            </div>
            {done.includes(o.id) ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-success-700">
                <Icon name="check" size={12} /> Done
              </span>
            ) : o.improvement && w.canEdit ? (
              <Button
                size="sm"
                variant="secondary"
                icon="check"
                onClick={() => {
                  w.applyFieldChange(o.improvement!, 'Brainstorming Facilitator')
                  mark(o.id)
                  toast('Applied. A new version was saved.', 'success')
                }}
              >
                Apply
              </Button>
            ) : w.discuss ? (
              <Button
                size="sm"
                variant="secondary"
                icon="plus"
                onClick={() => {
                  w.addAction({ title: o.title, owner: w.idea!.author, due: daysAgo(-7), source: 'Brainstorming Facilitator' })
                  mark(o.id)
                }}
              >
                Create action
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      <h3 className="mt-5 mb-2 text-sm font-semibold">Questions to explore together</h3>
      <div className="flex flex-wrap gap-2">
        {b.questions.map((q) => (
          <button
            key={q}
            type="button"
            disabled={!w.discuss || done.includes(q)}
            onClick={() => {
              w.addComment(q, undefined, 'facilitator', 'AI Brainstorming Facilitator')
              mark(q)
              toast('Question posted to the discussion.', 'ai')
            }}
            className="rounded-full border border-ai-200 bg-white px-3 py-1.5 text-xs text-ai-800 hover:border-ai-400 disabled:opacity-50"
          >
            {done.includes(q) ? '✓ ' : ''}
            {q}
          </button>
        ))}
      </div>
      <PrototypeNote />
    </section>
  )
}

/* ---------- Devil's Advocate ---------- */
function DevilsAdvocateView({ d, w, onClose }: { d: DevilsAdvocate; w: IdeaWorkspaceState; onClose: () => void }) {
  const [filter, setFilter] = useState<Perspective | 'All'>('All')
  const [done, setDone] = useState<string[]>([])
  const list = d.challenges.filter((c) => filter === 'All' || c.perspective === filter)
  return (
    <section className="rounded-xl border border-ai-200 bg-white p-4 shadow-[var(--shadow-ai)] sm:p-5" aria-label="AI Devil's Advocate">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <AiBadge>Devil's Advocate</AiBadge>
          <p className="mt-2 text-sm text-fg-secondary">{d.verdict}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <p className={cx('text-2xl font-semibold tabular', d.resilience >= 70 ? 'text-success-700' : d.resilience >= 45 ? 'text-warning-700' : 'text-danger-700')}>{d.resilience}</p>
            <p className="text-2xs text-fg-muted">resilience / 100</p>
          </div>
          <Button size="sm" variant="ghost" icon="x" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      <div role="tablist" aria-label="Perspective" className="ih-no-scrollbar mt-4 flex gap-1.5 overflow-x-auto">
        {(['All', ...PERSPECTIVES] as const).map((p) => {
          const n = p === 'All' ? d.challenges.length : d.challenges.filter((c) => c.perspective === p).length
          const high = p !== 'All' && d.challenges.some((c) => c.perspective === p && c.severity === 'High')
          return (
            <button key={p} role="tab" aria-selected={filter === p} type="button" onClick={() => setFilter(p)} className={cx('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium', filter === p ? 'border-ai-400 bg-ai-50 text-ai-800' : 'border-border text-fg-secondary hover:border-ai-200')}>
              {p !== 'All' && <Icon name={PERSPECTIVE_ICON[p]} size={12} />}
              {p} <span className="tabular text-fg-muted">{n}</span>
              {high && <span className="size-1.5 rounded-full bg-danger-500" aria-label="has a high-severity challenge" />}
            </button>
          )
        })}
      </div>

      <ul className="mt-3 space-y-2">
        {list.map((c) => (
          <li key={c.id} className="rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-fg-secondary">
                <Icon name={PERSPECTIVE_ICON[c.perspective]} size={13} className="text-ai-600" /> {c.perspective}
              </span>
              <Badge tone={SEVERITY_TONE[c.severity]} size="sm" dot>
                {c.severity}
              </Badge>
            </div>
            <p className="mt-1 text-sm font-medium text-fg">{c.challenge}</p>
            <p className="mt-0.5 text-xs text-fg-muted">{c.why}</p>
            <p className="mt-1 text-xs text-fg-secondary">
              <span className="font-medium text-success-700">Mitigation: </span>
              {c.mitigation}
            </p>
            {w.discuss && (
              <div className="mt-2 flex flex-wrap gap-2">
                {done.includes(`${c.id}-a`) ? (
                  <span className="inline-flex items-center gap-1 text-xs text-success-700">
                    <Icon name="check" size={12} /> Action created
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="plus"
                    onClick={() => {
                      w.addAction({ title: c.mitigation.replace(/\.$/, ''), owner: w.idea!.author, due: daysAgo(-7), source: `Devil's Advocate · ${c.perspective}` })
                      setDone((x) => [...x, `${c.id}-a`])
                      toast('Action item created in Collaboration.', 'success')
                    }}
                  >
                    Create action item
                  </Button>
                )}
                {done.includes(`${c.id}-d`) ? (
                  <span className="inline-flex items-center gap-1 text-xs text-success-700">
                    <Icon name="check" size={12} /> Posted
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="message"
                    onClick={() => {
                      w.addComment(`${c.perspective} challenge: ${c.challenge} ${c.why}`, undefined, 'devils-advocate', "AI Devil's Advocate")
                      setDone((x) => [...x, `${c.id}-d`])
                    }}
                  >
                    Discuss
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <PrototypeNote />
    </section>
  )
}

export function EnrichTab({ w }: { w: IdeaWorkspaceState }) {
  const idea = w.idea!
  const [persona, setPersona] = useState<{ kind: 'brainstorm'; data: Brainstorm } | { kind: 'devil'; data: DevilsAdvocate } | null>(null)
  const [thinking, setThinking] = useState<'brainstorm' | 'devil' | null>(null)
  const runPersona = (kind: 'brainstorm' | 'devil') => {
    setThinking(kind)
    setPersona(null)
    window.setTimeout(() => {
      setPersona(kind === 'brainstorm' ? { kind, data: brainstorm(idea, w.all) } : { kind, data: devilsAdvocate(idea) })
      setThinking(null)
    }, 1100)
  }
  const results = [...w.results].reverse()

  return (
    <div className="space-y-[var(--layout-gap)]">
      {!w.canEdit && (
        <Alert tone="info" title="View only">
          {['Draft', 'Submitted', 'MoreInfoRequested'].includes(idea.status) ? 'Only the author and contributors with edit access can apply AI suggestions.' : 'The idea is past shortlisting, so its content is locked. You can still run the AI to prepare for evaluation, and post points to the discussion.'}
        </Alert>
      )}

      {/* Two AI collaborators */}
      <div className="grid gap-[var(--layout-gap)] md:grid-cols-2">
        {[
          { kind: 'brainstorm' as const, title: 'AI Brainstorming Facilitator', icon: 'sparkles' as const, text: 'Generates alternative approaches (substitute, combine, adapt, eliminate, reverse) and opportunities to strengthen the idea.', cta: 'Start a brainstorm' },
          { kind: 'devil' as const, title: "AI Devil's Advocate", icon: 'alertTriangle' as const, text: 'Challenges the idea from finance, technology, operations, customer and risk perspectives, with mitigations.', cta: 'Challenge my idea' },
        ].map((p) => (
          <div key={p.kind} className="ih-ai-surface flex flex-col p-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-white text-ai-600 ring-1 ring-ai-200">
                <Icon name={p.icon} size={18} />
              </span>
              <h3 className="text-sm font-semibold">{p.title}</h3>
            </div>
            <p className="mt-2 flex-1 text-xs text-fg-muted">{p.text}</p>
            <Button variant="ai" className="mt-3 self-start" loading={thinking === p.kind} disabled={Boolean(thinking) || Boolean(w.running)} onClick={() => runPersona(p.kind)}>
              {p.cta}
            </Button>
          </div>
        ))}
      </div>

      {thinking && (
        <div className="ih-ai-surface flex items-center gap-3 p-4">
          <AiThinking label={thinking === 'brainstorm' ? 'Facilitating a brainstorm' : 'Building the counter-arguments'} />
          <span className="text-sm text-ai-800">{thinking === 'brainstorm' ? 'Exploring different angles on your idea…' : 'Looking for weaknesses from five perspectives…'}</span>
        </div>
      )}
      {persona?.kind === 'brainstorm' && <BrainstormView b={persona.data} w={w} onClose={() => setPersona(null)} />}
      {persona?.kind === 'devil' && <DevilsAdvocateView d={persona.data} w={w} onClose={() => setPersona(null)} />}

      {/* Six enrichment actions */}
      <section>
        <h3 className="mb-3 text-sm font-semibold">AI enrichment</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              disabled={Boolean(w.running) || Boolean(thinking)}
              onClick={() => w.runAi(a.id)}
              className="group flex items-start gap-3 rounded-xl border border-border bg-white p-4 text-left transition-colors hover:border-ai-300 hover:bg-ai-25 disabled:opacity-50"
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-ai-50 text-ai-600">
                <Icon name={a.icon} size={16} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-fg group-hover:text-ai-800">{ACTION_LABEL[a.id]}</span>
                <span className="mt-0.5 block text-xs text-fg-muted">{a.description}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {w.running && (
        <div className="ih-ai-surface flex items-center gap-3 p-4">
          <AiThinking label={`Running ${w.running}`} />
          <span className="text-sm text-ai-800">{w.running}…</span>
        </div>
      )}

      {results.length > 0 && (
        <section aria-label="AI results" className="space-y-3">
          <h3 className="text-sm font-semibold">Results from this session</h3>
          {results.map((m) => (
            <div key={m.id} className="ih-ai-surface p-4">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-ai-800">
                <AiSparkle size={13} /> {m.action}
              </p>
              <div className="space-y-2 text-sm text-fg-secondary">
                {m.blocks.map((block, i) => (
                  <ChatBlockView key={i} block={block} message={m} b={w.handlers} />
                ))}
              </div>
            </div>
          ))}
          <PrototypeNote />
        </section>
      )}
    </div>
  )
}
