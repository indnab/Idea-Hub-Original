import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AiSparkle } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Progressive, Reveal } from '../../../components/layout/Progressive'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Button, IconButton } from '../../../components/ui/Button'
import { Checkbox, Segmented } from '../../../components/ui/Choice'
import { Alert } from '../../../components/ui/Feedback'
import { Field, Input, Select, Textarea } from '../../../components/ui/Input'
import { formatDate } from '../../../domain/dates'
import { FIELD_LABEL, IDEA_FIELDS, INNOVATION_CATEGORIES, type Contributor, type IdeaField, type InnovationCategory } from '../../../domain/idea'
import type { FunctionId } from '../../../domain/types'
import { cx } from '../../../lib/cx'
import { FUNCTIONS, FUNCTION_NAME, PEOPLE } from '../../../mock/catalog'
import { ACTION_LABEL, type ActionId } from '../../../services/ai/ideaAssistant'
import { mostSimilar } from '../../../services/ai/similarity'
import { OriginTag } from '../ideaUi'
import { ImpactCard } from './ChatBlocks'
import type { IdeaBuilderState } from './useIdeaBuilder'

export interface StepProps {
  b: IdeaBuilderState
  goTo: (step: number, anchor?: string) => void
  /** Phones: show the assistant panel. */
  showAssistant: () => void
}

function preview(b: IdeaBuilderState, f: IdeaField): string {
  const v = b.idea[f]
  if (f === 'fn') return b.idea.fn ? FUNCTION_NAME[b.idea.fn] : ''
  if (f === 'metrics') return b.idea.metrics.map((m) => `${m.name}: ${m.target}`).join(' · ')
  if (Array.isArray(v)) return (v as string[]).join(' · ')
  return String(v ?? '')
}

