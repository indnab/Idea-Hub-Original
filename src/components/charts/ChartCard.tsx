import { useState, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { Segmented } from '../ui/Choice'

/**
 * Card for a chart, with a Chart / Table toggle so every chart has an accessible data view
 * (spec NFR-ACC-01).
 */
export function ChartCard({
  title,
  description,
  actions,
  table,
  children,
  className,
  height = 260,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  table: { columns: string[]; rows: (string | number)[][] }
  children: ReactNode
  className?: string
  height?: number
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  return (
    <Card className={className}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-fg-muted">{description}</p>}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          <Segmented size="sm" ariaLabel={`${title} view`} value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
        </div>
      </div>
      {view === 'chart' ? (
        <div style={{ height }} role="img" aria-label={`${title} chart. Switch to Table for the data.`}>
          {children}
        </div>
      ) : (
        <div className="ih-scroll overflow-auto" style={{ maxHeight: height }}>
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
              <tr>
                {table.columns.map((c, i) => (
                  <th key={c} scope="col" className={i ? 'px-3 py-2 text-right font-medium' : 'px-3 py-2 text-left font-medium'}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j} className={j ? 'px-3 py-2 text-right tabular' : 'px-3 py-2'}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
