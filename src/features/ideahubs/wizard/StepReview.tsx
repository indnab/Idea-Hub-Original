import { AiSparkle } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ProgressBar } from '../../../components/ui/Feedback'
import { formatDate } from '../../../domain/dates'
import { formatCount } from '../../../domain/format'
import { AI_SECTION_LABEL, AI_SECTION_STEP, pendingAiSections, type Readiness, type ReadinessCategory, type ReadinessIssue } from '../../../domain/readiness'
import { cx } from '../../../lib/cx'
import { communityReach } from '../../../domain/community'
import { IdeaHubCard } from '../IdeaHubCard'
import type { StepProps } from './stepProps'

/** The headline checks the moderator asked for, each backed by readiness categories. */
const HEADLINE: { label: string; categories: ReadinessCategory[]; icon: 'target' | 'barChart' | 'users' | 'calendar' | 'sparkles' }[] = [
  { label: 'Objective is complete and specific', categories: ['Objective'], icon: 'target' },
  { label: 'Success metrics are measurable', categories: ['Metrics'], icon: 'barChart' },
  { label: 'Evaluation stages, evaluators and criteria are in place', categories: ['Evaluators', 'Evaluation', 'Criteria'], icon: 'users' },
  { label: 'Schedule has no conflicts', categories: ['Schedule'], icon: 'calendar' },
  { label: 'All AI content approved', categories: ['AI approval'], icon: 'sparkles' },
]

function IssueRow({ issue, goTo }: { issue: ReadinessIssue; goTo: (s: number) => void }) {
  const blocking = issue.severity === 'blocking'
  return (
    <li className="flex items-start gap-3 py-3">
      <Icon name={blocking ? 'alertCircle' : 'alertTriangle'} size={16} className={cx('mt-0.5 shrink-0', blocking ? 'text-danger-600' : 'text-warning-600')} />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-fg">{issue.message}</p>
        <p className="mt-0.5 text-xs text-fg-muted">
          {issue.category} · Step {issue.step}
        </p>
      </div>
      <Button size="sm" variant="secondary" onClick={() => goTo(issue.step)}>
        Fix
      </Button>
    </li>
  )
}

export function ReadinessScore({ readiness, compact }: { readiness: Readiness; compact?: boolean }) {
  const tone = readiness.canLaunch ? (readiness.advisory.length ? 'warning' : 'success') : 'danger'
  const label = readiness.canLaunch ? (readiness.advisory.length ? 'Ready, with suggestions' : 'Ready to launch') : 'Not ready'
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className={cx('font-semibold tracking-tight tabular', compact ? 'text-2xl' : 'text-3xl')}>{readiness.score}%</p>
          <p className={cx('text-sm font-medium', tone === 'success' ? 'text-success-700' : tone === 'warning' ? 'text-warning-700' : 'text-danger-700')}>{label}</p>
        </div>
        <p className="text-right text-xs text-fg-muted">
          <span className="block">
            <span className="font-semibold text-danger-700 tabular">{readiness.blocking.length}</span> blocking
          </span>
          <span className="block">
            <span className="font-semibold text-warning-700 tabular">{readiness.advisory.length}</span> suggestions
          </span>
        </p>
      </div>
      <ProgressBar value={readiness.score} tone={tone} size="sm" className="mt-3" label="Readiness" />
    </div>
  )
}

export function StepReview({ draft, goTo }: StepProps) {
  const { hub, readiness } = draft
  const issues = [...readiness.blocking, ...readiness.advisory]
  const pending = pendingAiSections(hub)
  const reach = communityReach(hub)

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border p-4 sm:p-5">
        <div className="flex flex-col gap-5 md:flex-row">
          <div className="md:w-56 md:shrink-0">
            <h3 className="mb-3 text-sm font-semibold">Campaign readiness</h3>
            <ReadinessScore readiness={readiness} />
          </div>
          <ul className="grid flex-1 gap-2 sm:grid-cols-2">
            {HEADLINE.map((h) => {
              const failing = issues.filter((i) => h.categories.includes(i.category))
              const blocking = failing.some((i) => i.severity === 'blocking')
              const state = failing.length === 0 ? 'pass' : blocking ? 'fail' : 'warn'
              return (
                <li key={h.label} className={cx('flex items-start gap-2.5 rounded-lg border px-3 py-2.5', state === 'pass' ? 'border-success-100 bg-success-50/50' : state === 'fail' ? 'border-danger-100 bg-danger-50/50' : 'border-warning-100 bg-warning-50/50')}>
                  <Icon name={state === 'pass' ? 'checkCircle' : state === 'fail' ? 'alertCircle' : 'alertTriangle'} size={16} className={cx('mt-0.5 shrink-0', state === 'pass' ? 'text-success-600' : state === 'fail' ? 'text-danger-600' : 'text-warning-600')} />
                  <span className="text-sm">
                    <span className="font-medium text-fg">{h.label}</span>
                    {failing.length > 0 && (
                      <span className="block text-xs text-fg-muted">
                        {failing.length} issue{failing.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {pending.length > 0 && (
        <section className="ih-ai-surface p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <AiSparkle size={16} /> {pending.length} AI-generated section{pending.length > 1 ? 's' : ''} need your approval before launch
          </h3>
          <p className="mt-1 text-sm text-fg-muted">Open each one, check and edit the content, then select Approve. There is no bulk approval.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pending.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => goTo(AI_SECTION_STEP[s])}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ai-200 bg-white px-3 py-1 text-xs font-medium text-ai-700 hover:border-ai-300"
                >
                  {AI_SECTION_LABEL[s]} · step {AI_SECTION_STEP[s]}
                  <Icon name="arrowRight" size={12} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {issues.length > 0 ? (
        <section>
          <h3 className="mb-1 text-sm font-semibold">Issues to review</h3>
          <ul className="divide-y divide-border">
            {issues.map((i) => (
              <IssueRow key={i.id} issue={i} goTo={goTo} />
            ))}
          </ul>
        </section>
      ) : (
        <p className="flex items-center gap-2 rounded-lg bg-success-50 px-4 py-3 text-sm text-success-700">
          <Icon name="checkCircle" size={16} /> Everything checks out. The campaign is ready to launch.
        </p>
      )}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <h3 className="mb-3 text-sm font-semibold">Summary</h3>
          <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-border p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-fg-muted">Opens</dt>
              <dd className="font-medium">{hub.schedule.submissionStart ? formatDate(hub.schedule.submissionStart) : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Submissions close</dt>
              <dd className="font-medium">{hub.schedule.submissionEnd ? formatDate(hub.schedule.submissionEnd) : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Visibility</dt>
              <dd className="font-medium">{hub.visibility === 'Public' ? 'Public' : 'Invite only'}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Invited reach</dt>
              <dd className="font-medium tabular">{formatCount(reach)} people</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Goals and metrics</dt>
              <dd className="font-medium tabular">
                {hub.goals.filter(Boolean).length} goals · {hub.metrics.length} metrics
              </dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Evaluation</dt>
              <dd className="font-medium tabular">
                {hub.evaluators.length} evaluators · {(hub.stages ?? []).length ? `${(hub.stages ?? []).length} stages` : `${hub.criteria.length} criteria`}
              </dd>
            </div>
          </dl>
        </div>
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            How it appears in Discover <Badge tone="neutral">Preview</Badge>
          </h3>
          <IdeaHubCard hub={{ ...hub, lifecycle: 'Launched' }} />
        </div>
      </section>
    </div>
  )
}
