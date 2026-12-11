import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartCard } from '../../components/charts/ChartCard'
import { Confidence } from '../../components/ai/Confidence'
import { Card, CardHeader, StatCard } from '../../components/ui/Card'
import { Segmented } from '../../components/ui/Choice'
import { chartTheme } from '../../design/tokens'
import { daysAgo } from '../../domain/dates'
import { AGENT_BY_KEY } from '../../services/ai/governance/registry'
import type { AgentRun, ApprovalRequest } from '../../services/ai/governance/types'
import { useSession } from '../../store/sessionStore'
import { ROLE_BY_ID } from '../../app/roles'
import { TooltipBox } from '../workspace/WorkspaceCharts'
import { fmtTime } from './adminFormat'
import { RunStatusBadge } from './adminUi'

const axis = { stroke: chartTheme.axis, fontSize: chartTheme.tick, tickLine: false, axisLine: false } as const
const pct = (n: number) => `${Math.round(n * 100)}%`

export interface Overrides {
  /** Human decisions or scores that differed from the AI's advice. */
  count: number
  /** AI recommendations a person acted on. */
  of: number
}

/** Agent activity dashboard (S-20). */
export function Dashboard({ runs, approvals, overrides }: { runs: AgentRun[]; approvals: ApprovalRequest[]; overrides: Overrides }) {
  const navigate = useNavigate()
  const role = useSession((s) => s.role)
  const [days, setDays] = useState<'7' | '30'>('30')
  const from = daysAgo(Number(days) - 1)
  const inRange = useMemo(() => runs.filter((r) => r.at.slice(0, 10) >= from), [runs, from])
  const done = inRange.filter((r) => r.status === 'Succeeded' || r.status === 'Failed')
  const failed = inRange.filter((r) => r.status === 'Failed')
  const blocked = inRange.filter((r) => r.status === 'Blocked')
  const recovered = inRange.filter((r) => r.status === 'Succeeded' && r.retries > 0)
  const confs = inRange.filter((r) => r.confidence !== undefined)
  const avgConf = confs.length ? confs.reduce((n, r) => n + r.confidence!, 0) / confs.length : 0
  const low = confs.filter((r) => r.confidence! < AGENT_BY_KEY[r.agent].defaults.minConfidence)
  const pending = approvals.filter((a) => a.status === 'Pending')
  const mine = pending.filter((a) => a.approverRoles.includes(role))

  const perDay = Array.from({ length: Number(days) }, (_, n) => {
    const d = daysAgo(Number(days) - 1 - n)
    const list = inRange.filter((r) => r.at.slice(0, 10) === d)
    return { day: d.slice(5), Succeeded: list.filter((r) => r.status === 'Succeeded').length, Failed: list.filter((r) => r.status === 'Failed').length, Blocked: list.filter((r) => r.status === 'Blocked').length, Awaiting: list.filter((r) => r.status === 'Awaiting approval').length }
  })
  const byAgent = Object.entries(
    inRange.reduce<Record<string, { runs: number; failed: number }>>((m, r) => {
      const x = (m[r.agent] ??= { runs: 0, failed: 0 })
      x.runs++
      if (r.status === 'Failed') x.failed++
      return m
    }, {}),
  )
    .map(([k, v]) => ({ key: k, name: AGENT_BY_KEY[k as keyof typeof AGENT_BY_KEY].name, Runs: v.runs - v.failed, Failed: v.failed }))
    .sort((a, b) => b.Runs + b.Failed - (a.Runs + a.Failed))
  const bins = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((lo) => ({ band: `${Math.round(lo * 100)}–${Math.round(lo * 100) + 9}%`, Runs: confs.filter((r) => r.confidence! >= lo && r.confidence! < lo + 0.1 + (lo === 0.9 ? 0.1 : 0)).length }))
  const issues = inRange.filter((r) => r.status === 'Failed' || r.status === 'Blocked').slice(0, 8)

  return (
    <div className="space-y-[var(--layout-gap)]">
      <div className="flex justify-end">
        <Segmented<'7' | '30'> size="sm" ariaLabel="Period" value={days} onChange={setDays} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]} />
      </div>
      <div className="grid grid-cols-2 gap-[var(--layout-gap)] md:grid-cols-4 xl:grid-cols-7">
        <StatCard label="Agent runs" value={inRange.length.toLocaleString('en-IN')} icon="bot" hint={`${new Set(inRange.map((r) => r.agent)).size} agents active`} onClick={() => navigate('/admin?tab=logs')} />
        <StatCard label="Success rate" value={pct(done.length ? (done.length - failed.length) / done.length : 1)} icon="checkCircle" hint={`${recovered.length} recovered on retry`} />
        <StatCard label="Failures" value={failed.length} icon="alertCircle" hint="handled, none auto-decided" onClick={() => navigate('/admin?tab=logs&status=Failed')} />
        <StatCard label="Blocked by policy" value={blocked.length} icon="shield" hint="consequential or not permitted" onClick={() => navigate('/admin?tab=logs&status=Blocked')} />
        <StatCard label="Awaiting approval" value={pending.length} icon="clock" hint={mine.length ? `${mine.length} for you` : 'none for your role'} onClick={() => navigate('/admin?tab=approvals')} />
        <StatCard label="Avg confidence" value={pct(avgConf)} icon="target" hint={`${low.length} below threshold`} onClick={() => navigate('/admin?tab=logs&low=1')} />
        <StatCard label="Human overrides" value={overrides.count} icon="user" hint={`of ${overrides.of} AI recommendations acted on`} onClick={() => navigate('/admin?tab=audit&kind=human-override')} />
      </div>

      <ChartCard title="Agent runs per day" description="By outcome. Blocked runs are agents stopped by the guardrails." height={260} table={{ columns: ['Day', 'Succeeded', 'Failed', 'Blocked', 'Awaiting approval'], rows: perDay.map((d) => [d.day, d.Succeeded, d.Failed, d.Blocked, d.Awaiting]) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={perDay} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} stroke={chartTheme.grid} />
            <XAxis dataKey="day" {...axis} interval={days === '30' ? 3 : 0} />
            <YAxis {...axis} allowDecimals={false} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
            <Tooltip cursor={{ fill: '#f1f4f9' }} content={({ active, payload, label }) => (active && payload?.length ? <TooltipBox title={String(label)} lines={payload.map((p) => `${p.name}: ${p.value}`)} /> : null)} />
            <Bar dataKey="Succeeded" stackId="a" fill="#12b76a" />
            <Bar dataKey="Failed" stackId="a" fill="#f04438" />
            <Bar dataKey="Blocked" stackId="a" fill="#f79009" />
            <Bar dataKey="Awaiting" name="Awaiting approval" stackId="a" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-2">
        <ChartCard title="Runs by agent" description="Select a bar to open the agent." height={340} table={{ columns: ['Agent', 'Succeeded or other', 'Failed'], rows: byAgent.map((a) => [a.name, a.Runs, a.Failed]) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byAgent} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid horizontal={false} stroke={chartTheme.grid} />
              <XAxis type="number" {...axis} allowDecimals={false} />
              <YAxis type="category" dataKey="name" {...axis} width={170} tick={{ fill: chartTheme.axisLabel, fontSize: 11 }} interval={0} />
              <Tooltip cursor={{ fill: '#f1f4f9' }} content={({ active, payload }) => (active && payload?.length ? <TooltipBox title={String(payload[0].payload.name)} lines={payload.map((p) => `${p.name}: ${p.value}`)} /> : null)} />
              <Bar dataKey="Runs" stackId="a" fill="#4f46e5" cursor="pointer" onClick={(d) => navigate(`/admin/agents/${(d as unknown as { payload: { key: string } }).payload.key}`)} />
              <Bar dataKey="Failed" stackId="a" fill="#f04438" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Confidence distribution" description="AI outputs by confidence. Below each agent’s threshold, people are asked to verify." height={340} table={{ columns: ['Confidence', 'Runs'], rows: bins.map((b) => [b.band, b.Runs]) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bins} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} stroke={chartTheme.grid} />
              <XAxis dataKey="band" {...axis} />
              <YAxis {...axis} allowDecimals={false} />
              <Tooltip cursor={{ fill: '#f1f4f9' }} content={({ active, payload }) => (active && payload?.length ? <TooltipBox title={String(payload[0].payload.band)} lines={[`${payload[0].value} runs`]} /> : null)} />
              <Bar dataKey="Runs" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-2">
        <Card flush>
          <CardHeader divider title="Recent failures and blocked actions" icon="alertTriangle" description="How each was handled. No failure leads to an automatic outcome." />
          <ul className="divide-y divide-border">
            {issues.map((r) => (
              <li key={r.id} className="px-[var(--card-pad)] py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <RunStatusBadge status={r.status} />
                  <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate(`/admin/agents/${r.agent}`)}>
                    {AGENT_BY_KEY[r.agent].name}
                  </button>
                  <span className="ml-auto text-xs text-fg-muted tabular">{fmtTime(r.at)}</span>
                </div>
                <p className="mt-1 text-xs text-fg-secondary">{r.error?.message}</p>
                <p className="mt-0.5 text-xs text-fg-muted">Handled: {r.error?.handling}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card flush>
          <CardHeader divider title="Waiting for a person" icon="clock" description="Human approval checkpoints." />
          {pending.length === 0 ? (
            <p className="px-[var(--card-pad)] py-4 text-sm text-fg-muted">Nothing is waiting.</p>
          ) : (
            <ul className="divide-y divide-border">
              {pending.slice(0, 6).map((a) => (
                <li key={a.id} className="flex flex-col gap-1 px-[var(--card-pad)] py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{a.proposal}</span>
                    <Confidence value={a.confidence} threshold={AGENT_BY_KEY[a.agent].defaults.minConfidence} compact className="ml-auto" />
                  </div>
                  <p className="text-xs text-fg-muted">
                    {AGENT_BY_KEY[a.agent].name} · {a.target.id} · approver: {a.approverRoles.map((r) => ROLE_BY_ID[r].label).join(' or ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
