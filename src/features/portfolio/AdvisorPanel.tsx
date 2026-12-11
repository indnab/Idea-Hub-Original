import { AiBadge, AiSparkle } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { ADVICE_KINDS, ADVICE_META, type AdviceItem, type AdviceKind } from '../../services/ai/portfolioAdvisor'

/** Compact counts for the overview, linking to the full advisor. */
export function AdvisorSummary({ advice, onOpen }: { advice: Record<AdviceKind, AdviceItem[]>; onOpen: (k: AdviceKind) => void }) {
  return (
    <section aria-label="AI Portfolio Advisor summary" className="ih-ai-surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <AiBadge>AI Portfolio Advisor · advisory</AiBadge>
        <span className="text-xs text-fg-muted">Simulated · from the ideas, demands and benefits shown here</span>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {ADVICE_KINDS.map((k) => (
          <button key={k} type="button" onClick={() => onOpen(k)} className="rounded-lg bg-white p-3 text-left ring-1 ring-ai-100 transition-shadow hover:shadow-md">
            <span className="flex items-center gap-1.5 text-xs font-medium text-ai-700">
              <Icon name={ADVICE_META[k].icon} size={13} /> {ADVICE_META[k].title}
            </span>
            <span className="mt-1 block text-2xl font-semibold tabular">{advice[k].length}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function AdvisorPanel({ advice, focus, onOpenIdea, ideaTitle }: { advice: Record<AdviceKind, AdviceItem[]>; focus?: AdviceKind; onOpenIdea: (id: string) => void; ideaTitle: (id: string) => string }) {
  const kinds = focus ? [focus, ...ADVICE_KINDS.filter((k) => k !== focus)] : ADVICE_KINDS
  return (
    <div className="space-y-[var(--layout-gap)]">
      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        <AiBadge>AI Portfolio Advisor · advisory</AiBadge>
        Simulated rules over the filtered portfolio. Each finding links to the ideas behind it; people decide what to do.
      </div>
      <div className="grid gap-[var(--layout-gap)] lg:grid-cols-2">
        {kinds.map((k) => (
          <Card key={k} id={`advisor-${k}`} className={k === focus ? 'ring-2 ring-ai-200' : undefined}>
            <div className="mb-3 flex items-start gap-3">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-ai-50 text-ai-600">
                <Icon name={ADVICE_META[k].icon} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="flex items-center gap-2 text-base font-semibold">
                  {ADVICE_META[k].title} <Badge size="sm">{advice[k].length}</Badge>
                </h3>
                <p className="text-xs text-fg-muted">{ADVICE_META[k].blurb}</p>
              </div>
            </div>
            {advice[k].length === 0 ? (
              <p className="text-sm text-fg-muted">Nothing found with the current filters.</p>
            ) : (
              <ul className="divide-y divide-border">
                {advice[k].map((a) => (
                  <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <button type="button" className="text-left text-sm font-medium text-fg hover:text-primary-700 hover:underline" onClick={() => onOpenIdea(a.ideaIds[0])}>
                        {a.title}
                      </button>
                      {a.metric && (
                        <Badge size="sm" className="shrink-0">
                          {a.metric}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-fg-secondary">{a.detail}</p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-ai-700">
                        <AiSparkle size={11} /> {a.action}
                      </span>
                      {a.ideaIds.slice(0, 6).map((id) => (
                        <button key={id} type="button" title={ideaTitle(id)} className="rounded bg-gray-50 px-1.5 py-0.5 text-2xs font-medium text-fg-secondary hover:bg-gray-100" onClick={() => onOpenIdea(id)}>
                          {id}
                        </button>
                      ))}
                      {a.ideaIds.length > 6 && <span className="text-2xs text-fg-muted">+{a.ideaIds.length - 6}</span>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}
