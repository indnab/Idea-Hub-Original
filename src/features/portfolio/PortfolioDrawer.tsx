import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { canOpen } from '../../app/navigation'
import { can } from '../../app/permissions'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Alert, ProgressBar } from '../../components/ui/Feedback'
import { Field, Input, Textarea } from '../../components/ui/Input'
import { Drawer, Modal } from '../../components/ui/Modal'
import { toast } from '../../components/ui/toastStore'
import { formatKpi, recordBlock, validateActuals, type BenefitRow } from '../../domain/benefits'
import { formatDate } from '../../domain/dates'
import { EVALUATED_STATUSES } from '../../domain/decision'
import { formatCr } from '../../domain/format'
import { FUNCTION_NAME, THEME_NAME } from '../../mock/catalog'
import { useBenefitStore } from '../../store/benefitStore'
import { useDecisionStore } from '../../store/decisionStore'
import { useSession } from '../../store/sessionStore'
import { PhaseTimeline } from '../demand/DecisionParts'
import { DEMAND_STATUS_TONE, PRIORITY_TONE } from '../demand/decisionUi'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { BENEFIT_TONE } from './portfolioData'

const pct = (n: number) => `${Math.round(n * 100)}%`

export function RecordActualsModal({ row, onClose }: { row: BenefitRow; onClose: () => void }) {
  const record = useBenefitStore((s) => s.record)
  const [kpi, setKpi] = useState(row.actualKpi !== undefined ? String(row.actualKpi) : '')
  const [savings, setSavings] = useState(String(row.actualCr))
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const input = { ideaId: row.idea.id, actualKpi: kpi.trim() === '' ? NaN : Number(kpi), actualSavingsCr: savings.trim() === '' ? NaN : Number(savings), note }
  const problems = validateActuals(input, row.expectedCr)
  const preview = Number.isFinite(input.actualSavingsCr) && row.expectedCr ? input.actualSavingsCr / row.expectedCr : undefined
  const submit = () => {
    setTried(true)
    if (problems.length) return
    const r = record(input)
    if (!r.ok) return toast(r.reason, 'danger')
    toast(`Benefits recorded for ${row.idea.id}. Realised value is now ${formatCr(r.value.actualSavingsCr)} a year.`, 'success')
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Record actual benefits"
      description={`${row.idea.id} “${row.idea.title}”. Baseline and target come from the approved business case and can’t change here.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon="check" onClick={submit}>
            Record
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3 text-sm">
          <p>
            <span className="block text-xs text-fg-muted">Baseline {row.kpi.name}</span>
            {formatKpi(row.kpi.baseline, row.kpi.unit)}
          </p>
          <p>
            <span className="block text-xs text-fg-muted">Target</span>
            {formatKpi(row.kpi.target, row.kpi.unit)} ({row.kpi.direction} is better)
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Actual ${row.kpi.name}`} required hint={`In ${row.kpi.unit}`} error={tried && !Number.isFinite(input.actualKpi) ? 'Enter a number.' : undefined}>
            {(p) => <Input id={p.id} type="number" step="any" invalid={p.invalid} value={kpi} onChange={(e) => setKpi(e.target.value)} />}
          </Field>
          <Field label="Actual savings to date" required hint={`₹ Cr a year (run-rate) · expected ${formatCr(row.expectedCr)}`} error={tried && problems.some((x) => x.startsWith('Actual savings')) ? problems.find((x) => x.startsWith('Actual savings')) : undefined}>
            {(p) => <Input id={p.id} type="number" step="0.01" min={0} invalid={p.invalid} value={savings} onChange={(e) => setSavings(e.target.value)} />}
          </Field>
        </div>
        {preview !== undefined && <p className="text-sm text-fg-secondary">Benefit realisation will be {pct(preview)} of the business case.</p>}
        <Field label="Evidence or source" required hint="e.g. Finance-validated November ledger, ERP report or KPI dashboard." error={tried && note.trim().length < 10 ? 'At least 10 characters.' : undefined}>
          {(p) => <Textarea id={p.id} rows={2} invalid={p.invalid} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </div>
    </Modal>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular">{value}</p>
      {hint && <p className="text-2xs text-fg-muted">{hint}</p>}
    </div>
  )
}

/** Drill-down for one portfolio idea: the idea, its demand record and its benefits. */
export function PortfolioDrawer({ row, hubTitle, onClose }: { row: BenefitRow | null; hubTitle?: string; onClose: () => void }) {
  const navigate = useNavigate()
  const role = useSession((s) => s.role)
  const advance = useDecisionStore((s) => s.advanceDemand)
  const [recording, setRecording] = useState(false)
  if (!row) return null
  const { idea, demand } = row
  const canPack = canOpen(role, 'demand') && EVALUATED_STATUSES.includes(idea.status)
  const canRecord = recordBlock(role, idea).ok
  const canAdvance = can(role, 'demand.manage') && demand && demand.status !== 'Delivered'
  return (
    <>
      <Drawer
        open
        onClose={onClose}
        width="600px"
        title={idea.title}
        eyebrow={<IdeaStatusBadge status={idea.status} />}
        footer={
          <div className="flex flex-wrap gap-2">
            {canPack && (
              <Button variant="primary" icon="briefcase" onClick={() => navigate(`/demand/${idea.id}`)}>
                {demand ? 'Open demand record' : 'Open decision pack'}
              </Button>
            )}
            <Button variant="secondary" icon="trendingUp" onClick={() => navigate(`/ideas/${idea.id}?tab=journey`)}>
              Idea journey
            </Button>
          </div>
        }
      >
        <p className="text-xs text-fg-muted">
          {idea.id} · {hubTitle} · by {idea.author}
          {idea.fn ? ` · ${FUNCTION_NAME[idea.fn]}` : ''}
          {idea.theme ? ` · ${THEME_NAME[idea.theme]}` : ''}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Net score" value={idea.netScore?.toFixed(1) ?? '—'} />
          <Stat label="Feasibility" value={idea.feasibility?.toFixed(1) ?? '—'} hint={`impact ${idea.impactScore?.toFixed(1) ?? '—'}`} />
          <Stat label="Potential" value={formatCr(row.expectedCr)} hint="a year" />
          <Stat label="Realised" value={formatCr(row.actualCr)} hint={row.expectedCr ? `${pct(row.realization)} of plan` : undefined} />
        </div>

        <section aria-label="Demand record" className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Demand record</h3>
            {demand && (
              <span className="flex items-center gap-1.5">
                <Badge tone={DEMAND_STATUS_TONE[demand.status]} size="sm" dot>
                  {demand.status}
                </Badge>
                <Badge tone={PRIORITY_TONE[demand.priority]} size="sm">
                  {demand.priority}
                </Badge>
              </span>
            )}
          </div>
          {demand ? (
            <div className="space-y-3 text-sm">
              <p>
                <span className="font-medium">{demand.id}</span> · {demand.title}
              </p>
              <p className="text-fg-secondary">{demand.businessCase}</p>
              <p className="text-xs text-fg-muted">
                Sponsor {demand.sponsor} · objective: {demand.objective}
              </p>
              <PhaseTimeline phases={demand.phases} />
              {canAdvance && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={demand.status === 'Raised' ? 'zap' : 'checkCircle'}
                  onClick={() => {
                    const r = advance(idea.id)
                    toast(r.ok ? `${demand.id} is now ${r.value.status.toLowerCase()}.` : r.reason, r.ok ? 'success' : 'danger')
                  }}
                >
                  {demand.status === 'Raised' ? 'Start delivery' : 'Mark as delivered'}
                </Button>
              )}
            </div>
          ) : (
            <p className="text-sm text-fg-muted">{idea.status === 'Accepted' ? 'Accepted and ready for demand creation.' : 'No demand record: the idea has not been accepted.'}</p>
          )}
        </section>

        {(['Accepted', 'InImplementation', 'Implemented'] as string[]).includes(idea.status) && (
          <section aria-label="Benefits realization" className="mt-6">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Benefits realisation</h3>
              <Badge tone={BENEFIT_TONE[row.status]} size="sm" dot>
                {row.status}
              </Badge>
            </div>
            <table className="w-full text-sm">
              <caption className="sr-only">KPI and savings</caption>
              <tbody className="divide-y divide-border">
                <tr>
                  <th scope="row" className="py-1.5 text-left font-normal text-fg-muted">
                    {row.kpi.name}
                  </th>
                  <td className="py-1.5 text-right tabular">
                    {formatKpi(row.kpi.baseline, row.kpi.unit)} → target {formatKpi(row.kpi.target, row.kpi.unit)} · actual {formatKpi(row.actualKpi, row.kpi.unit)}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="py-1.5 text-left font-normal text-fg-muted">
                    Savings (₹ Cr a year)
                  </th>
                  <td className="py-1.5 text-right tabular">
                    expected {formatCr(row.expectedCr)} · actual {formatCr(row.actualCr)}
                  </td>
                </tr>
              </tbody>
            </table>
            <ProgressBar className="mt-3" value={Math.min(100, Math.round(row.realization * 100))} max={100} size="sm" label={`Benefit realisation ${pct(row.realization)}`} tone={row.status === 'Behind' ? 'danger' : row.status === 'At risk' ? 'warning' : 'success'} />
            {demand && row.idea.status === 'InImplementation' && <p className="mt-1 text-2xs text-fg-muted">{pct(row.elapsed)} of the planned timeline has passed.</p>}
            {row.entries.length > 0 && (
              <ol aria-label="Benefit entries" className="mt-3 space-y-1.5 text-xs text-fg-secondary">
                {[...row.entries].reverse().map((e) => (
                  <li key={e.id}>
                    <span className="font-medium">{formatDate(e.at)}</span> · {e.by}: {formatKpi(e.actualKpi, row.kpi.unit)}, {formatCr(e.actualSavingsCr)} a year. {e.note}
                  </li>
                ))}
              </ol>
            )}
            {canRecord ? (
              <Button size="sm" variant="primary" icon="rupee" className="mt-3" onClick={() => setRecording(true)}>
                Record actuals
              </Button>
            ) : (
              idea.status === 'Accepted' && <Alert tone="info" className="mt-3">Benefits are tracked once delivery starts.</Alert>
            )}
          </section>
        )}
      </Drawer>
      {recording && <RecordActualsModal row={row} onClose={() => setRecording(false)} />}
    </>
  )
}
