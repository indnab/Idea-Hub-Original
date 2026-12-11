import { Fragment, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Confidence } from '../../components/ai/Confidence'
import { Icon } from '../../components/icons/Icon'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Checkbox } from '../../components/ui/Choice'
import { EmptyState } from '../../components/ui/Feedback'
import { SearchInput, Select } from '../../components/ui/Input'
import { liveSearchParams } from '../../lib/urlParams'
import { AGENT_BY_KEY, AGENT_REGISTRY, TOOL_BY_ID } from '../../services/ai/governance/registry'
import type { AgentRun, RunStatus } from '../../services/ai/governance/types'
import { configOf, useAgentOverrides } from '../../store/agentStore'
import { fmtMs, fmtTime } from './adminFormat'
import { RunStatusBadge, SourceList } from './adminUi'

const TARGET_TO = (r: AgentRun) => (r.target?.kind === 'idea' ? `/ideas/${r.target.id}` : r.target?.kind === 'ideahub' ? `/discover/${r.target.id}` : r.target?.kind === 'knowledge' ? `/knowledge/${r.target.id}` : undefined)

/** Execution log table with expandable detail: output, sources, tools, confidence and error handling. */
export function RunsTable({ runs, pageSize = 50, hideAgent }: { runs: AgentRun[]; pageSize?: number; hideAgent?: boolean }) {
  const overrides = useAgentOverrides()
  const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState(pageSize)
  if (!runs.length) return <EmptyState icon="history" title="No runs match" />
  return (
    <>
      <div className="ih-scroll overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <caption className="sr-only">Agent execution log</caption>
          <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
            <tr>
              <th scope="col" className="w-8 px-2" />
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Time</th>
              {!hideAgent && <th scope="col" className="px-3 py-2.5 text-left font-medium">Agent</th>}
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Triggered by</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Target</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Status</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Confidence</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Sources</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {runs.slice(0, shown).map((r) => {
              const expanded = open === r.id
              const to = TARGET_TO(r)
              return (
                <Fragment key={r.id}>
                  <tr className="cursor-pointer hover:bg-[var(--table-row-hover)]" onClick={() => setOpen(expanded ? null : r.id)} data-run={r.id} aria-expanded={expanded}>
                    <td className="px-2 text-fg-subtle">
                      <Icon name={expanded ? 'chevronDown' : 'chevronRight'} size={14} />
                    </td>
                    <td className="px-3 py-2 text-xs whitespace-nowrap text-fg-muted tabular">
                      {fmtTime(r.at)}
                      {r.live && (
                        <Badge size="sm" tone="primary" className="ml-1">
                          live
                        </Badge>
                      )}
                    </td>
                    {!hideAgent && <td className="px-3 py-2 font-medium whitespace-nowrap">{AGENT_BY_KEY[r.agent].name}</td>}
                    <td className="px-3 py-2 text-xs whitespace-nowrap">
                      {r.triggeredBy}
                      <span className="block text-fg-muted">{r.trigger}</span>
                    </td>
                    <td className="max-w-[260px] px-3 py-2 text-xs">
                      <span className="line-clamp-2">{r.target ? `${r.target.kind === 'question' ? '“' : `${r.target.id} `}${r.target.title}${r.target.kind === 'question' ? '”' : ''}` : '—'}</span>
                    </td>
                    <td className="px-3 py-2">
                      <RunStatusBadge status={r.status} />
                      {r.retries > 0 && <span className="block text-2xs text-fg-muted">{r.retries} retry</span>}
                    </td>
                    <td className="px-3 py-2">
                      <Confidence value={r.confidence} threshold={configOf(r.agent, overrides).minConfidence} compact />
                    </td>
                    <td className="px-3 py-2 text-right tabular">{r.sources.length}</td>
                    <td className="px-3 py-2 text-right text-xs whitespace-nowrap text-fg-muted tabular">{fmtMs(r.durationMs)}</td>
                  </tr>
                  {expanded && (
                    <tr className="bg-gray-25">
                      <td />
                      <td colSpan={hideAgent ? 7 : 8} className="px-3 py-3">
                        <div className="grid gap-4 text-xs lg:grid-cols-2">
                          <div className="space-y-2">
                            <p>
                              <span className="font-semibold text-fg">Output</span> <span className="text-fg-muted">({AGENT_BY_KEY[r.agent].name} {r.agentVersion}, run {r.id})</span>
                            </p>
                            <p className="text-sm text-fg-secondary">{r.output}</p>
                            <p className="text-fg-muted">Tools: {r.tools.length ? r.tools.map((t) => TOOL_BY_ID[t]?.name ?? t).join(', ') : 'none'}</p>
                            {to && (
                              <Link to={to} className="inline-flex items-center gap-1 font-medium text-link hover:underline">
                                Open target <Icon name="arrowRight" size={12} />
                              </Link>
                            )}
                          </div>
                          <div className="space-y-2">
                            <p className="font-semibold text-fg">Sources (attribution)</p>
                            <SourceList sources={r.sources} max={10} />
                            {r.confidence !== undefined && <Confidence value={r.confidence} threshold={configOf(r.agent, overrides).minConfidence} />}
                            {r.error && (
                              <div className={r.status === 'Succeeded' ? 'rounded-md bg-warning-50 p-2' : 'rounded-md bg-danger-50 p-2'} aria-label="Error handling">
                                <p className="font-semibold text-fg">
                                  {r.error.code}: {r.error.message}
                                </p>
                                <p className="mt-0.5 text-fg-secondary">Handling: {r.error.handling}</p>
                              </div>
                            )}
                            {r.approvalId && (
                              <Link to="/admin?tab=approvals" className="font-medium text-link hover:underline">
                                Approval {r.approvalId}
                              </Link>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {runs.length > shown && (
        <div className="border-t border-border p-3 text-center">
          <Button size="sm" variant="secondary" onClick={() => setShown((n) => n + pageSize)}>
            Show more ({runs.length - shown} more)
          </Button>
        </div>
      )}
    </>
  )
}

const STATUSES: RunStatus[] = ['Succeeded', 'Failed', 'Blocked', 'Awaiting approval']

/** Agent execution logs with filters (kept in the URL so dashboard numbers link here). */
export function LogsTab({ runs }: { runs: AgentRun[] }) {
  const [params, setParams] = useSearchParams()
  const overrides = useAgentOverrides()
  const agent = params.get('agent') ?? ''
  const status = (params.get('status') ?? '') as RunStatus | ''
  const low = params.get('low') === '1'
  const [q, setQ] = useState('')
  const setP = (k: string, v: string) =>
    setParams(() => {
      const n = liveSearchParams()
      if (v) n.set(k, v)
      else n.delete(k)
      return n
    }, { replace: true })
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = runs.filter(
    (r) =>
      (!agent || r.agent === agent) &&
      (!status || r.status === status) &&
      (!low || (r.confidence !== undefined && r.confidence < configOf(r.agent, overrides).minConfidence)) &&
      words.every((w) => `${r.id} ${r.output} ${r.target?.id ?? ''} ${r.target?.title ?? ''} ${r.triggeredBy} ${r.error?.message ?? ''}`.toLowerCase().includes(w)),
  )
  return (
    <Card flush className="overflow-hidden">
      <div className="grid gap-3 border-b border-border p-[var(--card-pad)] sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput aria-label="Search runs" placeholder="Search output, target or person" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Agent" value={agent} onChange={(e) => setP('agent', e.target.value)} options={[{ value: '', label: 'All agents' }, ...AGENT_REGISTRY.map((a) => ({ value: a.key, label: a.name }))]} />
        <Select aria-label="Status" value={status} onChange={(e) => setP('status', e.target.value)} options={[{ value: '', label: 'Any status' }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
        <div className="flex items-center">
          <Checkbox label="Below confidence threshold" checked={low} onChange={(e) => setP('low', e.target.checked ? '1' : '')} />
        </div>
      </div>
      <p className="px-[var(--card-pad)] py-2 text-xs text-fg-muted" aria-live="polite">
        {list.length.toLocaleString('en-IN')} runs · select a row for output, sources and error handling
      </p>
      <RunsTable runs={list} />
    </Card>
  )
}
