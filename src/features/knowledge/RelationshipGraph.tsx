import { useNavigate } from 'react-router-dom'

export type NodeKind = 'function' | 'technology' | 'idea' | 'initiative' | 'knowledge'

export interface GraphGroup {
  kind: NodeKind
  label: string
  nodes: { id: string; label: string; to?: string; weight?: number }[]
}

const COLOR: Record<NodeKind, string> = { function: '#0ea5e9', technology: '#8b5cf6', idea: '#f59e0b', initiative: '#12b76a', knowledge: '#4f46e5' }

const W = 760
const H = 460
const RX = 230
const RY = 165
/** More nodes than this become unreadable; the full list is shown below the map. */
const MAX_NODES = 18

/**
 * Radial relationship map: the selected item in the centre, connected functions, technologies,
 * ideas, initiatives and knowledge around it. Nodes are buttons, and the same relationships are
 * listed for screen readers.
 */
export function RelationshipGraph({ center, groups, label }: { center: string; groups: GraphGroup[]; label: string }) {
  const navigate = useNavigate()
  const all = groups.flatMap((g) => g.nodes.map((n) => ({ ...n, kind: g.kind })))
  // Keep every group represented when trimming: take nodes round-robin across groups.
  const queues = groups.map((g) => g.nodes.map((n) => ({ ...n, kind: g.kind })))
  const nodes: typeof all = []
  while (nodes.length < Math.min(MAX_NODES, all.length)) for (const q of queues) if (q.length && nodes.length < MAX_NODES) nodes.push(q.shift()!)
  const order = new Map(groups.map((g, n) => [g.kind, n]))
  nodes.sort((a, b) => order.get(a.kind)! - order.get(b.kind)!)
  if (!nodes.length) return <p className="text-sm text-fg-muted">No relationships recorded yet.</p>
  const cx = W / 2
  const cy = H / 2
  const max = Math.max(1, ...nodes.map((n) => n.weight ?? 1))
  const placed = nodes.map((n, i) => {
    const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2
    return { ...n, x: cx + Math.cos(a) * RX, y: cy + Math.sin(a) * RY, a, r: 5 + ((n.weight ?? 1) / max) * 7 }
  })
  const trunc = (s: string) => (s.length > 24 ? `${s.slice(0, 23)}…` : s)
  return (
    <figure aria-label={label}>
      <div className="flex flex-wrap gap-3 pb-2">
        {groups
          .filter((g) => g.nodes.length)
          .map((g) => (
            <span key={g.kind} className="inline-flex items-center gap-1.5 text-2xs text-fg-muted">
              <span className="size-2.5 rounded-full" style={{ background: COLOR[g.kind] }} /> {g.label} ({g.nodes.length})
            </span>
          ))}
      </div>
      <div className="ih-scroll overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-[760px] min-w-[560px]" aria-hidden="true">
          {placed.map((n) => (
            <line key={`l-${n.kind}-${n.id}`} x1={cx} y1={cy} x2={n.x} y2={n.y} stroke={COLOR[n.kind]} strokeOpacity={0.35} strokeWidth={1 + ((n.weight ?? 1) / max) * 2} />
          ))}
          <circle cx={cx} cy={cy} r={22} fill="#0f1a3d" />
          <text x={cx} y={cy + 40} textAnchor="middle" fontSize={12} fontWeight={600} fill="#101828">
            {trunc(center)}
          </text>
          <text x={cx} y={cy + 4} textAnchor="middle" fontSize={11} fill="#fff">
            ●
          </text>
          {placed.map((n) => {
            const right = Math.cos(n.a) >= 0
            const vertical = Math.abs(Math.sin(n.a)) > 0.93
            const top = Math.sin(n.a) < 0
            return (
              <g key={`n-${n.kind}-${n.id}`} className={n.to ? 'cursor-pointer' : undefined} onClick={() => n.to && navigate(n.to)}>
                <circle cx={n.x} cy={n.y} r={n.r} fill={COLOR[n.kind]} stroke="#fff" strokeWidth={2} />
                <text x={vertical ? n.x : n.x + (right ? n.r + 5 : -n.r - 5)} y={vertical ? n.y + (top ? -n.r - 6 : n.r + 14) : n.y + 4} textAnchor={vertical ? 'middle' : right ? 'start' : 'end'} fontSize={11} fill="#344054">
                  {trunc(n.label)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`${label}: connected records`}>
        {all.map((n) => (
          <li key={`b-${n.kind}-${n.id}`}>
            {n.to ? (
              <button type="button" onClick={() => navigate(n.to!)} className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-2xs text-fg-secondary hover:border-primary-300" data-node-kind={n.kind}>
                <span className="size-1.5 rounded-full" style={{ background: COLOR[n.kind] }} />
                {n.label}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-gray-50 px-2 py-0.5 text-2xs text-fg-muted" data-node-kind={n.kind}>
                <span className="size-1.5 rounded-full" style={{ background: COLOR[n.kind] }} />
                {n.label}
              </span>
            )}
          </li>
        ))}
      </ul>
    </figure>
  )
}
