import { useMemo } from 'react'
import { Route, Routes, useSearchParams } from 'react-router-dom'
import { can } from '../../app/permissions'
import { AiBadge } from '../../components/ai/AiMark'
import { Page } from '../../components/layout/Page'
import { Alert } from '../../components/ui/Feedback'
import { Tabs } from '../../components/ui/Tabs'
import { DECISION_LABEL } from '../../domain/decision'
import type { GovEvent } from '../../services/ai/governance/types'
import { useAllApprovals, useAllRuns, useGovEvents } from '../../store/agentStore'
import { useAllDecisions } from '../../store/decisionStore'
import { useReviewStore } from '../../store/reviewStore'
import { useSession } from '../../store/sessionStore'
import { AgentDetailPage, AgentsTable } from './Agents'
import { ApprovalsTab } from './Approvals'
import { Dashboard } from './Dashboard'
import { AuditTab, PolicyTab } from './Governance'
import { LogsTab } from './Logs'

type Tab = 'dashboard' | 'agents' | 'approvals' | 'logs' | 'audit' | 'policy'

/** Human overrides of AI advice, from the Review Board and Ideas for Demand, as audit events. */
function useHumanOverrides(): { events: GovEvent[]; acted: number } {
  const reviewAudit = useReviewStore((s) => s.audit)
  const runs = useReviewStore((s) => s.runs)
  const decisions = useAllDecisions()
  return useMemo(() => {
    const review: GovEvent[] = reviewAudit
      .filter((a) => a.action === 'score-override' || a.action === 'recommendation-override')
      .map((a) => ({ id: `HO-${a.id}`, at: a.at, actor: a.actor, kind: 'human-override' as const, agent: 'review-synthesis' as const, detail: `Overrode the Review Board: ${a.detail}`, ref: { kind: 'idea' as const, id: a.ideaId } }))
    const advised = decisions.filter((d) => d.aiRecommendation)
    const dec: GovEvent[] = advised
      .filter((d) => d.aiRecommendation !== d.kind)
      .map((d) => ({ id: `HO-${d.id}`, at: `${d.at}T12:00:00`, actor: d.by, kind: 'human-override' as const, agent: 'decision-advisor' as const, detail: `Decided ${DECISION_LABEL[d.kind]} where the AI advised ${DECISION_LABEL[d.aiRecommendation!]}. Rationale: ${d.rationale}`, ref: { kind: 'idea' as const, id: d.ideaId } }))
    return { events: [...review, ...dec], acted: runs.filter((r) => r.synthesis).length + advised.length }
  }, [reviewAudit, runs, decisions])
}

function AdminHome() {
  const role = useSession((s) => s.role)
  const runs = useAllRuns()
  const approvals = useAllApprovals()
  const gov = useGovEvents()
  const human = useHumanOverrides()
  const events = useMemo(() => [...gov, ...human.events].sort((a, b) => b.at.localeCompare(a.at)), [gov, human.events])
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'dashboard'
  const manage = can(role, 'agents.manage')
  const pendingMine = approvals.filter((a) => a.status === 'Pending' && a.approverRoles.includes(role)).length
  return (
    <Page
      header={{
        title: 'AI Agent Administration & Governance',
        description: 'Every AI agent, its permissions and its activity. Agents advise; people make every consequential decision.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'AI Governance' }],
        meta: <AiBadge>18 agents</AiBadge>,
      }}
    >
      {!manage && (
        <Alert tone="info" className="mb-[var(--layout-gap)]" title="Read-only access">
          You can see agent activity and the audit trail{pendingMine ? ', and decide the approvals assigned to your role' : ''}. Only an Administrator can change agent configuration.
        </Alert>
      )}
      <Tabs
        ariaLabel="AI governance"
        className="mb-[var(--layout-gap)]"
        value={tab}
        onChange={(t) => setParams(t === 'dashboard' ? {} : { tab: t }, { replace: true })}
        items={[
          { id: 'dashboard', label: 'Activity dashboard', icon: 'barChart' },
          { id: 'agents', label: 'Agents', icon: 'bot', count: 18 },
          { id: 'approvals', label: 'Human approvals', icon: 'clock', count: approvals.filter((a) => a.status === 'Pending').length },
          { id: 'logs', label: 'Execution logs', icon: 'history' },
          { id: 'audit', label: 'Audit trail', icon: 'fileText' },
          { id: 'policy', label: 'Policies & access', icon: 'shield' },
        ]}
      />
      {tab === 'dashboard' && <Dashboard runs={runs} approvals={approvals} overrides={{ count: human.events.length, of: human.acted }} />}
      {tab === 'agents' && <AgentsTable />}
      {tab === 'approvals' && <ApprovalsTab approvals={approvals} />}
      {tab === 'logs' && <LogsTab runs={runs} />}
      {tab === 'audit' && <AuditTab events={events} />}
      {tab === 'policy' && <PolicyTab />}
    </Page>
  )
}

/** /admin/* */
export function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<AdminHome />} />
      <Route path="agents/:key" element={<AgentDetailPage />} />
    </Routes>
  )
}