/* ---------- 1. AI Conversation: live draft ---------- */
export function StepConversation({ b, goTo, showAssistant }: StepProps) {
  return (
    <div>
      <Alert tone="ai" title="Talk it through with the assistant" className="mb-4">
        Answer in your own words. The assistant asks follow-up questions and drafts each field below as you go. You can edit everything in Idea Details.
        <div className="mt-2 lg:hidden">
          <Button size="sm" variant="ai" onClick={showAssistant}>
            Open the assistant
          </Button>
        </div>
      </Alert>
      <ol className="space-y-2">
        {IDEA_FIELDS.map((f, i) => {
          const text = preview(b, f)
          const isNew = b.recent.includes(f)
          return (
            <li
              key={f}
              className={cx(
                'flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-700',
                isNew ? 'border-ai-300 bg-ai-25' : text ? 'border-border bg-white' : 'border-dashed border-border-strong bg-gray-25',
              )}
            >
              <span className={cx('mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-2xs font-semibold', text ? 'bg-success-50 text-success-700' : 'bg-gray-100 text-fg-subtle')}>
                {text ? <Icon name="check" size={12} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-fg">{FIELD_LABEL[f]}</span>
                  <OriginTag origin={b.idea.origin[f]} />
                  {isNew && <span className="text-2xs font-semibold text-ai-700">Just updated</span>}
                </div>
                <p className={cx('mt-0.5 line-clamp-2 text-xs', text ? 'text-fg-secondary' : 'text-fg-subtle italic')}>{text || 'The assistant will draft this as you talk.'}</p>
              </div>
              {text && (
                <button type="button" onClick={() => goTo(2, `field-${f}`)} className="shrink-0 text-xs font-medium text-link hover:underline">
                  Edit
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/* ---------- 2. Idea Details: edit every field ---------- */
function FieldBlock({ id, field, b, children, hint }: { id?: string; field: IdeaField; b: IdeaBuilderState; children: ReactNode; hint?: string }) {
  return (
    <div id={id ?? `field-${field}`} className={cx('scroll-mt-28 rounded-lg transition-colors duration-700', b.recent.includes(field) && 'bg-ai-25 ring-4 ring-ai-25')}>
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-fg-secondary">{FIELD_LABEL[field]}</span>
        <OriginTag origin={b.idea.origin[field]} />
      </div>
      {children}
      {hint && <p className="mt-1 text-xs text-fg-muted">{hint}</p>}
    </div>
  )
}

function ListEditor({ items: stored, onChange, placeholder, label, max = 8 }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; label: string; max?: number }) {
  // An empty list shows one blank row so the cursor has somewhere to land.
  const items = stored.length ? stored : ['']
  return (
    <div>
      <ul className="space-y-2">
        {items.map((v, i) => (
          <li key={i} className="flex items-center gap-2">
            <Input aria-label={`${label} ${i + 1}`} value={v} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} className="flex-1" />
            <IconButton icon="trash" size="sm" label={`Remove ${label.toLowerCase()} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} />
          </li>
        ))}
      </ul>
      <Button size="sm" variant="ghost" icon="plus" className="mt-1.5" disabled={items.length >= max} onClick={() => onChange([...items, ''])}>
        Add {placeholder}
      </Button>
    </div>
  )
}

export function StepDetails({ b }: StepProps) {
  const { idea, update } = b
  const filled = (xs: string[]) => xs.some((x) => x.trim() !== '')
  const metricRows = idea.metrics.length ? idea.metrics : [{ id: '', name: '', target: '' }]
  const setMetric = (id: string, patch: Partial<{ name: string; target: string }>) =>
    id === '' ? [{ id: `mm-${Date.now().toString(36)}`, name: '', target: '', ...patch }] : idea.metrics.map((x) => (x.id === id ? { ...x, ...patch } : x))
  return (
    <Progressive className="space-y-6">
      <Reveal complete={idea.title.trim() !== ''}>
      <FieldBlock field="title" b={b}>
        <Input aria-label="Idea title" maxLength={120} value={idea.title} onChange={(e) => update({ title: e.target.value })} placeholder="A short, specific title" />
        <p className="mt-1 text-right text-2xs text-fg-subtle tabular">{idea.title.length} / 120</p>
      </FieldBlock>
      </Reveal>
      <Reveal complete={idea.problem.trim() !== ''}>
      <FieldBlock field="problem" b={b} hint="What is happening today, where, and how big is it?">
        <Textarea aria-label="Problem statement" rows={4} value={idea.problem} onChange={(e) => update({ problem: e.target.value })} />
      </FieldBlock>
      </Reveal>
      <Reveal complete={filled(idea.challenges)} optional>
      <FieldBlock field="challenges" b={b}>
        <ListEditor label="Challenge" placeholder="challenge" items={idea.challenges} onChange={(challenges) => update({ challenges })} />
      </FieldBlock>
      </Reveal>
      <Reveal complete={idea.rootCause.trim() !== ''} optional>
      <FieldBlock field="rootCause" b={b} hint="Why does the problem happen? Evaluators look for this.">
        <Textarea aria-label="Root cause" rows={2} value={idea.rootCause} onChange={(e) => update({ rootCause: e.target.value })} />
      </FieldBlock>
      </Reveal>
      <Reveal complete={idea.solution.trim() !== ''}>
      <FieldBlock field="solution" b={b} hint="What would you do, where would you start, and who would own it?">
        <Textarea aria-label="Proposed solution" rows={5} value={idea.solution} onChange={(e) => update({ solution: e.target.value })} />
      </FieldBlock>
      </Reveal>
      <Reveal complete={filled(idea.benefits)}>
      <FieldBlock field="benefits" b={b}>
        <ListEditor label="Benefit" placeholder="benefit" items={idea.benefits} onChange={(benefits) => update({ benefits })} />
      </FieldBlock>
      </Reveal>
            <Reveal complete={Boolean(idea.fn && idea.category)}>
      <div className="grid gap-6 sm:grid-cols-2">
        <FieldBlock field="fn" b={b}>
          <Select aria-label="Business function" value={idea.fn} placeholder="Choose a function" onChange={(e) => update({ fn: e.target.value as FunctionId })} options={FUNCTIONS.map((f) => ({ value: f.id, label: f.name }))} />
        </FieldBlock>
        <FieldBlock field="category" b={b}>
          <Select aria-label="Innovation category" value={idea.category} placeholder="Choose a category" onChange={(e) => update({ category: e.target.value as InnovationCategory })} options={INNOVATION_CATEGORIES.map((c) => ({ value: c, label: c }))} />
                </FieldBlock>
      </div>
      </Reveal>
      <Reveal complete={idea.metrics.some((m) => m.name.trim() && m.target.trim())} optional>
      <FieldBlock field="metrics" b={b} hint="Give every metric a numeric target.">
        <ul className="space-y-2">
          {metricRows.map((m, i) => (
            <li key={m.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px]">
              <Input aria-label={`Metric ${i + 1} name`} value={m.name} placeholder="Metric" onChange={(e) => update({ metrics: setMetric(m.id, { name: e.target.value }) })} />
              <Input aria-label={`Metric ${i + 1} target`} value={m.target} placeholder="e.g. -8% within 12 months" invalid={Boolean(m.name) && !/\d/.test(m.target)} onChange={(e) => update({ metrics: setMetric(m.id, { target: e.target.value }) })} />
              <IconButton icon="trash" label={`Remove metric ${i + 1}`} onClick={() => update({ metrics: idea.metrics.filter((x) => x.id !== m.id) })} />
            </li>
          ))}
        </ul>
        <Button size="sm" variant="ghost" icon="plus" className="mt-1.5" onClick={() => update({ metrics: [...idea.metrics, ...(idea.metrics.length ? [] : [{ id: `mm-${Date.now().toString(36)}-0`, name: '', target: '' }]), { id: `mm-${Date.now().toString(36)}`, name: '', target: '' }] })}>
          Add metric
        </Button>
      </FieldBlock>
      </Reveal>
      <Reveal complete={filled(idea.considerations)} optional>
      <FieldBlock field="considerations" b={b} hint="Systems, data, people, budget, dependencies and risks.">
        <ListEditor label="Consideration" placeholder="consideration" items={idea.considerations} onChange={(considerations) => update({ considerations })} max={10} />
      </FieldBlock>
      </Reveal>
    </Progressive>
  )
}

/* ---------- 3. Enrich and Analyze ---------- */
const ACTIONS: { id: ActionId; icon: Parameters<typeof Icon>[0]['name']; description: string }[] = [
  { id: 'improve', icon: 'wand', description: 'Find gaps in clarity, numbers, ownership and pilot plan, with before-and-after suggestions.' },
  { id: 'similar', icon: 'search', description: 'Search existing ideas and the Knowledge Hub for overlaps and lessons.' },
  { id: 'alternatives', icon: 'layers', description: 'Explore other ways to solve the same problem, with pros, cons and savings.' },
  { id: 'assumptions', icon: 'alertTriangle', description: 'A devil’s-advocate review of what must be true, with tests to check.' },
  { id: 'impact', icon: 'rupee', description: 'Estimate annual value, one-off cost and payback from your figures and benchmarks.' },
  { id: 'summary', icon: 'fileText', description: 'Write a one-page pitch for reviewers and decision makers.' },
]

export function StepEnrich({ b, showAssistant }: StepProps) {
  const { idea } = b
  const linked = idea.linkedIdeas.map((id) => b.all.find((i) => i.id === id)).filter(Boolean)
  const similar = mostSimilar(idea, b.all, 1)[0]
  return (
    <div className="space-y-6">
      {!idea.problem && <Alert tone="info">Describe your problem in the conversation first; the AI actions work on your idea’s content.</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        {ACTIONS.map((a) => {
          const ran = b.lastAction[a.id]
          return (
            <div key={a.id} className="flex flex-col rounded-xl border border-border p-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-ai-50 text-ai-600">
                  <Icon name={a.icon} size={16} />
                </span>
                <h3 className="text-sm font-semibold">{ACTION_LABEL[a.id]}</h3>
              </div>
              <p className="mt-2 flex-1 text-xs text-fg-muted">{a.description}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Button
                  size="sm"
                  variant="ai-soft"
                  icon={null}
                  disabled={!idea.problem || Boolean(b.thinking)}
                  onClick={() => {
                    b.runAiAction(a.id)
                    showAssistant()
                  }}
                >
                  {ran ? 'Run again' : 'Run'}
                </Button>
                {ran && <span className="text-2xs text-fg-muted">Result in the assistant</span>}
              </div>
            </div>
          )
        })}
      </div>

      <section className="rounded-xl border border-border p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Business impact {idea.impact && <Badge tone="ai" size="sm">AI estimate</Badge>}
        </h3>
        {idea.impact ? (
          <div className="mt-3">
            <ImpactCard e={idea.impact} />
          </div>
        ) : (
          <p className="mt-1 text-sm text-fg-muted">Not estimated yet. Run “Estimate Business Impact” and save the result.</p>
        )}
      </section>

      <section className="rounded-xl border border-border p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Executive summary {idea.executiveSummary && <Badge tone="ai" size="sm">AI-drafted</Badge>}
        </h3>
        {idea.executiveSummary !== undefined ? (
          <Textarea aria-label="Executive summary" className="mt-3 text-xs leading-relaxed" rows={10} value={idea.executiveSummary} onChange={(e) => b.setIdea((i) => ({ ...i, executiveSummary: e.target.value }))} />
        ) : (
          <p className="mt-1 text-sm text-fg-muted">No summary yet. Run “Generate Executive Summary” and save it.</p>
        )}
      </section>

      <section className="rounded-xl border border-border p-4">
        <h3 className="text-sm font-semibold">Related ideas</h3>
        {linked.length ? (
          <ul className="mt-2 space-y-1.5">
            {linked.map((l) => (
              <li key={l!.id} className="flex items-center justify-between gap-2 text-sm">
                <Link to={`/ideas/${l!.id}`} className="text-link hover:underline">
                  {l!.id} · {l!.title}
                </Link>
                <IconButton icon="x" size="sm" label={`Unlink ${l!.title}`} onClick={() => b.setIdea((i) => ({ ...i, linkedIdeas: i.linkedIdeas.filter((x) => x !== l!.id) }))} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-fg-muted">{similar ? `Closest existing idea: “${similar.idea.title}” (${Math.round(similar.score * 100)}% match). Run “Research Similar Ideas” to review it.` : 'None linked.'}</p>
        )}
      </section>
    </div>
  )
}

/* ---------- 4. Collaborate ---------- */
export function StepCollaborate({ b }: StepProps) {
  const { idea } = b
  const [person, setPerson] = useState('')
  const [permission, setPermission] = useState<Contributor['permission']>('Comment')
  const available = PEOPLE.filter((p) => !idea.contributors.some((c) => c.name === p.name))
  const add = () => {
    const p = PEOPLE.find((x) => x.id === person)
    if (!p) return
    b.update({ contributors: [...idea.contributors, { name: p.name, title: p.title, permission }] })
    setPerson('')
  }
  const suggested = PEOPLE.filter((p) => idea.fn && p.fn === idea.fn && !idea.contributors.some((c) => c.name === p.name)).slice(0, 3)
  return (
    <div className="space-y-6">
      <p className="text-sm text-fg-muted">Invite colleagues to co-develop the idea. They are notified when you save, can comment or edit, and are credited as contributors. You remain the author. Up to 10 contributors.</p>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Select aria-label="Person to invite" value={person} placeholder="Choose a colleague…" onChange={(e) => setPerson(e.target.value)} options={available.map((p) => ({ value: p.id, label: `${p.name} – ${p.title}` }))} />
        <Segmented ariaLabel="Permission" value={permission} onChange={setPermission} options={[{ value: 'Comment', label: 'Can comment' }, { value: 'Edit', label: 'Can edit' }]} />
        <Button variant="primary" icon="plus" disabled={!person || idea.contributors.length >= 10} onClick={add}>
          Invite
        </Button>
      </div>
      {suggested.length > 0 && (
        <div className="ih-ai-surface p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ai-800">
            <AiSparkle size={12} /> Suggested contributors from {FUNCTION_NAME[idea.fn as FunctionId]}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggested.map((p) => (
              <button key={p.id} type="button" onClick={() => b.update({ contributors: [...idea.contributors, { name: p.name, title: p.title, permission: 'Comment' }] })} className="inline-flex items-center gap-1.5 rounded-full border border-ai-200 bg-white px-2.5 py-1 text-xs text-fg-secondary hover:border-ai-400">
                <Icon name="plus" size={12} /> {p.name} · {p.speciality}
              </button>
            ))}
          </div>
        </div>
      )}
      {idea.contributors.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-fg-muted">No contributors yet. Collaboration is optional; you can also invite people after submitting, in the Collaboration Studio.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {idea.contributors.map((c) => (
            <li key={c.name} className="flex items-center gap-3 px-3 py-2.5">
              <Avatar name={c.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs text-fg-muted">{c.title}</p>
              </div>
              <Select
                size="sm"
                aria-label={`${c.name} permission`}
                value={c.permission}
                className="w-32"
                onChange={(e) => b.update({ contributors: idea.contributors.map((x) => (x.name === c.name ? { ...x, permission: e.target.value as Contributor['permission'] } : x)) })}
                options={[{ value: 'Comment', label: 'Can comment' }, { value: 'Edit', label: 'Can edit' }]}
              />
              <IconButton icon="x" size="sm" label={`Remove ${c.name}`} onClick={() => b.update({ contributors: idea.contributors.filter((x) => x.name !== c.name) })} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ---------- 5. Review and Submit ---------- */
export function StepReview({ b, goTo }: StepProps) {
  const { idea, checks, score } = b
  const similar = mostSimilar(idea, b.all, 1)[0]
  const aiFields = IDEA_FIELDS.filter((f) => idea.origin[f] === 'ai')
  return (
    <div className="space-y-6">
      <Field label="IdeaHub" required hint="Only live IdeaHubs that are open for submissions are listed.">
        {(p) => (
          <Select
            id={p.id}
            aria-describedby={p.describedBy}
            value={idea.hubId}
            placeholder="Choose an IdeaHub"
            onChange={(e) => b.setIdea((i) => ({ ...i, hubId: e.target.value }))}
            options={b.openHubs.map((h) => ({ value: h.id, label: `${h.title} · closes ${formatDate(h.schedule.submissionEnd)}` }))}
          />
        )}
      </Field>
      {idea.hubId && !b.openHubs.some((h) => h.id === idea.hubId) && <Alert tone="warning" title="This IdeaHub is not open for submissions">{b.hub ? `“${b.hub.title}” closed on ${formatDate(b.hub.closedAt ?? b.hub.schedule.submissionEnd)}.` : ''} Choose another IdeaHub or keep the idea as a draft.</Alert>}

      <section className="rounded-xl border border-border p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Readiness</h3>
          <span className={cx('text-sm font-semibold tabular', score >= 80 ? 'text-success-700' : score >= 60 ? 'text-warning-700' : 'text-danger-700')}>{score}%</span>
        </div>
        {score < 60 && <p className="mt-1 text-xs text-warning-700">Below 60%: you can still submit, but ideas this incomplete rarely get shortlisted.</p>}
        <ul className="mt-3 space-y-2">
          {checks.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 text-sm">
              <Icon name={c.ok ? 'checkCircle' : c.required ? 'alertCircle' : 'alertTriangle'} size={16} className={cx('mt-0.5 shrink-0', c.ok ? 'text-success-600' : c.required ? 'text-danger-600' : 'text-warning-600')} />
              <span className="flex-1">
                <span className={c.ok ? 'text-fg-secondary' : 'text-fg'}>{c.label}</span>
                {c.required && !c.ok && <span className="ml-1 text-xs font-medium text-danger-700">Required</span>}
                {!c.ok && c.detail && <span className="block text-xs text-fg-muted">{c.detail}</span>}
              </span>
              {!c.ok && c.step !== 5 && (
                <button type="button" onClick={() => goTo(c.step)} className="text-xs font-medium text-link hover:underline">
                  Fix
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {similar && similar.score >= 0.5 && (
        <section className="rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold">Duplicate check</h3>
          <p className="mt-1 text-sm text-fg-muted">
            Closest existing idea:{' '}
            <Link to={`/ideas/${similar.idea.id}`} target="_blank" className="text-link hover:underline">
              {similar.idea.title}
            </Link>{' '}
            ({Math.round(similar.score * 100)}% match).
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {idea.duplicateReviewed ? (
              <span className="inline-flex items-center gap-1 text-sm text-success-700">
                <Icon name="check" size={14} /> Reviewed
              </span>
            ) : (
              <>
                <Button size="sm" variant="secondary" onClick={() => b.markDifferent()}>
                  My idea is different
                </Button>
                <Button size="sm" variant="ghost" icon="link" onClick={() => b.setIdea((i) => ({ ...i, linkedIdeas: [...i.linkedIdeas, similar.idea.id], duplicateReviewed: true }))}>
                  Link as related
                </Button>
              </>
            )}
          </div>
        </section>
      )}

      {aiFields.length > 0 || Object.values(idea.origin).some(Boolean) ? (
        <section className="ih-ai-surface p-4">
          <Checkbox
            checked={idea.aiContentReviewed}
            onChange={(e) => b.setIdea((i) => ({ ...i, aiContentReviewed: e.target.checked }))}
            label="I have reviewed the AI-drafted content and it reflects my idea"
            description={aiFields.length ? `Still marked AI-drafted: ${aiFields.map((f) => FIELD_LABEL[f]).join(', ')}. You remain the author; the idea is labelled “AI-assisted”.` : 'All AI-drafted fields have been edited by you.'}
          />
        </section>
      ) : null}
    </div>
  )
}
