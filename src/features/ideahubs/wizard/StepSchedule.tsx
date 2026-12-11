import { Icon } from '../../../components/icons/Icon'
import { Alert } from '../../../components/ui/Feedback'
import { Field, Input } from '../../../components/ui/Input'
import { APP_TODAY } from '../../../domain/dates'
import { overlappingCampaigns, scheduleProblems, submissionWindowDays } from '../../../domain/readiness'
import type { HubSchedule } from '../../../domain/types'
import { useCampaigns } from '../../../store/campaignStore'
import { HubTimeline } from '../IdeaHubDetail'
import { Progressive, Reveal } from '../../../components/layout/Progressive'
import { AiSectionFrame } from './AiSectionFrame'
import { hasAiContent } from './progressive'
import type { StepProps } from './stepProps'

const FIELDS: { key: keyof HubSchedule; label: string; hint: string }[] = [
  { key: 'submissionStart', label: 'Submissions open', hint: 'The IdeaHub goes live on this date.' },
  { key: 'submissionEnd', label: 'Submissions close', hint: 'At least 14 days after opening is recommended.' },
  { key: 'votingEnd', label: 'Voting ends', hint: 'Voting can run while submissions are open.' },
  { key: 'evaluationEnd', label: 'Evaluation ends', hint: 'Evaluators score shortlisted ideas.' },
  { key: 'decisionDate', label: 'Decision target', hint: 'Business decision on evaluated ideas.' },
]

export function StepSchedule({ draft, prompt, locked }: StepProps) {
  const { hub, update } = draft
  const hubs = useCampaigns((s) => s.hubs)
  const isNew = hub.lifecycle === 'Draft'
  const problems = scheduleProblems(hub.schedule, { isNew })
  const byField = Object.fromEntries(problems.map((p) => [p.field, p.message])) as Partial<Record<keyof HubSchedule, string>>
  const days = submissionWindowDays(hub.schedule)
  const overlaps = problems.length === 0 ? overlappingCampaigns(hub, hubs) : []
  const set = (key: keyof HubSchedule, value: string) => update({ schedule: { ...hub.schedule, [key]: value } })
  const anySet = Object.values(hub.schedule).some(Boolean)
  const allSet = FIELDS.every((f) => Boolean(hub.schedule[f.key]))

  return (
    <div className="space-y-6">
      <AiSectionFrame compact section="schedule" title="Campaign schedule" description="Phases run in order: submissions, voting, evaluation, decision." draft={draft} prompt={prompt} suggestLabel="Suggest a schedule">
        <Progressive showAll className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" revealAll={hasAiContent(hub)}>
          {FIELDS.map((f) => {
            const isLocked = locked.includes(f.key)
            // Only show missing-date errors once the moderator has started on the schedule.
            const error = byField[f.key] && (anySet || hub.schedule[f.key]) ? byField[f.key] : undefined
            return (
              <Reveal key={f.key} complete={Boolean(hub.schedule[f.key])}>
              <Field label={f.label} required hint={isLocked ? 'Locked: the IdeaHub is already live.' : undefined} error={error}>
                {(p) => (
                  <Input
                    id={p.id}
                    size="sm"
                    title={f.hint}
                    aria-describedby={p.describedBy}
                    type="date"
                    invalid={p.invalid}
                    disabled={isLocked}
                    min={f.key === 'submissionStart' && isNew ? APP_TODAY : undefined}
                    value={hub.schedule[f.key]}
                    onChange={(e) => set(f.key, e.target.value)}
                  />
                )}
              </Field>
              </Reveal>
            )
          })}
        </Progressive>
      </AiSectionFrame>

      {allSet && (
      <div className="rounded-xl border border-border p-4 sm:p-5">
        <h3 className="mb-4 text-sm font-semibold">Timeline</h3>
        <HubTimeline schedule={hub.schedule} />
        {days !== null && problems.length === 0 && (
          <p className="mt-4 flex items-center gap-1.5 text-sm text-fg-muted">
            <Icon name="clock" size={14} /> Submission window: <span className="font-medium text-fg tabular">{days} days</span>
            {days < 14 && <span className="text-warning-700">· shorter than the recommended 14 days</span>}
          </p>
        )}
      </div>
      )}

      {overlaps.length > 0 && (
        <Alert tone="warning" title="Schedule overlaps another campaign">
          {overlaps.map((h) => `“${h.title}”`).join(', ')} {overlaps.length === 1 ? 'is' : 'are'} collecting ideas on the same theme at the same time. Consider different dates or a
          narrower focus so the campaigns don't compete for the same people.
        </Alert>
      )}
    </div>
  )
}
