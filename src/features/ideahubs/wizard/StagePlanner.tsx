import { useState } from 'react'
import { Button, IconButton } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Choice'
import { Input, Select } from '../../../components/ui/Input'
import { Tabs } from '../../../components/ui/Tabs'
import { rowId } from '../../../domain/ideahub'
import type { EvalStage, IdeaHub, StageParameter } from '../../../domain/types'
import { cx } from '../../../lib/cx'
import { PEOPLE, PERSON_BY_ID } from '../../../mock/catalog'

const TH = 'whitespace-nowrap border-b border-border bg-gray-50 px-3 py-2 text-left text-xs font-semibold text-fg-secondary'
const TD = 'border-b border-border px-3 py-2 text-sm align-middle'
const SCALES = ['1-5', '1-10', 'Yes/No'].map((s) => ({ value: s, label: s }))
const num = (v: string) => (v === '' ? NaN : Number(v))
const sum = (xs: number[]) => xs.reduce((n, x) => n + (Number.isFinite(x) ? x : 0), 0)

function Total({ label, value }: { label: string; value: number }) {
  return (
    <tr>
      <td className={cx(TD, 'font-medium')} colSpan={2}>{label}</td>
      <td className={cx(TD, 'font-semibold tabular', value === 100 ? 'text-success-700' : 'text-danger-700')} aria-live="polite" colSpan={2}>
        {value}%{value !== 100 && <span className="font-normal"> · must be 100%</span>}
      </td>
    </tr>
  )
}

/** Step 4: evaluation stages, who evaluates each stage, and the parameters each stage scores. */
export type StagePart = 'stages' | 'evaluators' | 'parameters'

