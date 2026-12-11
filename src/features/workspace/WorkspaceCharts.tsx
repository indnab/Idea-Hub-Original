import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import { chartPalette, chartTheme } from '../../design/tokens'
import { ChartCard } from '../../components/charts/ChartCard'
import { formatCount } from '../../domain/format'
import type { Bubble, BubbleGroup, PortfolioStatus } from '../../domain/metrics'
import type { FunctionId, ThemeId } from '../../domain/types'
import { cx } from '../../lib/cx'

const axis = { stroke: chartTheme.axis, fontSize: chartTheme.tick, tickLine: false, axisLine: false } as const

function payloadOf<T>(d: unknown): T | undefined {
  const x = d as { payload?: T } | undefined
  return x?.payload ?? (d as T | undefined)
}

export function TooltipBox({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="max-w-xs rounded-lg bg-navy-900 px-3 py-2 text-xs text-white shadow-lg">
      <p className="font-semibold">{title}</p>
      {lines.map((l) => (
        <p key={l} className="text-white/80">
          {l}
        </p>
      ))}
    </div>
  )
}

/* ---------- Ideas by business function (horizontal bars, click to filter) ---------- */
export function FunctionChart({ data, selected, onSelect, title = 'Ideas by business function', description = 'Select a bar to filter the dashboard' }: { data: { id: FunctionId; name: string; count: number }[]; selected: string; onSelect: (id: FunctionId) => void; title?: string; description?: string }) {
  const rows = [...data].sort((a, b) => b.count - a.count)
  return (
    <ChartCard title={title} description={description} table={{ columns: ['Function', 'Ideas'], rows: rows.map((r) => [r.name, r.count]) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} stroke={chartTheme.grid} />
          <XAxis type="number" {...axis} allowDecimals={false} />
          <YAxis type="category" dataKey="name" {...axis} width={110} tick={{ fill: chartTheme.axisLabel, fontSize: 12 }} />
          <Tooltip cursor={{ fill: '#f1f4f9' }} content={({ active, payload }) => (active && payload?.[0] ? <TooltipBox title={String(payload[0].payload.name)} lines={[`${formatCount(Number(payload[0].value))} ideas`, 'Click to filter']} /> : null)} />
          <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={14} cursor="pointer" onClick={(d) => { const p = payloadOf<{ id: FunctionId }>(d); if (p) onSelect(p.id) }} label={{ position: 'right', fontSize: 11, fill: chartTheme.axisLabel }}>
            {rows.map((r) => (
              <Cell key={r.id} fill={!selected || selected === r.id ? chartPalette[0] : '#c7cdfe'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

const SHORT_THEME: Record<string, string> = {
  'Supply Chain': 'Supply',
  Sustainability: 'Green',
  'Customer Experience': 'CX',
  'Operational Excellence': 'Ops',
  'Digital & AI': 'Digital',
  'Product Innovation': 'Product',
  'Employee Experience': 'People',
}

/* ---------- Ideas by innovation theme (columns, click to filter) ---------- */
export function ThemeChart({ data, selected, onSelect, title = 'Ideas by innovation theme', description = 'Select a column to filter the dashboard' }: { data: { id: ThemeId; name: string; count: number }[]; selected: string; onSelect: (id: ThemeId) => void; title?: string; description?: string }) {
  return (
    <ChartCard title={title} description={description} table={{ columns: ['Theme', 'Ideas'], rows: data.map((r) => [r.name, r.count]) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke={chartTheme.grid} />
          <XAxis dataKey="name" {...axis} interval={0} tick={{ fill: chartTheme.axisLabel, fontSize: 11 }} tickFormatter={(v: string) => SHORT_THEME[v] ?? v} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip cursor={{ fill: '#f1f4f9' }} content={({ active, payload }) => (active && payload?.[0] ? <TooltipBox title={String(payload[0].payload.name)} lines={[`${formatCount(Number(payload[0].value))} ideas`, 'Click to filter']} /> : null)} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={28} cursor="pointer" onClick={(d) => { const p = payloadOf<{ id: ThemeId }>(d); if (p) onSelect(p.id) }} label={{ position: 'top', fontSize: 11, fill: chartTheme.axisLabel }}>
            {data.map((r, i) => (
              <Cell key={r.id} fill={!selected || selected === r.id ? chartPalette[i % chartPalette.length] : '#e4e8f0'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

/* ---------- Value vs feasibility (bubbles, click to open the idea) ---------- */
const GROUP_COLOR: Record<BubbleGroup, string> = { Shortlisted: '#0ea5e9', Evaluation: '#f59e0b', Approved: '#4f46e5', Delivering: '#12b76a' }

export function ValueFeasibilityChart({ bubbles, onOpen, description = 'Ideas from shortlisting onward · bubble size = potential value · select a bubble to open the idea' }: { bubbles: Bubble[]; onOpen: (id: string) => void; description?: string }) {
  const groups = Object.keys(GROUP_COLOR) as BubbleGroup[]
  const counts = { 'Quick win': 0, 'Strategic investment': 0, 'Fill-in': 0, Reconsider: 0 } as Record<Bubble['quadrant'], number>
  for (const b of bubbles) counts[b.quadrant]++
  return (
    <ChartCard
      title="Value vs feasibility"
      description={description}
      table={{ columns: ['Idea', 'Stage', 'Feasibility', 'Impact', 'Quadrant'], rows: [...bubbles].sort((a, b) => b.y - a.y).map((b) => [`${b.id} ${b.title}`, b.group, b.x.toFixed(1), b.y.toFixed(1), b.quadrant]) }}
      height={300}
      actions={
        <div className="hidden flex-wrap gap-2 xl:flex">
          {groups.map((g) => (
            <span key={g} className="inline-flex items-center gap-1 text-2xs text-fg-muted">
              <span className="size-2 rounded-full" style={{ background: GROUP_COLOR[g] }} /> {g}
            </span>
          ))}
        </div>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 16, bottom: 16, left: -8 }}>
          <CartesianGrid stroke={chartTheme.grid} />
          <ReferenceArea x1={3} x2={5} y1={3} y2={5} fill="#12b76a" fillOpacity={0.04} label={{ value: `Quick wins (${counts['Quick win']})`, position: 'insideTopRight', fontSize: 11, fill: '#027a48' }} />
          <ReferenceArea x1={1} x2={3} y1={3} y2={5} fill="#4f46e5" fillOpacity={0.04} label={{ value: `Strategic (${counts['Strategic investment']})`, position: 'insideTopLeft', fontSize: 11, fill: '#4338ca' }} />
          <ReferenceArea x1={3} x2={5} y1={1} y2={3} fillOpacity={0} label={{ value: `Fill-ins (${counts['Fill-in']})`, position: 'insideBottomRight', fontSize: 11, fill: chartTheme.axisLabel }} />
          <ReferenceArea x1={1} x2={3} y1={1} y2={3} fillOpacity={0} label={{ value: `Reconsider (${counts.Reconsider})`, position: 'insideBottomLeft', fontSize: 11, fill: chartTheme.axisLabel }} />
          <ReferenceLine x={3} stroke="#cfd5e1" strokeDasharray="4 4" />
          <ReferenceLine y={3} stroke="#cfd5e1" strokeDasharray="4 4" />
          <XAxis type="number" dataKey="x" domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} label={{ value: 'Feasibility', position: 'insideBottom', offset: -8, fontSize: 11, fill: chartTheme.axisLabel }} />
          <YAxis type="number" dataKey="y" domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} label={{ value: 'Business impact', angle: -90, position: 'insideLeft', offset: 20, fontSize: 11, fill: chartTheme.axisLabel }} />
          <ZAxis type="number" dataKey="z" range={[40, 420]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              const b = active ? (payload?.[0]?.payload as Bubble | undefined) : undefined
              return b ? <TooltipBox title={b.title} lines={[`${b.id} · ${b.group} · ${b.quadrant}`, `Feasibility ${b.x.toFixed(1)} · impact ${b.y.toFixed(1)}`, `Potential ₹${b.z.toFixed(2)} Cr`]} /> : null
            }}
          />
          {groups.map((g) => (
            <Scatter key={g} name={g} data={bubbles.filter((b) => b.group === g)} fill={GROUP_COLOR[g]} fillOpacity={0.7} stroke="#fff" cursor="pointer" onClick={(d) => { const p = payloadOf<Bubble>(d); if (p?.id) onOpen(p.id) }} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

/* ---------- Portfolio status (donut, click to open the filtered portfolio) ---------- */
const STATUS_COLOR: Record<PortfolioStatus, string> = { Submitted: '#0ea5e9', 'In evaluation': '#f59e0b', Approved: '#4f46e5', Implemented: '#12b76a', Parked: '#98a2b3', Rejected: '#f04438' }

export function PortfolioDonut({ data, onSelect }: { data: { status: PortfolioStatus; count: number }[]; onSelect: (s: PortfolioStatus) => void }) {
  const total = data.reduce((n, d) => n + d.count, 0)
  const rows = data.filter((d) => d.count > 0)
  return (
    <ChartCard title="Innovation portfolio status" description="Select a segment to open the ideas" table={{ columns: ['Status', 'Ideas', 'Share'], rows: rows.map((r) => [r.status, r.count, `${Math.round((r.count / Math.max(1, total)) * 100)}%`]) }} height={300}>
      <div className="flex h-full flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-[200px] w-full sm:h-full sm:w-1/2">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={rows} dataKey="count" nameKey="status" innerRadius="62%" outerRadius="92%" paddingAngle={1.5} stroke="none" cursor="pointer" onClick={(d) => { const p = payloadOf<{ status: PortfolioStatus }>(d); if (p?.status) onSelect(p.status) }}>
                {rows.map((r) => (
                  <Cell key={r.status} fill={STATUS_COLOR[r.status]} />
                ))}
              </Pie>
              <Tooltip content={({ active, payload }) => (active && payload?.[0] ? <TooltipBox title={String(payload[0].name)} lines={[`${formatCount(Number(payload[0].value))} ideas`, 'Click to open']} /> : null)} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tabular">{formatCount(total)}</span>
            <span className="text-xs text-fg-muted">ideas</span>
          </div>
        </div>
        <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2 sm:w-1/2 sm:grid-cols-1">
          {data.map((d) => (
            <li key={d.status}>
              <button type="button" onClick={() => onSelect(d.status)} className={cx('flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-gray-50', !d.count && 'opacity-50')}>
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: STATUS_COLOR[d.status] }} />
                <span className="flex-1 text-fg-secondary">{d.status}</span>
                <span className="font-medium tabular">{formatCount(d.count)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  )
}
