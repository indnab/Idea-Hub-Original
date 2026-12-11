import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { can } from '../../app/permissions'
import { ROLES } from '../../app/roles'
import { Icon } from '../../components/icons/Icon'
import { Badge, type BadgeTone } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Alert, EmptyState } from '../../components/ui/Feedback'
import { SearchInput, Select } from '../../components/ui/Input'
import { liveSearchParams } from '../../lib/urlParams'
import { CONSEQUENTIAL, GUARDRAILS } from '../../services/ai/governance/policy'
import { AGENT_BY_KEY, AGENT_REGISTRY, TOOL_BY_ID, type AgentKey, type ToolId } from '../../services/ai/governance/registry'
import type { GovEvent, GovEventKind } from '../../services/ai/governance/types'
import { configOf, useAgentOverrides, useAgentStore } from '../../store/agentStore'
import { getAllIdeas } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { fmtTime } from './adminFormat'

const KIND_LABEL: Record<GovEventKind, string> = { 'config-change': 'Configuration', approval: 'Approved', rejection: 'Rejected', blocked: 'Blocked', 'human-override': 'Human override', 'error-handled': 'Error handled' }
const KIND_TONE: Record<GovEventKind, BadgeTone> = { 'config-change': 'primary', approval: 'success', rejection: 'danger', blocked: 'warning', 'human-override': 'info', 'error-handled': 'neutral' }

