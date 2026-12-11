import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartCard } from '../../components/charts/ChartCard'
import { chartPalette, chartTheme } from '../../design/tokens'
import { formatCount } from '../../domain/format'
import { TooltipBox } from '../workspace/WorkspaceCharts'

const axis = { stroke: chartTheme.axis, fontSize: chartTheme.tick, tickLine: false, axisLine: false } as const

function payloadOf<T>(d: unknown): T | undefined {
  const x = d as { payload?: T } | undefined
  return x?.payload ?? (d as T | undefined)
}

export interface LifecycleBar {
  id: string
  label: string
  count: number
  valueCr: number
}

/** Ideas currently in each lifecycle stage; select a column to filter the portfolio. */
export function LifecycleChart({ data, selected, onSelect }: { data: LifecycleBar[]; selected: string; onSelect: (id: string) => void }) {
  return (
    <ChartCard
      title="Portfolio by lifecycle stage"
      description="Ideas in each stage today · select a column to filter"
      table={{ columns: ['Stage', 'Ideas', 'Potential (₹ Cr / yr)'], rows: data.map((d) => [d.label, d.count, d.valueCr.toFixed(1)]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke={chartTheme.grid} />
          <XAxis dataKey="label" {...axis} interval={0} tick={{ fill: chartTheme.axisLabel, fontSize: 11 }} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip cursor={{ fill: '#f1f4f9' }} content={({ active, payload }) => (active && payload?.[0] ? <TooltipBox title={String(payload[0].payload.label)} lines={[`${formatCount(Number(payload[0].value))} ideas`, `₹${(payload[0].payload as LifecycleBar).valueCr.toFixed(1)} Cr potential a year`, 'Click to filter']} /> : null)} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={32} cursor="pointer" onClick={(d) => { const p = payloadOf<LifecycleBar>(d); if (p) onSelect(p.id) }} label={{ position: 'top', fontSize: 11, fill: chartTheme.axisLabel }}>
            {data.map((d, i) => (
              <Cell key={d.id} fill={!selected || selected === d.id ? chartPalette[i % chartPalette.length] : '#e4e8f0'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export interface BenefitBar {
  id: string
  name: string
  potential: number
  realized: number
}

/** Potential vs realised value of approved ideas, by business function. */
export function BenefitsChart({ data, onSelect }: { data: BenefitBar[]; onSelect: (id: string) => void }) {
  const rows = [...data].sort((a, b) => b.potential - a.potential)
  const total = rows.reduce((s, r) => ({ p: s.p + r.potential, r: s.r + r.realized }), { p: 0, r: 0 })
  return (
    <ChartCard
      title="Potential vs realised benefits"
      description={`Approved ideas by business function · ₹ Cr a year · ${total.p ? Math.round((total.r / total.p) * 100) : 0}% realised overall`}
      table={{ columns: ['Function', 'Potential (₹ Cr)', 'Realised (₹ Cr)', 'Realised'], rows: rows.map((r) => [r.name, r.potential.toFixed(2), r.realized.toFixed(2), `${r.potential ? Math.round((r.realized / r.potential) * 100) : 0}%`]) }}
      height={300}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={chartTheme.grid} />
          <XAxis dataKey="name" {...axis} interval={0} tick={{ fill: chartTheme.axisLabel, fontSize: 10 }} tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)} />
          <YAxis {...axis} tickFormatter={(v: number) => `₹${v}`} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: '#f1f4f9' }}
            content={({ active, payload }) => {
              const r = active ? (payload?.[0]?.payload as BenefitBar | undefined) : undefined
              return r ? <TooltipBox title={r.name} lines={[`Potential ₹${r.potential.toFixed(2)} Cr`, `Realised ₹${r.realized.toFixed(2)} Cr (${r.potential ? Math.round((r.realized / r.potential) * 100) : 0}%)`, 'Click to filter']} /> : null
            }}
          />
          <Bar name="Potential" dataKey="potential" fill="#c7cdfe" radius={[4, 4, 0, 0]} barSize={16} cursor="pointer" onClick={(d) => { const p = payloadOf<BenefitBar>(d); if (p) onSelect(p.id) }} />
          <Bar name="Realised" dataKey="realized" fill="#12b76a" radius={[4, 4, 0, 0]} barSize={16} cursor="pointer" onClick={(d) => { const p = payloadOf<BenefitBar>(d); if (p) onSelect(p.id) }} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
