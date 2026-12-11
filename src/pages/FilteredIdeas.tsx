import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Tag } from '../components/ui/Badge'
import { Card, CardHeader } from '../components/ui/Card'
import { canSeeHub } from '../domain/access'
import { ageInDays } from '../domain/dates'
import { formatCount, formatCr } from '../domain/format'
import { currentlyIn, filterIdeas, parseFilters, PERIOD_LABEL, portfolioStatus, reached, STAGE_LABEL, type PortfolioStatus, type StageId } from '../domain/metrics'
import { IdeaStatusBadge } from '../features/ideas/ideaUi'
import { FUNCTION_NAME, THEME_NAME } from '../mock/catalog'
import { useCampaigns } from '../store/campaignStore'
import { useAllIdeas } from '../store/ideaStore'
import { useSession } from '../store/sessionStore'
import { liveSearchParams } from '../lib/urlParams'

/**
 * The ideas behind a dashboard number. Uses the same filter and stage functions as the
 * dashboard, so the count here always equals the number that was clicked.
 */
export function FilteredIdeas() {
  const [params, setParams] = useSearchParams()
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const f = parseFilters(params)
  const stage = (params.get('stage') ?? '') as StageId | ''
  const now = params.get('now') === '1'
  const status = (params.get('status') ?? '') as PortfolioStatus | ''
  const stalled = params.get('stalled') === '1'
  const byValue = params.get('view') === 'value'

  const list = useMemo(() => {
    const visible = new Set(hubs.filter((h) => canSeeHub(h, role, user.name, joined)).map((h) => h.id))
    let out = filterIdeas(
      all.filter((i) => visible.has(i.hubId) || i.author === user.name),
      f,
    )
    if (stage && stage !== 'opportunity') out = out.filter((i) => (now ? currentlyIn(i, stage) : reached(i, stage)))
    if (status) out = out.filter((i) => portfolioStatus(i) === status)
    if (stalled) out = out.filter((i) => i.status === 'InEvaluation' && i.statusSince && ageInDays(i.statusSince) > 35 && (i.evaluationsDone ?? 0) < 2)
    return [...out].sort((a, b) => (byValue ? (b.potentialCr ?? 0) - (a.potentialCr ?? 0) : (b.netScore ?? 0) - (a.netScore ?? 0) || (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '')))
  }, [all, hubs, joined, role, user.name, f, stage, now, status, stalled, byValue])

  const potential = list.reduce((s, i) => s + (['Accepted', 'InImplementation', 'Implemented'].includes(i.status) ? (i.potentialCr ?? 0) : 0), 0)
  const realized = list.reduce((s, i) => s + (i.realizedCr ?? 0), 0)
  const hubTitle = (id: string) => hubs.find((h) => h.id === id)?.title ?? id

  const chips: { key: string; label: string }[] = []
  if (stage) chips.push({ key: 'stage', label: `${now ? 'Now in' : 'Reached'}: ${STAGE_LABEL[stage]}` })
  if (status) chips.push({ key: 'status', label: `Portfolio: ${status}` })
  if (stalled) chips.push({ key: 'stalled', label: 'Stalled > 5 weeks' })
  if (f.period !== 'all') chips.push({ key: 'period', label: PERIOD_LABEL[f.period] })
  if (f.theme) chips.push({ key: 'theme', label: THEME_NAME[f.theme] })
  if (f.fn) chips.push({ key: 'fn', label: FUNCTION_NAME[f.fn] })
  if (f.hub) chips.push({ key: 'hub', label: hubTitle(f.hub) })
  const remove = (key: string) =>
    setParams(
      () => {
        const n = liveSearchParams()
        n.delete(key)
        if (key === 'stage') n.delete('now')
        return n
      },
      { replace: true },
    )

  const shown = list.slice(0, 50)
  return (
    <Card flush className="mb-[var(--layout-gap)] overflow-hidden">
      <CardHeader
        divider
        icon="filter"
        title={`${formatCount(list.length)} idea${list.length === 1 ? '' : 's'}`}
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <Tag key={c.key} onRemove={() => remove(c.key)}>
                {c.label}
              </Tag>
            ))}
            {(potential > 0 || realized > 0) && (
              <span className="ml-1 text-xs text-fg-muted">
                Potential {formatCr(potential)} · realised {formatCr(realized)}
              </span>
            )}
          </span>
        }
      />
      <div className="ih-scroll overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Filtered ideas</caption>
          <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">
                Idea
              </th>
              <th scope="col" className="hidden px-4 py-2.5 text-left font-medium md:table-cell">
                IdeaHub
              </th>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">
                Status
              </th>
              <th scope="col" className="hidden px-4 py-2.5 text-left font-medium lg:table-cell">
                Function
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                Score
              </th>
              <th scope="col" className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">
                Value
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((i) => (
              <tr key={i.id} className="hover:bg-[var(--table-row-hover)]">
                <td className="px-4 py-2.5">
                  <Link to={`/ideas/${i.id}`} className="font-medium text-fg hover:text-primary-700 hover:underline">
                    {i.title}
                  </Link>
                  <span className="block text-xs text-fg-muted">{i.id}</span>
                </td>
                <td className="hidden px-4 py-2.5 text-fg-secondary md:table-cell">{hubTitle(i.hubId)}</td>
                <td className="px-4 py-2.5">
                  <IdeaStatusBadge status={i.status} />
                </td>
                <td className="hidden px-4 py-2.5 text-fg-secondary lg:table-cell">{i.fn ? FUNCTION_NAME[i.fn] : '—'}</td>
                <td className="px-4 py-2.5 text-right tabular">{i.netScore?.toFixed(1) ?? '—'}</td>
                <td className="hidden px-4 py-2.5 text-right tabular sm:table-cell">{i.realizedCr ? `${formatCr(i.realizedCr)} realised` : i.potentialCr && ['Accepted', 'InImplementation', 'Implemented'].includes(i.status) ? formatCr(i.potentialCr) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > shown.length && <p className="border-t border-border px-4 py-2.5 text-xs text-fg-muted">Showing the first 50 of {formatCount(list.length)}. The full list arrives with this module.</p>}
      {list.length === 0 && <p className="px-4 py-8 text-center text-sm text-fg-muted">No ideas match these filters.</p>}
    </Card>
  )
}
