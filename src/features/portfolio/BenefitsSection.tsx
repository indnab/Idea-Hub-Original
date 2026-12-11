import { useState } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, StatCard } from '../../components/ui/Card'
import { Segmented } from '../../components/ui/Choice'
import { EmptyState, ProgressBar } from '../../components/ui/Feedback'
import { SearchInput } from '../../components/ui/Input'
import { formatKpi, recordBlock, type BenefitRow, type BenefitStatus } from '../../domain/benefits'
import { formatCr } from '../../domain/format'
import { cx } from '../../lib/cx'
import { useSession } from '../../store/sessionStore'
import { RecordActualsModal } from './PortfolioDrawer'
import { BENEFIT_TONE } from './portfolioData'

const STATUSES: BenefitStatus[] = ['Not started', 'On track', 'At risk', 'Behind', 'Achieved']
/** Most urgent first. */
const URGENCY: BenefitStatus[] = ['Behind', 'At risk', 'On track', 'Achieved', 'Not started']
const pct = (n: number) => `${Math.round(n * 100)}%`

/** Benefits realisation for approved ideas (BR-VAL-01..05). */
export function BenefitsSection({ rows, onOpen }: { rows: BenefitRow[]; onOpen: (id: string) => void }) {
  const role = useSession((s) => s.role)
  const [status, setStatus] = useState<BenefitStatus | 'all'>('all')
  const [q, setQ] = useState('')
  const [recording, setRecording] = useState<BenefitRow | null>(null)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = rows
    .filter((r) => (status === 'all' || r.status === status) && words.every((w) => `${r.idea.title} ${r.idea.id} ${r.demand?.id ?? ''} ${r.demand?.sponsor ?? ''}`.toLowerCase().includes(w)))
    .sort((a, b) => URGENCY.indexOf(a.status) - URGENCY.indexOf(b.status) || b.expectedCr - a.expectedCr)
  const tracked = rows.filter((r) => r.status !== 'Not started')
  const expected = tracked.reduce((s, r) => s + r.expectedCr, 0)
  const actual = tracked.reduce((s, r) => s + r.actualCr, 0)
  const count = (s: BenefitStatus) => rows.filter((r) => r.status === s).length

  return (
    <div className="space-y-[var(--layout-gap)]">
      <div className="grid grid-cols-2 gap-[var(--layout-gap)] lg:grid-cols-4">
        <StatCard label="Expected savings in delivery" value={formatCr(expected)} icon="target" hint={`a year · ${tracked.length} ideas in delivery or delivered`} />
        <StatCard label="Actual savings" value={formatCr(actual)} icon="rupee" hint="a year, validated run-rate" />
        <StatCard label="Benefit realisation" value={expected ? pct(actual / expected) : '—'} icon="trendingUp" hint="actual ÷ expected savings" />
        <StatCard label="Behind or at risk" value={count('Behind') + count('At risk')} icon="alertTriangle" hint={`${count('On track')} on track · ${count('Achieved')} achieved`} onClick={() => setStatus('Behind')} />
      </div>

      <Card flush className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-[var(--card-pad)] py-4">
          <div>
            <h3 className="text-base font-semibold">Benefits realisation</h3>
            <p className="text-xs text-fg-muted">Approved business case against baseline, target and actual KPI. Status compares realisation with the share of the timeline elapsed.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput aria-label="Search benefits" placeholder="Search" size="sm" value={q} onChange={(e) => setQ(e.target.value)} className="sm:w-56" />
            <div className="ih-scroll overflow-x-auto">
              <Segmented<BenefitStatus | 'all'> size="sm" ariaLabel="Benefit status" value={status} onChange={setStatus} options={[{ value: 'all', label: `All (${rows.length})` }, ...STATUSES.map((s) => ({ value: s, label: `${s} (${count(s)})` }))]} />
            </div>
          </div>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon="rupee" title="No ideas match" description="Approved ideas appear here; benefits are tracked once delivery starts." />
        ) : (
          <div className="ih-scroll overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <caption className="sr-only">Benefits realisation</caption>
              <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left font-medium">Idea</th>
                  <th scope="col" className="px-3 py-2.5 text-left font-medium">Approved business case</th>
                  <th scope="col" className="px-3 py-2.5 text-left font-medium">KPI</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Baseline</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Target</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Actual</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Expected savings</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Actual savings</th>
                  <th scope="col" className="w-40 px-3 py-2.5 text-left font-medium">Realisation</th>
                  <th scope="col" className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.slice(0, 100).map((r) => {
                  const kpiGood = r.actualKpi !== undefined && (r.kpi.direction === 'lower' ? r.actualKpi <= r.kpi.target : r.actualKpi >= r.kpi.target)
                  return (
                    <tr key={r.idea.id} className="cursor-pointer align-top hover:bg-[var(--table-row-hover)]" onClick={() => onOpen(r.idea.id)}>
                      <td className="max-w-[220px] px-4 py-3">
                        <span className="block font-medium text-fg">{r.idea.title}</span>
                        <span className="text-xs text-fg-muted">{r.idea.id}</span>
                      </td>
                      <td className="max-w-[200px] px-3 py-3 text-xs text-fg-secondary">
                        {r.demand ? (
                          <>
                            <span className="font-medium text-fg">{r.demand.id}</span> · {formatCr(r.demand.expectedValueCr)} / yr{r.demand.costCr !== undefined ? ` for ${formatCr(r.demand.costCr)}` : ''}
                            <span className="mt-0.5 line-clamp-2 text-fg-muted">{r.demand.businessCase}</span>
                          </>
                        ) : (
                          <span className="text-fg-muted">Accepted · demand not raised</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {r.kpi.name}
                        <span className="block text-fg-muted">{r.kpi.direction} is better</span>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular">{formatKpi(r.kpi.baseline, r.kpi.unit)}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular">{formatKpi(r.kpi.target, r.kpi.unit)}</td>
                      <td className={cx('px-3 py-3 text-right font-medium whitespace-nowrap tabular', r.actualKpi === undefined ? 'text-fg-subtle' : kpiGood ? 'text-success-700' : 'text-fg')}>{formatKpi(r.actualKpi, r.kpi.unit)}</td>
                      <td className="px-3 py-3 text-right tabular">{formatCr(r.expectedCr)}</td>
                      <td className="px-3 py-3 text-right tabular">{r.status === 'Not started' ? '—' : formatCr(r.actualCr)}</td>
                      <td className="px-3 py-3">
                        {r.status === 'Not started' ? (
                          <Badge tone="neutral" size="sm">
                            Not started
                          </Badge>
                        ) : (
                          <>
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-semibold tabular">{pct(r.realization)}</span>
                              <Badge tone={BENEFIT_TONE[r.status]} size="sm" dot>
                                {r.status}
                              </Badge>
                            </span>
                            <ProgressBar className="mt-1.5" value={Math.min(100, r.realization * 100)} size="sm" tone={r.status === 'Behind' ? 'danger' : r.status === 'At risk' ? 'warning' : 'success'} />
                          </>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {recordBlock(role, r.idea).ok && (
                          <Button size="sm" variant="secondary" onClick={(e) => (e.stopPropagation(), setRecording(r))}>
                            Record
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {recording && <RecordActualsModal row={recording} onClose={() => setRecording(null)} />}
    </div>
  )
}
