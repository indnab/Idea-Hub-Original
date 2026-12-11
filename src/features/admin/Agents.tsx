import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { can } from '../../app/permissions'
import { ROLES } from '../../app/roles'
import { Confidence } from '../../components/ai/Confidence'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Checkbox, Switch } from '../../components/ui/Choice'
import { Alert, EmptyState } from '../../components/ui/Feedback'
import { Field, Input, Select, Textarea } from '../../components/ui/Input'
import { toast } from '../../components/ui/toastStore'
import { cx } from '../../lib/cx'
import { CONSEQUENTIAL, validateConfig } from '../../services/ai/governance/policy'
import { AGENT_BY_KEY, AGENT_REGISTRY, APPROVAL_MODES, DATA_SCOPES, TOOLS, TOOL_BY_ID, type AgentConfig, type AgentKey, type ApprovalMode } from '../../services/ai/governance/registry'
import { configOf, useAgentOverrides, useAgentStore, useAllRuns, useGovEvents } from '../../store/agentStore'
import { useSession } from '../../store/sessionStore'
import { fmtTime, statsFor } from './adminFormat'
import { RunStatusBadge } from './adminUi'
import { RunsTable } from './Logs'

const pct = (n: number) => `${Math.round(n * 100)}%`
const KIND_LABEL = { read: 'Read', analyse: 'Analyse', draft: 'Draft', write: 'Write (needs approval)', consequential: 'Consequential (people only)' } as const