/** One part of the stage editor: the stage table, the evaluators per stage, or the parameters per stage. */
export function StagePlanner({ hub, update, part }: { hub: IdeaHub; update: (patch: Partial<IdeaHub>) => void; part: StagePart }) {
  const stages = hub.stages ?? []
  const [activeId, setActiveId] = useState('')
  const [blankRows, setBlankRows] = useState(0)
  const active = stages.find((s) => s.id === activeId) ?? stages[0]

  /** Keeps the overall evaluator panel in step with stage assignments so evaluation scoring keeps working. */
  const setStages = (next: EvalStage[]) => {
    const all = new Set(hub.evaluators)
    next.forEach((s) => s.evaluatorIds.forEach((id) => all.add(id)))
    update({ stages: next, evaluators: Array.from(all) })
  }
  const patchStage = (id: string, patch: Partial<EvalStage>) => setStages(stages.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const addStage = () => {
    const s: EvalStage = { id: rowId('st'), name: `Stage ${stages.length + 1}`, weight: stages.length === 0 ? 100 : 0, start: '', end: '', evaluatorIds: [], parameters: [] }
    setStages([...stages, s])
    setActiveId(s.id)
  }
  const removeStage = (id: string) => setStages(stages.filter((s) => s.id !== id))

  // One row per evaluator who sits on at least one stage, plus rows still waiting for a person.
  const evaluatorRows = Array.from(new Set(stages.flatMap((s) => s.evaluatorIds)))
  const toggle = (personId: string, stageId: string, on: boolean) =>
    setStages(stages.map((s) => (s.id === stageId ? { ...s, evaluatorIds: on ? [...s.evaluatorIds, personId] : s.evaluatorIds.filter((x) => x !== personId) } : s)))
  const removeEvaluator = (personId: string) => setStages(stages.map((s) => ({ ...s, evaluatorIds: s.evaluatorIds.filter((x) => x !== personId) })))
  const pickForBlank = (personId: string) => {
    if (!personId || !stages[0]) return
    setBlankRows((n) => Math.max(0, n - 1))
    toggle(personId, stages[0].id, true)
  }

  const patchParam = (stageId: string, pid: string, patch: Partial<StageParameter>) => {
    const st = stages.find((s) => s.id === stageId)
    if (st) patchStage(stageId, { parameters: st.parameters.map((p) => (p.id === pid ? { ...p, ...patch } : p)) })
  }

  return (
    <div>
      {part === 'stages' && (
      <section aria-label="Add stages" className="space-y-3">
        <h3 className="text-sm font-semibold">Add stages</h3>
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TH}>Sl No</th>
                <th className={TH}>Name</th>
                <th className={TH}>Weightage</th>
                <th className={TH}>Start Date</th>
                <th className={TH}>End Date</th>
                <th className={TH}><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {stages.length === 0 && (
                <tr><td colSpan={6} className={cx(TD, 'text-fg-muted')}>No stages yet. Add the first stage below.</td></tr>
              )}
              {stages.map((s, i) => (
                <tr key={s.id}>
                  <td className={cx(TD, 'tabular')}>{i + 1}</td>
                  <td className={TD}><Input size="sm" aria-label={`Stage ${i + 1} name`} value={s.name} invalid={!s.name.trim()} onChange={(e) => patchStage(s.id, { name: e.target.value })} /></td>
                  <td className={cx(TD, 'w-32')}>
                    <Input size="sm" type="number" min={0} max={100} step={1} aria-label={`Stage ${i + 1} weightage, percent`} value={Number.isFinite(s.weight) ? String(s.weight) : ''} onChange={(e) => patchStage(s.id, { weight: num(e.target.value) })} trailing={<span className="pr-1 text-xs text-fg-muted">%</span>} />
                  </td>
                  <td className={TD}><Input size="sm" type="date" aria-label={`Stage ${i + 1} start date`} value={s.start} onChange={(e) => patchStage(s.id, { start: e.target.value })} /></td>
                  <td className={TD}><Input size="sm" type="date" aria-label={`Stage ${i + 1} end date`} invalid={!!s.start && !!s.end && s.end < s.start} value={s.end} onChange={(e) => patchStage(s.id, { end: e.target.value })} /></td>
                  <td className={cx(TD, 'w-10')}><IconButton icon="trash" size="sm" label={`Remove ${s.name || `stage ${i + 1}`}`} onClick={() => removeStage(s.id)} /></td>
                </tr>
              ))}
              {stages.length > 0 && <Total label="Total weightage" value={sum(stages.map((s) => s.weight))} />}
            </tbody>
          </table>
        </div>
        <Button type="button" variant="primary" icon="plus" className="w-full" onClick={addStage}>Add</Button>
      </section>
      )}

      {stages.length > 0 && (
        <>
          {part === 'evaluators' && (
          <section aria-label="Stage evaluators" className="space-y-3">
            <h3 className="text-sm font-semibold">Add evaluators for idea prioritisation</h3>
            <div className="overflow-x-auto rounded-lg border border-border bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={TH}>Sl No</th>
                    <th className={TH}>Name</th>
                    <th className={TH}>Role</th>
                    <th className={TH}><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {evaluatorRows.map((pid, i) => (
                    <tr key={pid}>
                      <td className={cx(TD, 'tabular')}>{i + 1}</td>
                      <td className={TD}>{PERSON_BY_ID[pid]?.name ?? pid}</td>
                      <td className={TD}>
                        <div className="flex flex-wrap gap-x-5 gap-y-1">
                          {stages.map((s) => (
                            <Checkbox key={s.id} label={s.name || 'Stage'} checked={s.evaluatorIds.includes(pid)} aria-label={`${PERSON_BY_ID[pid]?.name} evaluates ${s.name}`} onChange={(e) => toggle(pid, s.id, e.target.checked)} />
                          ))}
                        </div>
                      </td>
                      <td className={cx(TD, 'w-10')}><IconButton icon="trash" size="sm" label={`Remove ${PERSON_BY_ID[pid]?.name}`} onClick={() => removeEvaluator(pid)} /></td>
                    </tr>
                  ))}
                  {Array.from({ length: blankRows }).map((_, i) => (
                    <tr key={`blank-${i}`}>
                      <td className={cx(TD, 'tabular')}>{evaluatorRows.length + i + 1}</td>
                      <td className={TD} colSpan={2}>
                        <Select aria-label="Choose an evaluator" value="" placeholder="Choose an evaluator…" onChange={(e) => pickForBlank(e.target.value)} options={PEOPLE.filter((p) => !evaluatorRows.includes(p.id)).map((p) => ({ value: p.id, label: `${p.name} – ${p.title}` }))} />
                      </td>
                      <td className={cx(TD, 'w-10')}><IconButton icon="x" size="sm" label="Cancel new row" onClick={() => setBlankRows((n) => Math.max(0, n - 1))} /></td>
                    </tr>
                  ))}
                  {evaluatorRows.length === 0 && blankRows === 0 && (
                    <tr><td colSpan={4} className={cx(TD, 'text-fg-muted')}>No evaluators assigned to stages yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <Button type="button" variant="primary" icon="plus" className="w-full" onClick={() => setBlankRows((n) => n + 1)}>Add a row</Button>
          </section>
          )}

          {part === 'parameters' && active && (
            <section aria-label="Stage parameters" className="space-y-3">
              <h3 className="text-sm font-semibold">Prioritisation stages &amp; questions</h3>
              <Tabs ariaLabel="Stage" items={stages.map((s, i) => ({ id: s.id, label: s.name || `Stage ${i + 1}` }))} value={active.id} onChange={setActiveId} />
              <div className="overflow-x-auto rounded-lg border border-border bg-white">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={TH}>Parameter</th>
                      <th className={TH}>Scale</th>
                      <th className={TH}>Weightage</th>
                      <th className={TH}><span className="sr-only">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-gray-50/60">
                      <td className={cx(TD, 'font-semibold')}>{active.name || 'Stage'}</td>
                      <td className={TD} />
                      <td className={cx(TD, 'whitespace-nowrap text-fg-muted tabular')}>Stage weightage {Number.isFinite(active.weight) ? active.weight : 0}%</td>
                      <td className={TD} />
                    </tr>
                    {active.parameters.map((p, i) => (
                      <tr key={p.id}>
                        <td className={TD}><Input size="sm" aria-label={`Question ${i + 1} name`} placeholder={`Question ${i + 1}`} value={p.name} invalid={!p.name.trim()} onChange={(e) => patchParam(active.id, p.id, { name: e.target.value })} /></td>
                        <td className={cx(TD, 'w-32')}><Select size="sm" aria-label={`Question ${i + 1} scale`} value={p.scale} onChange={(e) => patchParam(active.id, p.id, { scale: e.target.value })} options={SCALES} /></td>
                        <td className={cx(TD, 'w-32')}>
                          <Input size="sm" type="number" min={0} max={100} step={1} aria-label={`Question ${i + 1} weightage, percent`} value={Number.isFinite(p.weight) ? String(p.weight) : ''} onChange={(e) => patchParam(active.id, p.id, { weight: num(e.target.value) })} trailing={<span className="pr-1 text-xs text-fg-muted">%</span>} />
                        </td>
                        <td className={cx(TD, 'w-10')}><IconButton icon="trash" size="sm" label={`Remove question ${i + 1}`} onClick={() => patchStage(active.id, { parameters: active.parameters.filter((x) => x.id !== p.id) })} /></td>
                      </tr>
                    ))}
                    {active.parameters.length === 0 && (
                      <tr><td colSpan={4} className={cx(TD, 'text-fg-muted')}>No questions yet for this stage.</td></tr>
                    )}
                    <Total label="Sub total" value={sum(active.parameters.map((p) => p.weight))} />
                  </tbody>
                </table>
              </div>
              <Button type="button" variant="primary" icon="plus" className="w-full" onClick={() => patchStage(active.id, { parameters: [...active.parameters, { id: rowId('sp'), name: '', scale: '1-5', weight: 0 }] })}>
                Add a row
              </Button>
            </section>
          )}
        </>
      )}
    </div>
  )
}
