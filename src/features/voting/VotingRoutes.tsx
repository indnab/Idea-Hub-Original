import { useMemo, useState } from 'react'
import { Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { NAV_BY_ID } from '../../app/navigation'
import { can } from '../../app/permissions'
import { AiSparkle } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { CardGrid, Page } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Checkbox } from '../../components/ui/Choice'
import { EmptyState, ProgressBar } from '../../components/ui/Feedback'
import { Field, SearchInput, Select, Textarea } from '../../components/ui/Input'
import { Drawer, Modal } from '../../components/ui/Modal'
import { Tabs } from '../../components/ui/Tabs'
import { toast } from '../../components/ui/toastStore'
import { canManageHub, canSeeHub } from '../../domain/access'
import { formatDate } from '../../domain/dates'
import { FIELD_LABEL, type IdeaRecord } from '../../domain/idea'
import { hasIdeaFilters } from '../../domain/metrics'
import type { IdeaHub } from '../../domain/types'
import { canVote, resultsVisible, tally, VOTE_BUDGET, votingOpen } from '../../domain/voting'
import { cx } from '../../lib/cx'
import { THEMES } from '../../mock/catalog'
import { FilteredIdeas } from '../../pages/FilteredIdeas'
import { voteSummary } from '../../services/ai/voteSummary'
import { mostSimilar } from '../../services/ai/similarity'
import { useCampaigns } from '../../store/campaignStore'
import { useAllIdeas, useIdeaStore } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'
import { useVoteStore } from '../../store/voteStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { StarRating, VoteCard } from './VoteCard'

type Tab = 'my' | 'voted' | 'all' | 'results'
const PAGE = 18

/** Idea details for voters, without leaving the page. */
function IdeaDrawer({ idea, hub, onClose }: { idea: IdeaRecord | null; hub?: IdeaHub; onClose: () => void }) {
  const navigate = useNavigate()
  if (!idea) return null
  const s = voteSummary(idea)
  const rows: [string, string | string[]][] = [
    [FIELD_LABEL.problem, idea.problem],
    [FIELD_LABEL.solution, idea.solution],
    [FIELD_LABEL.benefits, idea.benefits],
    [FIELD_LABEL.metrics, idea.metrics.map((m) => `${m.name}: ${m.target}`)],
    [FIELD_LABEL.considerations, idea.considerations],
  ]
  return (
    <Drawer open onClose={onClose} title={idea.title} eyebrow={<IdeaStatusBadge status={idea.status} />} width="560px" footer={<Button variant="secondary" icon="externalLink" onClick={() => navigate(`/ideas/${idea.id}`)}>Open full idea</Button>}>
      <p className="text-xs text-fg-muted">
        {idea.id} · {hub?.title} · by {idea.author}
      </p>
      <div className="mt-3 rounded-lg border border-ai-100 bg-ai-25 p-3 text-sm text-fg-secondary">
        <p className="mb-1 flex items-center gap-1.5 text-2xs font-semibold text-ai-700">
          <AiSparkle size={11} /> AI summary · simulated
        </p>
        {s.sentence}
      </div>
      <dl className="mt-4 space-y-4">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">{k}</dt>
            <dd className="mt-1 text-sm text-fg-secondary">{Array.isArray(v) ? v.length ? <ul className="list-disc space-y-0.5 pl-4">{v.map((x) => <li key={x}>{x}</li>)}</ul> : '—' : v || '—'}</dd>
          </div>
        ))}
      </dl>
    </Drawer>
  )
}

