import { AiSparkle } from '../../../components/ai/AiMark'
import { Checkbox, RadioGroup } from '../../../components/ui/Choice'
import { Field, Textarea } from '../../../components/ui/Input'
import { communityEntryCount, communityReach } from '../../../domain/community'
import { formatCount } from '../../../domain/format'
import type { HubVisibility } from '../../../domain/types'
import { cx } from '../../../lib/cx'
import { GROUPS } from '../../../mock/catalog'
import { ParticipantPicker } from './ParticipantPicker'
import { Progressive, Reveal } from '../../../components/layout/Progressive'
import { hasAiContent } from './progressive'
import { AiSectionFrame } from './AiSectionFrame'
import type { StepProps } from './stepProps'

export function StepCommunity({ draft, prompt }: StepProps) {
  const { hub, update } = draft
  const reach = communityReach(hub)
  const aiPicked = hub.ai.participants ? new Set(hub.groups) : new Set<string>()
  const toggle = (id: string) => update({ groups: hub.groups.includes(id) ? hub.groups.filter((g) => g !== id) : [...hub.groups, id] })
  // AI-recommended groups first, then the rest in catalogue order.
  const ordered = [...GROUPS].sort((a, b) => Number(aiPicked.has(b.id)) - Number(aiPicked.has(a.id)))

    const entries = communityEntryCount(hub)
  const isPublic = hub.visibility === 'Public'
  return (
    <Progressive showAll className="space-y-6" revealAll={hasAiContent(hub)}>
      <Reveal complete>
      <section className="py-1">
        <h3 className="mb-2 text-xs font-semibold">Who can take part</h3>
        <RadioGroup
          name="visibility"
          value={hub.visibility}
          onChange={(v) => update({ visibility: v as HubVisibility })}
          direction="horizontal"
          options={[
            { value: 'Public', label: 'Public', description: 'Anyone can find and join it' },
            { value: 'InviteOnly', label: 'Invite only', description: 'Only invited people can join' },
          ]}
        />
            </section>
      </Reveal>
      <Reveal complete={entries > 0} optional={isPublic || hub.groups.length > 0} manual>
        <ParticipantPicker hub={hub} update={update} />
      </Reveal>
      <Reveal complete={hub.groups.length > 0} optional={isPublic || entries > 0} manual>
      <AiSectionFrame
        compact
        section="participants"
        title="Invited groups"
        description={hub.visibility === 'InviteOnly' ? 'At least one group is required for an invite-only IdeaHub.' : 'Invited groups get a notification when the IdeaHub opens.'}
        draft={draft}
        prompt={prompt}
        suggestLabel="Recommend participants"
      >
        <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((g) => {
            const checked = hub.groups.includes(g.id)
            const reason = aiPicked.has(g.id) ? hub.aiReasons?.[g.id] : undefined
            return (
              <li key={g.id} className={cx('rounded-lg border px-2.5 py-1.5 transition-colors', checked ? 'border-primary-200 bg-primary-25' : 'border-border bg-white')}>
                <Checkbox
                  checked={checked}
                  onChange={() => toggle(g.id)}
                  label={
                    <span className="flex items-center gap-2">
                      {g.name}
                      <span className="font-normal text-fg-muted tabular">{formatCount(g.members)}</span>
                    </span>
                  }
                  description={
                    reason ? (
                      <span className="mt-0.5 flex items-start gap-1 text-ai-700">
                        <AiSparkle size={11} className="mt-0.5" />
                        {reason}
                      </span>
                    ) : undefined
                  }
                />
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-sm text-fg-muted">
          Invited reach: <span className="font-semibold text-fg tabular">{formatCount(reach)}</span> people across all invited groups, lists and individuals
        </p>
            </AiSectionFrame>
      </Reveal>
      <Reveal complete={hub.welcome.trim() !== ''} optional>
      <Field label="Welcome message" optional>
        {(p) => <Textarea id={p.id} aria-describedby={p.describedBy} rows={2} value={hub.welcome} onChange={(e) => update({ welcome: e.target.value })} placeholder="Shown when people join, e.g. Thanks for joining! We're looking for…" />}
            </Field>
      </Reveal>
    </Progressive>
  )
}
