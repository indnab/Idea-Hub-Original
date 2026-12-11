import { useState } from 'react'
import { Icon } from '../../../components/icons/Icon'
import { Tag } from '../../../components/ui/Badge'
import { Button, IconButton } from '../../../components/ui/Button'
import { Progressive, Reveal } from '../../../components/layout/Progressive'
import { Checkbox } from '../../../components/ui/Choice'
import { Field, Input, Select, Textarea } from '../../../components/ui/Input'
import { rowId } from '../../../domain/ideahub'
import { isWeakMetric } from '../../../domain/readiness'
import type { FunctionId, ThemeId } from '../../../domain/types'
import { FUNCTIONS, THEMES } from '../../../mock/catalog'
import { CoverImageField } from './CoverImageField'
import { AiSectionFrame } from './AiSectionFrame'
import { hasAiContent } from './progressive'
import type { StepProps } from './stepProps'
const MAX_GOALS = 5
/** Compact layout: fields sit side by side, instructions live in placeholders and tooltips. */
export function StepInformation({ draft, prompt }: StepProps) {
  const { hub, update } = draft
  const revealAll = hasAiContent(hub)
  const [focusInput, setFocusInput] = useState('')
  // An empty list shows one blank row so the cursor has somewhere to land.
  const goalRows = hub.goals.length ? hub.goals : ['']
  const metricRows = hub.metrics.length ? hub.metrics : [{ id: '', name: '', target: '' }]
  const setMetric = (id: string, patch: Partial<{ name: string; target: string }>) =>
    id === '' ? [{ id: rowId('m'), name: '', target: '', ...patch }] : hub.metrics.map((x) => (x.id === id ? { ...x, ...patch } : x))
  const addFocus = () => {
    const v = focusInput.trim()
    if (v && !hub.focusAreas.includes(v)) update({ focusAreas: [...hub.focusAreas, v] })
    setFocusInput('')
  }
  return (
    <Progressive showAll className="grid gap-x-4 gap-y-3 sm:grid-cols-2" revealAll={revealAll}>
      <Reveal wide complete={Boolean(hub.title.trim() && hub.objective.trim())}>
        <AiSectionFrame compact section="objective" title="Title and objective" description="What should this campaign achieve, and for whom?" draft={draft} prompt={prompt}>
          <div className="grid gap-3 sm:grid-cols-5">
            <div className="flex flex-col gap-2 sm:col-span-2">
            <Field label="Campaign title" required counter={`${hub.title.length} / 120`}>
              {(p) => <Input id={p.id} size="sm" aria-describedby={p.describedBy} maxLength={120} value={hub.title} onChange={(e) => update({ title: e.target.value })} placeholder="e.g. Transforming Supply Chain Through AI" />}
            </Field>
            <div className="flex items-end">
              <Checkbox
                checked={Boolean(hub.isIntrapreneurship)}
                onChange={(e) => update({ isIntrapreneurship: e.target.checked })}
                label="Is Intrapreneurship"
                title="Tick this if the IdeaHub is for intrapreneurship ideas."
              />
            </div>
            </div>
            <Field className="sm:col-span-3" label="Objective" required counter={`${hub.objective.length} / 300`}>
              {(p) => (
                <Textarea
                  id={p.id}
                  aria-describedby={p.describedBy}
                  rows={3}
                  className="min-h-0"
                  maxLength={300}
                  value={hub.objective}
                  onChange={(e) => update({ objective: e.target.value })}
                  placeholder="One or two sentences naming the outcome, e.g. reduce logistics cost and improve delivery reliability"
                />
              )}
            </Field>
          </div>
        </AiSectionFrame>
      </Reveal>
      <Reveal wide complete={Boolean(hub.description.trim())}>
        <AiSectionFrame compact section="description" title="Description" description="Context for participants: why now, and what kind of ideas you want." draft={draft} prompt={prompt}>
          <Field label="Description" required counter={`${hub.description.length} / 5,000`}>
            {(p) => (
              <Textarea
                id={p.id}
                aria-describedby={p.describedBy}
                rows={2}
                className="min-h-0"
                maxLength={5000}
                value={hub.description}
                onChange={(e) => update({ description: e.target.value })}
                placeholder="Why now, and what kind of ideas do you want?"
              />
            )}
          </Field>
        </AiSectionFrame>
      </Reveal>
      <Reveal wide complete={Boolean(hub.theme && hub.fn)}>
        <AiSectionFrame compact section="themes" title="Theme and focus areas" draft={draft} prompt={prompt}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Theme" required>
              {(p) => (
                <Select
                  id={p.id}
                  size="sm"
                  value={hub.theme}
                  placeholder="Choose a theme"
                  onChange={(e) => update({ theme: e.target.value as ThemeId })}
                  options={THEMES.map((t) => ({ value: t.id, label: t.name }))}
                />
              )}
            </Field>
            <Field label="Business function" required>
              {(p) => (
                <Select
                  id={p.id}
                  size="sm"
                  value={hub.fn}
                  placeholder="Choose a function"
                  onChange={(e) => update({ fn: e.target.value as FunctionId })}
                  options={FUNCTIONS.map((f) => ({ value: f.id, label: f.name }))}
                />
              )}
            </Field>
            <Field label="Focus areas" optional>
              {(p) => (
                <Input
                  id={p.id}
                  size="sm"
                  aria-describedby={p.describedBy}
                  value={focusInput}
                  onChange={(e) => setFocusInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addFocus()
                    }
                  }}
                  placeholder="Type and press Enter, e.g. Route optimisation"
                  trailing={focusInput.trim() ? <IconButton icon="plus" label="Add focus area" size="sm" onClick={addFocus} /> : undefined}
                />
              )}
            </Field>
          </div>
          {hub.focusAreas.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {hub.focusAreas.map((f) => (
                <Tag key={f} onRemove={() => update({ focusAreas: hub.focusAreas.filter((x) => x !== f) })}>
                  {f}
                </Tag>
              ))}
            </div>
          )}
        </AiSectionFrame>
      </Reveal>
      <Reveal complete={hub.goals.some((g) => g.trim() !== '')}>
        <AiSectionFrame compact section="goals" title="Goals" description={`1–${MAX_GOALS} goals. Three keeps a campaign focused.`} draft={draft} prompt={prompt}>
          <ul className="space-y-1.5">
            {goalRows.map((g, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <Icon name="target" size={14} className="shrink-0 text-primary-600" />
                <Input
                  size="sm"
                  aria-label={`Goal ${i + 1}`}
                  placeholder={`Goal ${i + 1}`}
                  value={g}
                  onChange={(e) => update({ goals: goalRows.map((x, j) => (j === i ? e.target.value : x)) })}
                  className="flex-1"
                />
                <IconButton icon="trash" label={`Remove goal ${i + 1}`} size="sm" onClick={() => update({ goals: goalRows.filter((_, j) => j !== i) })} />
              </li>
            ))}
          </ul>
          <Button size="sm" variant="ghost" icon="plus" className="mt-1" disabled={goalRows.length >= MAX_GOALS} onClick={() => update({ goals: [...goalRows, ''] })}>
            Add goal
          </Button>
        </AiSectionFrame>
      </Reveal>
      <Reveal complete={hub.metrics.length > 0 && hub.metrics.every((m) => m.name.trim() && m.target.trim())}>
        <AiSectionFrame compact section="metrics" title="Success metrics" description="How you'll know the campaign worked. Give every metric a numeric target." draft={draft} prompt={prompt}>
          <ul className="space-y-1.5">
            {metricRows.map((m, i) => {
              const weak = isWeakMetric(m)
              return (
                <li key={m.id || 'new'}>
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] items-center gap-1.5">
                    <Input size="sm" aria-label={`Metric ${i + 1} name`} placeholder="Metric" value={m.name} onChange={(e) => update({ metrics: setMetric(m.id, { name: e.target.value }) })} />
                    <Input
                      size="sm"
                      aria-label={`Metric ${i + 1} target`}
                      placeholder="Target, e.g. -8% in 12 months"
                      invalid={Boolean(weak) && Boolean(m.name)}
                      value={m.target}
                      onChange={(e) => update({ metrics: setMetric(m.id, { target: e.target.value }) })}
                    />
                    <IconButton icon="trash" label={`Remove metric ${i + 1}`} size="sm" onClick={() => update({ metrics: hub.metrics.filter((x) => x.id !== m.id) })} />
                  </div>
                  {weak && (m.name || m.target) && (
                    <p className="mt-0.5 flex items-center gap-1 text-2xs text-warning-700">
                      <Icon name="alertTriangle" size={11} /> Weak metric: {weak}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <Button size="sm" variant="ghost" icon="plus" className="mt-1" onClick={() => update({ metrics: [...(hub.metrics.length ? hub.metrics : [{ id: rowId('m'), name: '', target: '' }]), { id: rowId('m'), name: '', target: '' }] })}>
            Add metric
          </Button>
        </AiSectionFrame>
      </Reveal>
      <Reveal wide complete={Boolean(hub.coverImage)} optional>
        <CoverImageField hub={hub} update={update} />
      </Reveal>
    </Progressive>
  )
}