function VotingPage() {
  const item = NAV_BY_ID.voting
  const all = useAllIdeas()
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const votes = useVoteStore((s) => s.votes)
  const cast = useVoteStore((s) => s.cast)
  const withdraw = useVoteStore((s) => s.withdraw)
  const setStatus = useIdeaStore((s) => s.setStatus)
  const mutate = useIdeaStore((s) => s.mutate)
  const role = useSession((s) => s.role)
  const user = useSession((s) => s.user)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'my'
  const setTab = (t: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', t); return n }, { replace: true })
  const [hubFilter, setHubFilter] = useState('')
  const [theme, setTheme] = useState('')
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [openIdea, setOpenIdea] = useState<IdeaRecord | null>(null)
  const [resultsHub, setResultsHub] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [closeOpen, setCloseOpen] = useState(false)
  const [closeReason, setCloseReason] = useState('')

  const visibleHubs = useMemo(() => hubs.filter((h) => h.lifecycle === 'Launched' && canSeeHub(h, role, user.name, joined)), [hubs, role, user.name, joined])
  const hubOf = (id: string) => hubs.find((h) => h.id === id)
  const myVotes = votes.filter((v) => v.voter === user.name)
  const usedIn = (hubId: string) => myVotes.filter((v) => v.hubId === hubId).length
  const inPlay = useMemo(() => {
    const ids = new Set(visibleHubs.map((h) => h.id))
    return all.filter((i) => ids.has(i.hubId) && (i.status === 'Submitted' || i.status === 'Shortlisted'))
  }, [all, visibleHubs])
  const blockFor = (i: IdeaRecord) => canVote(i, hubOf(i.hubId), role, user.name, usedIn(i.hubId), myVotes.some((v) => v.ideaId === i.id))
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const filtered = (list: IdeaRecord[]) => list.filter((i) => (!hubFilter || i.hubId === hubFilter) && (!theme || i.theme === theme) && words.every((w) => `${i.title} ${i.id} ${i.problem}`.toLowerCase().includes(w)))

  const toVote = filtered(inPlay.filter((i) => blockFor(i).ok && !myVotes.some((v) => v.ideaId === i.id))).sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))
  const voted = myVotes.map((v) => ({ v, idea: all.find((i) => i.id === v.ideaId) })).filter((x): x is { v: (typeof myVotes)[number]; idea: IdeaRecord } => Boolean(x.idea))
  const allList = filtered(inPlay).sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))
  // IdeaHubs where the voter has already used votes come first in the budget summary.
  const openHubs = visibleHubs.filter((h) => votingOpen(h)).sort((a, b) => usedIn(b.id) - usedIn(a.id))
  const hubOptions = [{ value: '', label: 'All IdeaHubs' }, ...visibleHubs.filter((h) => inPlay.some((i) => i.hubId === h.id)).map((h) => ({ value: h.id, label: h.title }))]

  const vote = (i: IdeaRecord, rating: number, comment: string) => {
    const had = myVotes.some((v) => v.ideaId === i.id)
    cast({ ideaId: i.id, hubId: i.hubId, voter: user.name, rating, comment: comment || undefined })
    toast(had ? 'Vote updated.' : `Vote submitted. ${VOTE_BUDGET - usedIn(i.hubId) - (had ? 0 : 1)} left in ${hubOf(i.hubId)?.title}.`, 'success')
  }
  const tallyText = (i: IdeaRecord) => {
    const hub = hubOf(i.hubId)
    if (!resultsVisible(hub, all, Boolean(hub && canManageHub(hub, role, user.name)))) return 'Vote counts are hidden until voting ends.'
    const t = tally(i, votes)
    return `${t.count} votes · average ${t.average.toFixed(1)}★`
  }

  /* ---------- Shortlisting results ---------- */
  const resultHubs = visibleHubs.filter((h) => all.some((i) => i.hubId === h.id && ['Submitted', 'Shortlisted', 'NotShortlisted', 'InEvaluation', 'ForDecision'].includes(i.status)))
  const rHub = hubOf(resultsHub) ?? resultHubs.find((h) => canManageHub(h, role, user.name)) ?? resultHubs[0]
  const manages = Boolean(rHub && canManageHub(rHub, role, user.name))
  const showResults = resultsVisible(rHub, all, manages)
  const ranked = rHub
    ? all
        .filter((i) => i.hubId === rHub.id && ['Submitted', 'Shortlisted', 'NotShortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested', 'Accepted', 'Rejected', 'Parked', 'InImplementation', 'Implemented'].includes(i.status))
        .map((i) => ({ i, t: tally(i, votes), dup: mostSimilar(i, all.filter((x) => x.hubId === rHub.id), 1)[0] }))
        .sort((a, b) => b.t.score - a.t.score)
    : []
  const pending = ranked.filter((r) => r.i.status === 'Submitted')
  const shortlisted = ranked.filter((r) => r.i.status !== 'Submitted' && r.i.status !== 'NotShortlisted')

  const shortlist = (ids: string[]) => {
    ids.forEach((id) => setStatus(id, 'Shortlisted', user.name))
    setSelected([])
    toast(`${ids.length} idea${ids.length > 1 ? 's' : ''} shortlisted.`, 'success')
  }
  const closeShortlist = () => {
    pending.forEach((r) => {
      if (selected.includes(r.i.id)) setStatus(r.i.id, 'Shortlisted', user.name)
      else {
        setStatus(r.i.id, 'NotShortlisted', user.name)
        mutate(r.i.id, (x) => x, { actor: user.name, activity: { kind: 'status', text: `gave the reason: ${closeReason.trim()}` } })
      }
    })
    toast(`Shortlist closed for ${rHub?.title}. Ideators have been notified.`, 'success')
    setSelected([])
    setCloseOpen(false)
    setCloseReason('')
  }

  return (
    <Page
      header={{
        title: item.label,
        description: 'Rate ideas in the IdeaHubs you take part in. Moderators use the results to shortlist ideas for evaluation.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: can(role, 'idea.shortlist') ? (
          <Button variant="primary" icon="checkCircle" onClick={() => setTab('results')}>
            Open shortlist
          </Button>
        ) : undefined,
      }}
    >
      {hasIdeaFilters(params) && <FilteredIdeas />}

      {openHubs.length > 0 && tab !== 'results' && (
        <div className="ih-card mb-[var(--layout-gap)] p-4">
          <p className="mb-3 text-sm font-semibold">Your votes</p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {openHubs.slice(0, 4).map((h) => (
              <div key={h.id}>
                <ProgressBar value={usedIn(h.id)} max={VOTE_BUDGET} size="sm" label={h.title} tone={usedIn(h.id) >= VOTE_BUDGET ? 'warning' : 'primary'} />
                <p className="mt-1 text-2xs text-fg-muted">
                  {VOTE_BUDGET - usedIn(h.id)} of {VOTE_BUDGET} left · voting ends {formatDate(h.schedule.votingEnd)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <Tabs
        ariaLabel="Voting"
        className="mb-4"
        value={tab}
        onChange={(t) => (setTab(t), setShown(PAGE))}
        items={[
          { id: 'my', label: 'My Voting', count: toVote.length },
          { id: 'voted', label: 'My votes', count: voted.length },
          { id: 'all', label: 'All Ideas', count: allList.length },
          { id: 'results', label: 'Shortlisting results', icon: 'checkCircle' },
        ]}
      />

      {tab !== 'results' && tab !== 'voted' && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <SearchInput aria-label="Search ideas" placeholder="Search ideas" value={q} onChange={(e) => (setQ(e.target.value), setShown(PAGE))} />
          <Select aria-label="IdeaHub" value={hubFilter} onChange={(e) => (setHubFilter(e.target.value), setShown(PAGE))} options={hubOptions} />
          <Select aria-label="Theme" value={theme} onChange={(e) => (setTheme(e.target.value), setShown(PAGE))} options={[{ value: '', label: 'All themes' }, ...THEMES.map((t) => ({ value: t.id, label: t.name }))]} />
        </div>
      )}

      {(tab === 'my' || tab === 'all') && (() => {
        const list = tab === 'my' ? toVote : allList
        if (!list.length)
          return (
            <Card>
              <EmptyState icon="vote" title={tab === 'my' ? 'Nothing left to vote on' : 'No ideas match'} description={tab === 'my' ? 'You have voted on every idea open to you, or your role cannot vote. See All Ideas or the shortlisting results.' : 'Try another IdeaHub or theme.'} action={tab === 'my' ? <Button onClick={() => setTab('all')}>See all ideas</Button> : undefined} />
            </Card>
          )
        return (
          <>
            <CardGrid cols={3}>
              {list.slice(0, shown).map((i) => (
                <VoteCard key={i.id} idea={i} hub={hubOf(i.hubId)} myVote={myVotes.find((v) => v.ideaId === i.id)} block={blockFor(i)} tallyText={tallyText(i)} onVote={(r, c) => vote(i, r, c)} onWithdraw={() => (withdraw(i.id, user.name), toast('Vote withdrawn. The vote is back in your budget.'))} onOpen={() => setOpenIdea(i)} />
              ))}
            </CardGrid>
            {list.length > shown && (
              <div className="mt-4 text-center">
                <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                  Show more ({list.length - shown} more)
                </Button>
              </div>
            )}
          </>
        )
      })()}

      {tab === 'voted' &&
        (voted.length === 0 ? (
          <Card>
            <EmptyState icon="vote" title="You haven't voted yet" action={<Button onClick={() => setTab('my')}>Start voting</Button>} />
          </Card>
        ) : (
          <Card flush>
            <ul className="divide-y divide-border">
              {voted.map(({ v, idea }) => {
                const hub = hubOf(idea.hubId)
                const open = votingOpen(hub) && idea.status === 'Submitted'
                return (
                  <li key={v.ideaId} className="flex flex-col gap-2 px-[var(--card-pad)] py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setOpenIdea(idea)} className="text-left text-sm font-medium text-fg hover:underline">
                        {idea.title}
                      </button>
                      <p className="text-xs text-fg-muted">
                        {hub?.title} · voted {formatDate(v.at)}
                        {v.comment ? ` · “${v.comment}”` : ''}
                      </p>
                    </div>
                    <StarRating value={v.rating} label="Your rating" size={16} />
                    <IdeaStatusBadge status={idea.status} />
                    <span className="text-xs text-fg-muted sm:w-40">{open ? `Open until ${formatDate(hub!.schedule.votingEnd)}` : idea.status === 'Shortlisted' ? 'Shortlisted for evaluation' : 'Voting closed'}</span>
                    {open && (
                      <Button size="sm" variant="ghost" onClick={() => withdraw(v.ideaId, user.name)}>
                        Withdraw
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>
        ))}

      {tab === 'results' && (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Select aria-label="IdeaHub for results" value={rHub?.id ?? ''} onChange={(e) => (setResultsHub(e.target.value), setSelected([]))} options={resultHubs.map((h) => ({ value: h.id, label: `${h.title}${canManageHub(h, role, user.name) ? ' (you moderate)' : ''}` }))} className="sm:w-96" />
            {manages && pending.length > 0 && (
              <div className="flex gap-2">
                <Button variant="secondary" icon="checkCircle" disabled={!selected.length} onClick={() => shortlist(selected)}>
                  Shortlist selected ({selected.length})
                </Button>
                <Button variant="primary" onClick={() => setCloseOpen(true)}>
                  Close shortlist
                </Button>
              </div>
            )}
          </div>
          {rHub && (
            <div className="mb-4 grid gap-[var(--layout-gap)] sm:grid-cols-3">
              <Card>
                <p className="text-xs text-fg-muted">Voting</p>
                <p className="mt-1 text-sm font-semibold">{votingOpen(rHub) ? `Open until ${formatDate(rHub.schedule.votingEnd)}` : `Ended ${formatDate(rHub.schedule.votingEnd)}`}</p>
              </Card>
              <Card>
                <p className="text-xs text-fg-muted">Awaiting shortlisting</p>
                <p className="mt-1 text-2xl font-semibold tabular">{pending.length}</p>
              </Card>
              <Card>
                <p className="text-xs text-fg-muted">Shortlisted or later</p>
                <p className="mt-1 text-2xl font-semibold tabular">{shortlisted.length}</p>
              </Card>
            </div>
          )}
          {!rHub ? (
            <Card>
              <EmptyState icon="checkCircle" title="No results yet" />
            </Card>
          ) : !showResults ? (
            <Card>
              <EmptyState icon="lock" title="Results are hidden while voting is open" description={`Rankings for ${rHub.title} are shown after voting ends on ${formatDate(rHub.schedule.votingEnd)}, so early votes don't sway later ones.`} />
            </Card>
          ) : (
            <Card flush className="overflow-hidden">
              <CardHeader divider title={`Ranking for ${rHub.title}`} description="Ranked by average rating with a boost for participation. The moderator decides the shortlist; votes and AI flags only inform it." icon="barChart" />
              <div className="ih-scroll overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <caption className="sr-only">Shortlisting results</caption>
                  <thead className="bg-[var(--table-head-bg)] text-xs text-[var(--table-head-fg)]">
                    <tr>
                      {manages && <th scope="col" className="w-10 px-3" />}
                      <th scope="col" className="w-12 px-3 py-2.5 text-left font-medium">#</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-medium">Idea</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">Votes</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-medium">Average</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-medium">AI flags</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ranked.slice(0, 50).map(({ i, t, dup }, n) => (
                      <tr key={i.id} className={cx(i.status === 'NotShortlisted' && 'text-fg-subtle')}>
                        {manages && <td className="px-3">{i.status === 'Submitted' && <Checkbox aria-label={`Select ${i.title}`} checked={selected.includes(i.id)} onChange={() => setSelected((s) => (s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id]))} />}</td>}
                        <td className="px-3 py-2.5 tabular text-fg-muted">{n + 1}</td>
                        <td className="px-3 py-2.5">
                          <button type="button" onClick={() => setOpenIdea(i)} className="text-left font-medium text-fg hover:underline">
                            {i.title}
                          </button>
                          <span className="block text-xs text-fg-muted">{i.id}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular">{t.count}</td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-1.5 tabular">
                            <Icon name="star" size={13} className="text-warning-500" /> {t.average.toFixed(1)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          {dup && dup.score >= 0.8 ? (
                            <Badge tone="warning" size="sm">
                              <AiSparkle size={10} /> {Math.round(dup.score * 100)}% like {dup.idea.id}
                            </Badge>
                          ) : voteSummary(i).value.band === 'High' ? (
                            <Badge tone="ai" size="sm">
                              <AiSparkle size={10} /> High value
                            </Badge>
                          ) : (
                            <span className="text-xs text-fg-subtle">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <IdeaStatusBadge status={i.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ranked.length > 50 && <p className="border-t border-border px-4 py-2 text-xs text-fg-muted">Top 50 of {ranked.length}.</p>}
            </Card>
          )}
        </>
      )}

      <IdeaDrawer idea={openIdea} hub={openIdea ? hubOf(openIdea.hubId) : undefined} onClose={() => setOpenIdea(null)} />

      <Modal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title={`Close the shortlist for ${rHub?.title}?`}
        description={`${selected.length} selected idea${selected.length === 1 ? '' : 's'} will be shortlisted. The other ${pending.length - selected.length} will be marked Not shortlisted and their ideators notified with your reason (BR-VOT-06).`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCloseOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={closeReason.trim().length < 10} onClick={closeShortlist}>
              Close shortlist
            </Button>
          </>
        }
      >
        <Field label="Reason for ideas not shortlisted" required hint="One reason for the group; at least 10 characters.">
          {(p) => <Textarea id={p.id} rows={3} value={closeReason} onChange={(e) => setCloseReason(e.target.value)} placeholder="e.g. Lower expected value than the shortlisted ideas, or overlaps with a shortlisted idea." />}
        </Field>
      </Modal>
    </Page>
  )
}

/** /voting/* */
export function VotingRoutes() {
  return (
    <Routes>
      <Route index element={<VotingPage />} />
    </Routes>
  )
}
