import { useMemo, useState } from 'react'
import { AiSparkle } from '../../../components/ai/AiMark'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card, CardHeader } from '../../../components/ui/Card'
import { Select } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { formatDate } from '../../../domain/dates'
import { CONTENT_LABEL, changedFields, versionsOf, type IdeaContent, type IdeaVersion } from '../../../domain/idea'
import { cx } from '../../../lib/cx'
import { FUNCTION_NAME, THEME_NAME } from '../../../mock/catalog'
import type { IdeaWorkspaceState } from './useIdeaWorkspace'

/** Field value as plain text for comparison. */
function asText(c: IdeaContent, f: keyof IdeaContent): string {
  const v = c[f]
  if (f === 'fn') return c.fn ? FUNCTION_NAME[c.fn] : ''
  if (f === 'theme') return c.theme ? THEME_NAME[c.theme] : ''
  if (f === 'metrics') return c.metrics.map((m) => `${m.name}: ${m.target}`).join('\n')
  if (Array.isArray(v)) return (v as string[]).join('\n')
  return String(v ?? '')
}

type Part = { t: string; kind: 'same' | 'add' | 'del' }

/** Word-level diff (longest common subsequence). Texts here are short, so O(n·m) is fine. */
function diffWords(a: string, b: string): Part[] {
  const x = a.split(/(\s+)/)
  const y = b.split(/(\s+)/)
  const n = x.length
  const m = y.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const out: Part[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      out.push({ t: x[i], kind: 'same' })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: x[i++], kind: 'del' })
    else out.push({ t: y[j++], kind: 'add' })
  }
  while (i < n) out.push({ t: x[i++], kind: 'del' })
  while (j < m) out.push({ t: y[j++], kind: 'add' })
  return out
}

function Diff({ before, after }: { before: string; after: string }) {
  const parts = useMemo(() => diffWords(before, after), [before, after])
  return (
    <p className="text-sm leading-relaxed whitespace-pre-line text-fg-secondary">
      {parts.map((p, i) => (
        <span key={i} className={cx(p.kind === 'add' && 'rounded-sm bg-success-100 text-success-700', p.kind === 'del' && 'rounded-sm bg-danger-50 text-danger-700 line-through')}>
          {p.t}
        </span>
      ))}
    </p>
  )
}

export function HistoryTab({ w }: { w: IdeaWorkspaceState }) {
  const idea = w.idea!
  const versions = versionsOf(idea)
  const latest = versions.at(-1)!
  const [selected, setSelected] = useState(latest.no)
  const current = versions.find((v) => v.no === selected) ?? latest
  const [baseNo, setBaseNo] = useState<number | null>(null)
  const base = versions.find((v) => v.no === (baseNo ?? current.no - 1))
  const [confirm, setConfirm] = useState<IdeaVersion | null>(null)
  const fields = base ? changedFields(base.snapshot, current.snapshot) : []

  return (
    <div className="grid gap-[var(--layout-gap)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <Card flush>
        <CardHeader divider title="Versions" icon="history" description={`${versions.length} version${versions.length === 1 ? '' : 's'} · newest first`} />
        <ol className="divide-y divide-border">
          {[...versions].reverse().map((v) => {
            const prev = versions.find((x) => x.no === v.no - 1)
            const n = prev ? changedFields(prev.snapshot, v.snapshot).length : 0
            return (
              <li key={v.no}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(v.no)
                    setBaseNo(null)
                  }}
                  aria-current={v.no === current.no ? 'true' : undefined}
                  className={cx('flex w-full items-start gap-3 px-4 py-3 text-left transition-colors', v.no === current.no ? 'bg-primary-25' : 'hover:bg-gray-50')}
                >
                  <span className={cx('mt-0.5 inline-flex h-6 min-w-8 items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular', v.no === current.no ? 'bg-primary-600 text-white' : 'bg-gray-100 text-fg-secondary')}>v{v.no}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-fg">{v.summary}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
                      {v.author} · {formatDate(v.at)}
                      {prev && <span>· {n} field{n === 1 ? '' : 's'}</span>}
                      {v.aiAssisted && (
                        <span className="inline-flex items-center gap-0.5 text-ai-700">
                          <AiSparkle size={10} /> AI-assisted
                        </span>
                      )}
                    </span>
                  </span>
                  {v.no === latest.no && <Badge size="sm" tone="success">Current</Badge>}
                </button>
              </li>
            )
          })}
        </ol>
      </Card>

      <Card>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <Avatar name={current.author} size="sm" />
            <div>
              <h3 className="text-base font-semibold">
                Version {current.no}: {current.summary}
              </h3>
              <p className="text-xs text-fg-muted">
                {current.author} · {formatDate(current.at)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {versions.length > 1 && (
              <Select
                size="sm"
                aria-label="Compare with"
                className="w-44"
                value={String(base?.no ?? '')}
                onChange={(e) => setBaseNo(Number(e.target.value))}
                options={versions.filter((v) => v.no !== current.no).map((v) => ({ value: String(v.no), label: `Compare with v${v.no}` }))}
                placeholder="Compare with…"
              />
            )}
            {w.canEdit && current.no !== latest.no && (
              <Button size="sm" variant="secondary" icon="history" onClick={() => setConfirm(current)}>
                Restore this version
              </Button>
            )}
          </div>
        </div>

        {!base ? (
          <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-fg-muted">This is the first version. Later versions show what changed against the one before.</p>
        ) : fields.length === 0 ? (
          <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-fg-muted">No content differences between v{base.no} and v{current.no}.</p>
        ) : (
          <>
            <p className="mb-3 flex flex-wrap items-center gap-3 text-xs text-fg-muted">
              Changes from v{base.no} to v{current.no}:
              <span className="rounded-sm bg-success-100 px-1 text-success-700">added</span>
              <span className="rounded-sm bg-danger-50 px-1 text-danger-700 line-through">removed</span>
            </p>
            <ul className="space-y-4">
              {fields.map((f) => (
                <li key={f} className="rounded-lg border border-border p-3">
                  <p className="mb-1 text-xs font-semibold tracking-wide text-fg-subtle uppercase">{CONTENT_LABEL[f]}</p>
                  <Diff before={asText(base.snapshot, f)} after={asText(current.snapshot, f)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        size="sm"
        title={`Restore version ${confirm?.no}?`}
        description="The idea's content goes back to this version. Nothing is deleted: the restore is saved as a new version, so you can undo it."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon="history"
              onClick={() => {
                if (confirm) {
                  w.restore(confirm)
                  setSelected(latest.no + 1)
                  setBaseNo(null)
                }
                setConfirm(null)
              }}
            >
              Restore as new version
            </Button>
          </>
        }
      />
    </div>
  )
}
