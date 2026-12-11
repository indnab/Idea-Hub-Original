import { AiSparkle } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Avatar } from '../../../components/ui/Avatar'
import { IconButton } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Input'
import { overlappingEvaluations } from '../../../domain/readiness'
import { FUNCTION_NAME, PEOPLE, PERSON_BY_ID } from '../../../mock/catalog'
import { useCampaigns } from '../../../store/campaignStore'
import { Progressive, Reveal } from '../../../components/layout/Progressive'
import { hasAiContent } from './progressive'
import { StagePlanner } from './StagePlanner'
import { AiSectionFrame } from './AiSectionFrame'
import type { StepProps } from './stepProps'

export function StepEvaluators({ draft, prompt }: StepProps) {
  const { hub, update } = draft
  const hubs = useCampaigns((s) => s.hubs)
  const stages = hub.stages ?? []
  const stageWeights = stages.reduce((n, st) => n + (Number.isFinite(st.weight) ? st.weight : 0), 0)
  const available = PEOPLE.filter((p) => !hub.evaluators.includes(p.id))

  return (
        <Progressive showAll className="space-y-8" revealAll={hasAiContent(hub)}>
      <Reveal complete={stages.length > 0 && stageWeights === 100 && stages.every((st) => st.name.trim())} optional manual>
        <StagePlanner hub={hub} update={update} part="stages" />
      </Reveal>
      {stages.length > 0 && (
        <Reveal complete={stages.every((st) => st.evaluatorIds.length > 0)} manual>
          <StagePlanner hub={hub} update={update} part="evaluators" />
        </Reveal>
      )}
      {stages.length > 0 && (
        <Reveal complete={stages.every((st) => st.parameters.length > 0 && st.parameters.every((x) => x.name.trim()) && st.parameters.reduce((n, x) => n + (Number.isFinite(x.weight) ? x.weight : 0), 0) === 100)} manual>
          <StagePlanner hub={hub} update={update} part="parameters" />
        </Reveal>
      )}
      <Reveal complete={hub.evaluators.length > 0}>
      <div>
      <AiSectionFrame compact section="evaluators" title="Evaluator panel" description="Everyone who evaluates this IdeaHub. Stage evaluators are added here automatically. Three or more give balanced scores." draft={draft} prompt={prompt} suggestLabel="Suggest evaluators">
        {hub.evaluators.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-fg-muted">No evaluators yet. Add people below or ask the AI for suggestions.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-white">
            {hub.evaluators.map((id) => {
              const p = PERSON_BY_ID[id]
              if (!p) return null
              const busy = overlappingEvaluations(id, hub.schedule, hubs, hub.id)
              const reason = hub.ai.evaluators ? hub.aiReasons?.[id] : undefined
              return (
                <li key={id} className="flex items-start gap-3 px-3 py-3">
                  <Avatar name={p.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">{p.name}</p>
                    <p className="text-xs text-fg-muted">
                      {p.title} · {FUNCTION_NAME[p.fn]}
                    </p>
                    {reason && (
                      <p className="mt-1 flex items-start gap-1 text-xs text-ai-700">
                        <AiSparkle size={11} className="mt-0.5" />
                        {reason}
                      </p>
                    )}
                    {busy.length >= 2 && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-warning-700">
                        <Icon name="alertTriangle" size={12} /> Also evaluating {busy.map((h) => h.title).join(', ')} in the same window
                      </p>
                    )}
                  </div>
                  <IconButton icon="x" size="sm" label={`Remove ${p.name}`} onClick={() => update({ evaluators: hub.evaluators.filter((x) => x !== id) })} />
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-3 max-w-md">
          <Select
            aria-label="Add an evaluator"
            value=""
            placeholder="Add an evaluator…"
            onChange={(e) => e.target.value && update({ evaluators: [...hub.evaluators, e.target.value] })}
            options={available.map((p) => ({ value: p.id, label: `${p.name} – ${p.title}` }))}
          />
        </div>
            </AiSectionFrame>
      </div>
      </Reveal>
    </Progressive>
  )
}