/** All agents and their configuration. */
export function AgentsTable() {
  const runs = useAllRuns()
  const overrides = useAgentOverrides()
  const navigate = useNavigate()
  return (
    <Card flush className="overflow-hidden">
      <div className="ih-scroll overflow-x-auto">
        <table className="w-full min-w-[1080px] text-sm">
          <caption className="sr-only">AI agents</caption>
          <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">Agent</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Purpose</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Status</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Permissions</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Tools</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Human approval</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Last 30 days</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {AGENT_REGISTRY.map((a) => {
              const cfg = configOf(a.key, overrides)
              const st = statsFor(runs, a.key)
              return (
                <tr key={a.key} className="cursor-pointer align-top hover:bg-[var(--table-row-hover)]" onClick={() => navigate(`/admin/agents/${a.key}`)} data-agent={a.key}>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2 font-medium text-fg">
                      <Icon name={a.icon} size={14} className="text-ai-600" /> {a.name}
                    </span>
                    <span className="block text-xs text-fg-muted">
                      {a.group} · {a.version}
                    </span>
                  </td>
                  <td className="max-w-[220px] px-3 py-3 text-xs text-fg-secondary">
                    <span className="line-clamp-3">{a.purpose}</span>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={cfg.enabled ? 'success' : 'neutral'} size="sm" dot>
                      {cfg.enabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="max-w-[170px] px-3 py-3 text-xs text-fg-secondary">
                    <span className="block">Reads: {cfg.scopes.join(', ')}</span>
                    <span className="block text-fg-muted">{cfg.roles.length === ROLES.length ? 'All roles' : `${cfg.roles.length} of ${ROLES.length} roles`}</span>
                  </td>
                  <td className="max-w-[210px] px-3 py-3">
                    <span className="flex flex-wrap gap-1">
                      {cfg.tools.map((t) => (
                        <Badge key={t} size="sm" tone={TOOL_BY_ID[t].kind === 'write' ? 'warning' : 'neutral'}>
                          {TOOL_BY_ID[t].name}
                        </Badge>
                      ))}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs">{cfg.approval}</td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap">
                    <span className="block font-medium tabular">
                      {st.runs} runs · {pct(st.success)} success
                    </span>
                    <span className="text-fg-muted">
                      {st.failed} failed · {st.blocked} blocked
                    </span>
                    {st.last && (
                      <span className="mt-1 flex items-center gap-1">
                        <RunStatusBadge status={st.last.status} />
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/** /admin/agents/:key. Configuration, execution history and change log for one agent. */
export function AgentDetailPage() {
  const { key } = useParams()
  const entry = AGENT_BY_KEY[key as AgentKey]
  const role = useSession((s) => s.role)
  const runs = useAllRuns()
  const events = useGovEvents()
  const overrides = useAgentOverrides()
  const updateConfig = useAgentStore((s) => s.updateConfig)
  const navigate = useNavigate()
  const manage = can(role, 'agents.manage')
  const current = entry ? configOf(entry.key, overrides) : undefined
  const [draft, setDraft] = useState<AgentConfig | undefined>(current)
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  if (!entry || !current || !draft) {
    return (
      <Page>
        <Card>
          <EmptyState icon="bot" title="Agent not found" action={<Button onClick={() => navigate('/admin?tab=agents')}>Back to agents</Button>} />
        </Card>
      </Page>
    )
  }
  const st = statsFor(runs, entry.key)
  const mine = runs.filter((r) => r.agent === entry.key)
  const changed = JSON.stringify(draft) !== JSON.stringify(current)
  const problems = validateConfig(draft, reason)
  const history = events.filter((e) => e.agent === entry.key)
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const save = () => {
    setTried(true)
    if (problems.length) return
    const r = updateConfig(entry.key, draft, reason)
    if (!r.ok) return toast(r.reason, 'danger')
    toast(`${entry.name} updated. The change is in the audit trail.`, 'success')
    setReason('')
    setTried(false)
  }
  const ov = overrides[entry.key]

  return (
    <Page
      header={{
        title: entry.name,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'AI Governance', to: '/admin' }, { label: 'Agents', to: '/admin?tab=agents' }, { label: entry.name }],
        meta: (
          <Badge tone={current.enabled ? 'success' : 'neutral'} dot>
            {current.enabled ? 'Enabled' : 'Disabled'}
          </Badge>
        ),
        description: `${entry.group} · ${entry.version} · owner ${entry.owner}${ov ? ` · last changed by ${ov.changedBy} ${fmtTime(ov.changedAt)}` : ' · default configuration'}`,
      }}
    >
      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-[var(--layout-gap)]">
          <Card>
            <p className="text-sm text-fg-secondary">{entry.purpose}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-fg-muted">
              <Icon name="shield" size={13} className="mt-0.5 shrink-0" /> Takes effect in: {entry.enforcedIn}. Output is advisory; the agent cannot approve, reject or decide.
            </p>
          </Card>

          <Card>
            <CardHeader title="Configuration" icon="settings" description={manage ? 'Changes need a reason and are recorded in the audit trail.' : 'Read only: only an Administrator can change agent configuration.'} />
            <fieldset disabled={!manage} className="space-y-6">
              <Switch checked={draft.enabled} onChange={(v) => setDraft({ ...draft, enabled: v })} label={draft.enabled ? 'Enabled' : 'Disabled'} description="A disabled agent doesn’t run; features that use it say so instead of guessing." />

              <div>
                <p className="mb-2 text-sm font-medium text-fg-secondary">Who can use it (role-based access)</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Allowed roles">
                  {ROLES.map((r) => (
                    <Checkbox key={r.id} label={r.label} checked={draft.roles.includes(r.id)} onChange={() => setDraft({ ...draft, roles: toggle(draft.roles, r.id) })} />
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-fg-secondary">Data it may read</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Data scopes">
                  {DATA_SCOPES.map((d) => (
                    <Checkbox key={d} label={d} checked={draft.scopes.includes(d)} onChange={() => setDraft({ ...draft, scopes: toggle(draft.scopes, d) })} />
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-fg-secondary">Tools</p>
                <div className="space-y-3" role="group" aria-label="Tools">
                  {(['read', 'analyse', 'draft', 'write', 'consequential'] as const).map((kind) => (
                    <div key={kind}>
                      <p className={cx('mb-1 text-2xs font-semibold tracking-wide uppercase', kind === 'consequential' ? 'text-danger-700' : 'text-fg-subtle')}>{KIND_LABEL[kind]}</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {TOOLS.filter((t) => t.kind === kind).map((t) => {
                          const locked = CONSEQUENTIAL.includes(t.id)
                          return (
                            <div key={t.id} className={cx('rounded-lg border p-2', locked ? 'border-danger-100 bg-danger-50/40' : 'border-border')}>
                              <Checkbox label={t.name} description={locked ? 'Never assignable: consequential decisions stay with people.' : t.description} checked={draft.tools.includes(t.id)} disabled={locked || !manage} onChange={() => setDraft({ ...draft, tools: toggle(draft.tools, t.id) })} data-tool={t.id} />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Human approval" hint="Write tools always wait for a person; advisory-only agents can’t write at all.">
                  {(p) => <Select id={p.id} value={draft.approval} onChange={(e) => setDraft({ ...draft, approval: e.target.value as ApprovalMode })} options={APPROVAL_MODES.map((m) => ({ value: m, label: m }))} />}
                </Field>
                <Field label="Confidence threshold" hint="Outputs below it are flagged for human review (30–95%).">
                  {(p) => <Input id={p.id} type="number" min={30} max={95} step={5} value={String(Math.round(draft.minConfidence * 100))} onChange={(e) => setDraft({ ...draft, minConfidence: Number(e.target.value) / 100 })} trailing={<span className="pr-1 text-xs text-fg-muted">%</span>} />}
                </Field>
              </div>

              {manage && (
                <Field label="Reason for the change" required>
                  {(p) => <Textarea id={p.id} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Finance agent paused while the v3 scoring guidance is reviewed." />}
                </Field>
              )}
            </fieldset>
            {manage && (
              <>
                {tried && problems.length > 0 && (
                  <Alert tone="danger" className="mt-4" title="Can’t save">
                    <ul className="list-disc pl-4">
                      {problems.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="secondary" disabled={!changed} onClick={() => (setDraft(current), setTried(false))}>
                    Discard
                  </Button>
                  <Button variant="primary" disabled={!changed} onClick={save}>
                    Save configuration
                  </Button>
                </div>
              </>
            )}
          </Card>

          <Card flush className="overflow-hidden">
            <CardHeader divider title="Execution history" icon="history" description={`${mine.length} runs recorded`} />
            <RunsTable runs={mine} pageSize={20} hideAgent />
          </Card>
        </div>

        <div className="min-w-0 space-y-[var(--layout-gap)]">
          <Card>
            <CardHeader title="Last 30 days" icon="barChart" />
            <dl className="space-y-2 text-sm">
              {[
                ['Runs', String(st.runs)],
                ['Success rate', pct(st.success)],
                ['Failed', String(st.failed)],
                ['Blocked by policy', String(st.blocked)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="text-fg-muted">{k}</dt>
                  <dd className="font-medium tabular">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Average confidence</dt>
                <dd>
                  <Confidence value={st.avgConf} threshold={current.minConfidence} compact />
                </dd>
              </div>
            </dl>
          </Card>
          <Card>
            <CardHeader title="Change history" icon="history" />
            {history.length === 0 ? (
              <p className="text-sm text-fg-muted">No changes or governance events yet.</p>
            ) : (
              <ol className="space-y-3 text-sm" aria-label="Agent change history">
                {history.slice(0, 12).map((e) => (
                  <li key={e.id}>
                    <p className="text-xs text-fg-muted">
                      {fmtTime(e.at)} · {e.actor}
                    </p>
                    <p className="text-fg-secondary">{e.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </Page>
  )
}