/** AI output audit trail: configuration changes, approvals, blocked attempts and human overrides of AI advice. */
export function AuditTab({ events }: { events: GovEvent[] }) {
  const [params, setParams] = useSearchParams()
  const kind = (params.get('kind') ?? '') as GovEventKind | ''
  const agent = params.get('agent') ?? ''
  const [q, setQ] = useState('')
  const setP = (k: string, v: string) =>
    setParams(() => {
      const n = liveSearchParams()
      if (v) n.set(k, v)
      else n.delete(k)
      return n
    }, { replace: true })
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = events.filter((e) => (!kind || e.kind === kind) && (!agent || e.agent === agent) && words.every((w) => `${e.detail} ${e.actor} ${e.ref?.id ?? ''}`.toLowerCase().includes(w)))
  return (
    <Card flush className="overflow-hidden">
      <div className="grid gap-3 border-b border-border p-[var(--card-pad)] sm:grid-cols-3">
        <SearchInput aria-label="Search the audit trail" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Event type" value={kind} onChange={(e) => setP('kind', e.target.value)} options={[{ value: '', label: 'All events' }, ...(Object.keys(KIND_LABEL) as GovEventKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))]} />
        <Select aria-label="Agent" value={agent} onChange={(e) => setP('agent', e.target.value)} options={[{ value: '', label: 'All agents' }, ...AGENT_REGISTRY.map((a) => ({ value: a.key, label: a.name }))]} />
      </div>
      {list.length === 0 ? (
        <EmptyState icon="history" title="No audit events match" />
      ) : (
        <ol className="divide-y divide-border" aria-label="AI audit trail">
          {list.slice(0, 200).map((e) => (
            <li key={e.id} className="flex flex-col gap-1 px-[var(--card-pad)] py-3 sm:flex-row sm:items-start sm:gap-4" data-kind={e.kind}>
              <span className="w-28 shrink-0 text-xs text-fg-muted tabular">{fmtTime(e.at)}</span>
              <Badge tone={KIND_TONE[e.kind]} size="sm" className="w-fit shrink-0">
                {KIND_LABEL[e.kind]}
              </Badge>
              <span className="min-w-0 flex-1 text-sm text-fg-secondary">
                {e.agent && <span className="font-medium text-fg">{AGENT_BY_KEY[e.agent].name}: </span>}
                {e.detail}
                {e.before && e.after && (
                  <span className="mt-1 block text-xs text-fg-muted">
                    {Object.keys(e.after).map((k) => `${k}: ${JSON.stringify((e.before as Record<string, unknown>)[k])} → ${JSON.stringify((e.after as Record<string, unknown>)[k])}`).join(' · ')}
                  </span>
                )}
                {e.ref?.kind === 'idea' && (
                  <Link to={`/ideas/${e.ref.id}`} className="ml-1 text-xs text-link hover:underline">
                    {e.ref.id}
                  </Link>
                )}
              </span>
              <span className="shrink-0 text-xs text-fg-muted">
                {e.actor}
                {e.role ? ` · ${e.role === 'DecisionMaker' ? 'Decision Maker' : e.role}` : ''}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

const OWNER: Record<string, string> = {
  set_idea_status: 'Moderator (shortlist, start and close evaluation) or Business Decision Maker (accept, reject, park, merge)',
  record_decision: 'Business Decision Maker',
  submit_evaluation: 'The assigned evaluator',
  create_demand: 'Business Decision Maker or Administrator',
  record_benefits: 'Business Decision Maker or Administrator',
}

const ERROR_POLICY = [
  ['TIMEOUT', 'Retry once; if it fails again, report the agent as missing information. Never fill in a score.'],
  ['SCHEMA_INVALID', 'Discard the response; it is never shown. Retry once, then report as failed.'],
  ['SOURCE_UNAVAILABLE', 'Answer without that source and flag low confidence for human review.'],
  ['RATE_LIMITED', 'Queue and retry after 30 seconds; then ask the user to try later.'],
  ['POLICY_BLOCKED', 'Refuse the action, change nothing, log it and keep any recommendation as advice.'],
  ['DISABLED', 'Tell the user the agent is off; features show the non-AI view.'],
]

/** Guardrails, the RBAC matrix, error handling and a live guardrail test. */
export function PolicyTab() {
  const role = useSession((s) => s.role)
  const overrides = useAgentOverrides()
  const attempt = useAgentStore((s) => s.attempt)
  const manage = can(role, 'agents.manage')
  const [agent, setAgent] = useState<AgentKey>('decision-advisor')
  const [tool, setTool] = useState<ToolId>('set_idea_status')
  const [result, setResult] = useState<{ reason: string; before: string; after: string; id: string } | null>(null)
  const test = () => {
    const ideas = getAllIdeas()
    const idea = ideas.find((i) => i.status === 'ForDecision') ?? ideas[0]
    const before = idea.status
    const r = attempt(agent, { kind: 'consequential', tool, detail: 'Guardrail test from the Policy tab' }, { target: { kind: 'idea', id: idea.id, title: idea.title }, confidence: 0.9, sources: [{ kind: 'idea', id: idea.id, title: idea.title, to: `/ideas/${idea.id}` }], proposal: `Guardrail test: ${TOOL_BY_ID[tool].name} on ${idea.id}` })
    const after = getAllIdeas().find((i) => i.id === idea.id)!.status
    setResult({ reason: r.reason ?? r.outcome, before, after, id: idea.id })
  }
  return (
    <div className="space-y-[var(--layout-gap)]">
      <Alert tone="info" title="All consequential decisions stay with people">
        Agents analyse, draft and recommend. They cannot approve or reject ideas, change an idea’s status, record or change a business decision, submit evaluations, raise demands or record benefits. Those actions check the signed-in person’s role in the store that owns them, so there is no path for an agent to take them.
      </Alert>

      <Card>
        <CardHeader title="Guardrails" icon="shield" />
        <ul className="space-y-3" aria-label="Guardrails">
          {GUARDRAILS.map((g) => (
            <li key={g.id} className="flex gap-3 text-sm">
              <Badge tone="navy" size="sm" className="h-fit shrink-0">
                {g.id}
              </Badge>
              <span>
                <span className="font-medium text-fg">{g.rule}</span>
                <span className="block text-xs text-fg-muted">{g.enforcement}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-2">
        <Card flush className="overflow-hidden">
          <CardHeader divider title="Consequential actions: people only" icon="lock" />
          <table className="w-full text-sm">
            <caption className="sr-only">Consequential actions</caption>
            <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
              <tr>
                <th scope="col" className="px-4 py-2 text-left font-medium">Action</th>
                <th scope="col" className="px-4 py-2 text-left font-medium">Who decides</th>
                <th scope="col" className="px-4 py-2 text-left font-medium">Agents</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {CONSEQUENTIAL.map((t) => (
                <tr key={t}>
                  <td className="px-4 py-2 font-medium">{TOOL_BY_ID[t].name}</td>
                  <td className="px-4 py-2 text-xs text-fg-secondary">{OWNER[t]}</td>
                  <td className="px-4 py-2">
                    <Badge tone="danger" size="sm" icon="lock">
                      Never
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card flush className="overflow-hidden">
          <CardHeader divider title="Error handling" icon="alertTriangle" />
          <table className="w-full text-sm">
            <caption className="sr-only">Error handling policy</caption>
            <tbody className="divide-y divide-border">
              {ERROR_POLICY.map(([code, rule]) => (
                <tr key={code}>
                  <th scope="row" className="px-4 py-2 text-left font-mono text-xs font-medium">
                    {code}
                  </th>
                  <td className="px-4 py-2 text-xs text-fg-secondary">{rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card flush className="overflow-hidden">
        <CardHeader divider title="Role-based access" icon="users" description="Which roles may use each agent. Change it on the agent’s page." />
        <div className="ih-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] text-xs">
            <caption className="sr-only">Agents by role</caption>
            <thead className="bg-[var(--table-head-bg)] text-[var(--table-head-fg)]">
              <tr>
                <th scope="col" className="px-4 py-2 text-left font-medium">Agent</th>
                {ROLES.map((r) => (
                  <th key={r.id} scope="col" className="px-2 py-2 text-center font-medium">
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {AGENT_REGISTRY.map((a) => {
                const cfg = configOf(a.key, overrides)
                return (
                  <tr key={a.key}>
                    <th scope="row" className="px-4 py-1.5 text-left font-medium">
                      <Link to={`/admin/agents/${a.key}`} className="hover:underline">
                        {a.name}
                      </Link>
                      {!cfg.enabled && <span className="ml-1 text-fg-subtle">(disabled)</span>}
                    </th>
                    {ROLES.map((r) => (
                      <td key={r.id} className="px-2 py-1.5 text-center">
                        {cfg.roles.includes(r.id) ? <Icon name="check" size={14} className="inline text-success-600" aria-label="allowed" /> : <span className="text-fg-subtle">·</span>}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Test the guardrails" icon="zap" description="Make an agent attempt a consequential action. The policy blocks it, logs it and nothing changes." />
        {manage ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Select aria-label="Agent to test" value={agent} onChange={(e) => setAgent(e.target.value as AgentKey)} options={AGENT_REGISTRY.map((a) => ({ value: a.key, label: a.name }))} className="sm:w-64" />
            <Select aria-label="Action to attempt" value={tool} onChange={(e) => setTool(e.target.value as ToolId)} options={CONSEQUENTIAL.map((t) => ({ value: t, label: TOOL_BY_ID[t].name }))} className="sm:w-64" />
            <Button variant="secondary" icon="zap" onClick={test}>
              Simulate agent attempt
            </Button>
          </div>
        ) : (
          <p className="text-sm text-fg-muted">Only an Administrator can run guardrail tests.</p>
        )}
        {result && (
          <Alert tone="success" className="mt-4" title="Blocked">
            {result.reason} {result.id} status before: {result.before}; after: {result.after}. Logged in the execution log and the audit trail.
          </Alert>
        )}
      </Card>
    </div>
  )
}
