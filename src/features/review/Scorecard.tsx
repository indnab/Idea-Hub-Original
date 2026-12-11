import { useState } from 'react'
import { AiBadge } from '../../components/ai/AiMark'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Field, Select, Textarea } from '../../components/ui/Input'
import { cx } from '../../lib/cx'
import { AGENT_BY_ID } from '../../services/ai/review/agents'
import { recommend, weightedScore } from '../../services/ai/review/synthesis'
import type { CriterionId, Recommendation, ReviewRun } from '../../services/ai/review/types'
import { useReviewStore } from '../../store/reviewStore'
import { REC_TONE, scoreTone } from './reviewUi'

const SCORES = ['1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5']
const RECS: Recommendation[] = ['Proceed to evaluation', 'Refine before evaluation', 'Do not proceed']

function Bar({ score, tone = 'ai' }: { score: number; tone?: 'ai' | 'human' }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
      <span className={cx('block h-full rounded-full', tone === 'ai' ? 'bg-ai-400' : 'bg-primary-600')} style={{ width: `${(score / 5) * 100}%` }} />
    </span>
  )
}

/**
 * AI evaluation scorecard with human overrides. AI scores never change; overrides are a separate,
 * attributed layer with a required reason, and every change is written to the audit history.
 */
export function Scorecard({ run, canOverride, actor, readOnlyReason }: { run: ReviewRun; canOverride: boolean; actor: string; readOnlyReason?: string }) {
  const overrideScore = useReviewStore((s) => s.overrideScore)
  const overrideRecommendation = useReviewStore((s) => s.overrideRecommendation)
  const [editing, setEditing] = useState<CriterionId | null>(null)
  const [score, setScore] = useState('3')
  const [reason, setReason] = useState('')
  const [recEdit, setRecEdit] = useState(false)
  const [rec, setRec] = useState<Recommendation>('Proceed to evaluation')
  const [recReason, setRecReason] = useState('')

  const aiTotal = weightedScore(run.scorecard)
  const finalTotal = weightedScore(run.scorecard, run.overrides)
  const highs = run.assessments.flatMap((a) => a.risks).filter((r) => r.severity === 'High').length
  const aiRec = run.synthesis?.recommendation ?? 'Refine before evaluation'
  const humanRec = run.recommendationOverride
  const implied = recommend(finalTotal, highs)
  const overridden = Object.keys(run.overrides).length

  return (
    <Card flush className="overflow-hidden">
      <CardHeader
        divider
        title="Evaluation scorecard"
        icon="clipboardCheck"
        description="AI scores are advisory. Evaluators can override any score or the recommendation, with a reason."
        actions={<AiBadge>AI-generated · advisory</AiBadge>}
      />
      <div className="ih-scroll overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Evaluation scorecard</caption>
          <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">Criterion</th>
              <th scope="col" className="w-16 px-2 py-2.5 text-right font-medium">Weight</th>
              <th scope="col" className="w-40 px-4 py-2.5 text-left font-medium">AI score</th>
              <th scope="col" className="w-56 px-4 py-2.5 text-left font-medium">Evaluator score</th>
              <th scope="col" className="w-16 px-4 py-2.5 text-right font-medium">Final</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {run.scorecard.map((r) => {
              const o = run.overrides[r.id]
              const final = o?.score ?? r.aiScore
              return (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-fg">{r.name}</p>
                    <p className="mt-0.5 text-xs text-fg-muted">{r.rationale}</p>
                    <p className="mt-0.5 text-2xs text-fg-subtle">From: {r.from.map((a) => AGENT_BY_ID[a].name).join(', ')}</p>
                  </td>
                  <td className="px-2 py-3 text-right tabular text-fg-secondary">{r.weight}%</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <span className="w-8 font-semibold tabular text-ai-700">{r.aiScore.toFixed(1)}</span>
                      <Bar score={r.aiScore} />
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {editing === r.id ? (
                      <div className="space-y-2">
                        <Select size="sm" aria-label={`${r.name} evaluator score`} value={score} onChange={(e) => setScore(e.target.value)} options={SCORES.map((s) => ({ value: s, label: s }))} />
                        <Textarea aria-label="Reason for the override" rows={2} placeholder="Why does your score differ? (required)" value={reason} onChange={(e) => setReason(e.target.value)} className="text-xs" />
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={reason.trim().length < 10}
                            onClick={() => {
                              overrideScore(run.id, r.id, Number(score), reason.trim(), actor, r.name)
                              setEditing(null)
                            }}
                          >
                            Save
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                            Cancel
                          </Button>
                        </div>
                        {reason.trim().length < 10 && <p className="text-2xs text-fg-muted">At least 10 characters.</p>}
                      </div>
                    ) : o ? (
                      <div>
                        <span className="flex items-center gap-2">
                          <span className="w-8 font-semibold tabular text-primary-700">{o.score.toFixed(1)}</span>
                          <Bar score={o.score} tone="human" />
                        </span>
                        <p className="mt-1 flex items-start gap-1.5 text-2xs text-fg-muted">
                          <Avatar name={o.by} size="xs" className="size-4 text-[8px]" /> {o.by}: {o.reason}
                        </p>
                        {canOverride && (
                          <span className="mt-1 flex gap-2">
                            <button type="button" className="text-2xs font-medium text-link hover:underline" onClick={() => (setEditing(r.id), setScore(String(o.score)), setReason(o.reason))}>
                              Change
                            </button>
                            <button type="button" className="text-2xs font-medium text-danger-700 hover:underline" onClick={() => overrideScore(run.id, r.id, null, '', actor, r.name)}>
                              Remove
                            </button>
                          </span>
                        )}
                      </div>
                    ) : canOverride ? (
                      <Button size="sm" variant="ghost" icon="pencil" onClick={() => (setEditing(r.id), setScore(String(r.aiScore >= 4.75 ? 5 : Math.round(r.aiScore * 2) / 2)), setReason(''))}>
                        Override
                      </Button>
                    ) : (
                      <span className="text-xs text-fg-subtle">Uses AI score</span>
                    )}
                  </td>
                  <td className={cx('px-4 py-3 text-right font-semibold tabular', scoreTone(final))}>{final.toFixed(1)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot className="border-t border-border bg-gray-50 text-sm">
            <tr>
              <td className="px-4 py-3 font-semibold">Weighted score</td>
              <td className="px-2 py-3 text-right tabular text-fg-muted">100%</td>
              <td className="px-4 py-3 font-semibold tabular text-ai-700">{aiTotal.toFixed(2)} AI</td>
              <td className="px-4 py-3 text-xs text-fg-muted">{overridden ? `${overridden} criteri${overridden === 1 ? 'on' : 'a'} overridden` : 'No overrides'}</td>
              <td className={cx('px-4 py-3 text-right font-semibold tabular', scoreTone(finalTotal))}>{finalTotal.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Recommendation */}
      <div className="grid gap-4 border-t border-border p-[var(--card-pad)] md:grid-cols-2">
        <div>
          <p className="text-xs text-fg-muted">AI recommendation (advisory)</p>
          <p className="mt-1">
            <Badge tone={REC_TONE[aiRec]} dot>
              {aiRec}
            </Badge>
          </p>
          {overridden > 0 && implied !== aiRec && <p className="mt-1.5 text-xs text-warning-700">With the evaluator scores ({finalTotal.toFixed(2)}), the same rule would give “{implied}”.</p>}
        </div>
        <div>
          <p className="text-xs text-fg-muted">Human recommendation</p>
          {recEdit ? (
            <div className="mt-1 space-y-2">
              <Select size="sm" aria-label="Recommendation" value={rec} onChange={(e) => setRec(e.target.value as Recommendation)} options={RECS.map((r) => ({ value: r, label: r }))} />
              <Field label="Justification" required hint="Recorded in the audit history.">
                {(p) => <Textarea id={p.id} rows={2} value={recReason} onChange={(e) => setRecReason(e.target.value)} className="text-xs" />}
              </Field>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={recReason.trim().length < 10}
                  onClick={() => {
                    overrideRecommendation(run.id, rec, recReason.trim(), actor)
                    setRecEdit(false)
                  }}
                >
                  Save recommendation
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRecEdit(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : humanRec ? (
            <div className="mt-1">
              <Badge tone={REC_TONE[humanRec.recommendation]} dot>
                {humanRec.recommendation}
              </Badge>
              <p className="mt-1 text-xs text-fg-muted">
                {humanRec.by}: {humanRec.reason}
              </p>
              {canOverride && (
                <span className="mt-1 flex gap-2">
                  <button type="button" className="text-2xs font-medium text-link hover:underline" onClick={() => (setRecEdit(true), setRec(humanRec.recommendation), setRecReason(humanRec.reason))}>
                    Change
                  </button>
                  <button type="button" className="text-2xs font-medium text-danger-700 hover:underline" onClick={() => overrideRecommendation(run.id, null, '', actor)}>
                    Remove
                  </button>
                </span>
              )}
            </div>
          ) : canOverride ? (
            <Button size="sm" variant="secondary" icon="pencil" className="mt-1" onClick={() => (setRecEdit(true), setRec(implied), setRecReason(''))}>
              Set your recommendation
            </Button>
          ) : (
            <p className="mt-1 text-xs text-fg-subtle">{readOnlyReason ?? 'Not set by an evaluator yet.'}</p>
          )}
        </div>
      </div>
    </Card>
  )
}
