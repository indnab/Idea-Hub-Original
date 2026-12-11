import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { canOpen } from '../../app/navigation'
import { ROLE_BY_ID } from '../../app/roles'
import { Confidence } from '../../components/ai/Confidence'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { Field, Textarea } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { toast } from '../../components/ui/toastStore'
import { AGENT_BY_KEY, TOOL_BY_ID } from '../../services/ai/governance/registry'
import type { ApprovalRequest } from '../../services/ai/governance/types'
import { configOf, useAgentOverrides, useAgentStore } from '../../store/agentStore'
import { useSession } from '../../store/sessionStore'
import { fmtTime } from './adminFormat'
import { SourceList } from './adminUi'

const EFFECT: Record<ApprovalRequest['action'], string> = {
  post_comment: 'Posts the comment on the idea, labelled as AI and attributed to you as approver.',
  create_action_item: 'Adds the action item to the idea, attributed to you as approver.',
  send_reminder: 'Sends the reminder.',
  recommend_decision: 'Records the recommendation as advice in the decision pack. It does not decide: you still make the decision in Ideas for Demand.',
}

/** Human approval checkpoints: every agent write waits here for a person with the right role. */
export function ApprovalsTab({ approvals }: { approvals: ApprovalRequest[] }) {
  const role = useSession((s) => s.role)
  const decide = useAgentStore((s) => s.decide)
  const overrides = useAgentOverrides()
  const navigate = useNavigate()
  const [rejecting, setRejecting] = useState<ApprovalRequest | null>(null)
  const [reason, setReason] = useState('')
  const pending = approvals.filter((a) => a.status === 'Pending')
  const decided = approvals.filter((a) => a.status !== 'Pending')

  const approve = (a: ApprovalRequest) => {
    const r = decide(a.id, 'Approved', '')
    toast(r.ok ? (a.action === 'recommend_decision' ? 'Recorded as advice. Make the decision in Ideas for Demand.' : 'Approved and applied.') : r.reason, r.ok ? 'success' : 'danger')
  }
  const reject = () => {
    if (!rejecting) return
    const r = decide(rejecting.id, 'Rejected', reason)
    if (!r.ok) return toast(r.reason, 'danger')
    toast('Rejected. Nothing was changed.', 'success')
    setRejecting(null)
    setReason('')
  }

  return (
    <div className="space-y-[var(--layout-gap)]">
      <Card flush>
        <CardHeader divider title={`Waiting for approval (${pending.length})`} icon="clock" description="Agents propose; people decide. Approving runs the action as you, with the agent recorded as the source." />
        {pending.length === 0 ? (
          <EmptyState icon="checkCircle" title="Nothing is waiting" />
        ) : (
          <ul className="divide-y divide-border">
            {pending.map((a) => {
              const mine = a.approverRoles.includes(role)
              const cfg = configOf(a.agent, overrides)
              return (
                <li key={a.id} className="space-y-2 px-[var(--card-pad)] py-4" data-approval={a.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="ai" size="sm">
                      {AGENT_BY_KEY[a.agent].name}
                    </Badge>
                    <Badge size="sm">{TOOL_BY_ID[a.action].name}</Badge>
                    <span className="text-xs text-fg-muted">
                      {a.id} · {fmtTime(a.at)}
                    </span>
                    <Confidence value={a.confidence} threshold={cfg.minConfidence} className="ml-auto" />
                  </div>
                  <p className="text-sm font-medium text-fg">{a.proposal}</p>
                  <p className="text-xs text-fg-secondary">
                    On{' '}
                    <Link to={`/ideas/${a.target.id}`} className="text-link hover:underline">
                      {a.target.id} {a.target.title}
                    </Link>
                  </p>
                  {a.payload?.text && <blockquote className="rounded-md border-l-2 border-ai-300 bg-ai-25 px-3 py-2 text-sm text-fg-secondary">{a.payload.text}</blockquote>}
                  {a.payload?.owner && (
                    <p className="text-xs text-fg-muted">
                      Owner {a.payload.owner}
                      {a.payload.due ? ` · due ${a.payload.due}` : ''}
                    </p>
                  )}
                  {a.payload?.recipients && <p className="text-xs text-fg-muted">To: {a.payload.recipients.join(', ')}</p>}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-fg-muted">Sources:</span>
                    <SourceList sources={a.sources} />
                  </div>
                  <p className="text-xs text-fg-muted">If approved: {EFFECT[a.action]}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {mine ? (
                      <>
                        <Button size="sm" variant="primary" icon="check" onClick={() => approve(a)}>
                          {a.action === 'recommend_decision' ? 'Accept as advice' : 'Approve'}
                        </Button>
                        <Button size="sm" variant="secondary" icon="x" onClick={() => setRejecting(a)}>
                          Reject
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-fg-muted">Waiting for {a.approverRoles.map((r) => ROLE_BY_ID[r].label).join(' or ')}.</span>
                    )}
                    {a.action === 'recommend_decision' && canOpen(role, 'demand') && (
                      <Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate(`/demand/${a.target.id}`)}>
                        Open decision pack
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card flush>
        <CardHeader divider title="Decided" icon="history" />
        <ul className="divide-y divide-border" aria-label="Decided approvals">
          {decided.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 px-[var(--card-pad)] py-3 text-sm sm:flex-row sm:items-start sm:gap-4">
              <Badge tone={a.status === 'Approved' ? 'success' : 'danger'} size="sm" dot className="w-fit shrink-0">
                {a.status}
              </Badge>
              <span className="min-w-0 flex-1">
                <span className="font-medium">{a.proposal}</span>
                <span className="block text-xs text-fg-muted">
                  {AGENT_BY_KEY[a.agent].name} · {a.target.id} · {a.decidedBy} {a.decidedAt ? fmtTime(a.decidedAt) : ''}
                  {a.reason ? ` · “${a.reason}”` : ''}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        size="sm"
        title="Reject the agent’s proposal?"
        description="Nothing will change. Your reason is recorded in the audit trail and helps tune the agent."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={reason.trim().length < 10} onClick={reject}>
              Reject
            </Button>
          </>
        }
      >
        <Field label="Reason" required hint="At least 10 characters.">
          {(p) => <Textarea id={p.id} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Modal>
    </div>
  )
}
