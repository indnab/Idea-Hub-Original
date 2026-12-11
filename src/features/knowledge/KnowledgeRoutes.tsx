import { useMemo, useState, type FormEvent } from 'react'
import { Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { canOpen, NAV_BY_ID } from '../../app/navigation'
import { AiBadge } from '../../components/ai/AiMark'
import { Icon } from '../../components/icons/Icon'
import { Page } from '../../components/layout/Page'
import { Badge, Tag } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/Feedback'
import { SearchInput, Select } from '../../components/ui/Input'
import { Tabs } from '../../components/ui/Tabs'
import { formatDate } from '../../domain/dates'
import { IDEA_STATUS_LABEL, type IdeaRecord } from '../../domain/idea'
import { technologiesIn, type KnowledgeItem } from '../../domain/knowledge'
import type { FunctionId, ThemeId } from '../../domain/types'
import { cx } from '../../lib/cx'
import { liveSearchParams } from '../../lib/urlParams'
import { FUNCTION_NAME, FUNCTIONS, THEME_NAME, THEMES } from '../../mock/catalog'
import { KNOWLEDGE_KINDS, TECH_BY_ID, TECHNOLOGIES, type KnowledgeKind } from '../../mock/knowledge'
import type { SemanticHit } from '../../services/ai/platform/semantic'
import { useUi } from '../../store/uiStore'
import { useSession } from '../../store/sessionStore'
import { IdeaStatusBadge } from '../ideas/ideaUi'
import { KIND_ICON, KIND_TONE, useInnovationSnapshot } from './knowledgeData'
import { RelationshipGraph, type GraphGroup } from './RelationshipGraph'

const PAGE = 24
type Sort = 'relevance' | 'newest'
const ACTIVE = ['Submitted', 'Shortlisted', 'InEvaluation', 'ForDecision', 'MoreInfoRequested', 'Accepted', 'InImplementation', 'Implemented']

function KnowledgeCard({ k, hit, onOpen }: { k: KnowledgeItem; hit?: SemanticHit<KnowledgeItem>; onOpen: () => void }) {
  return (
    <li>
      <article aria-label={k.title} className="ih-card flex h-full flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={KIND_TONE[k.kind]} size="sm" icon={KIND_ICON[k.kind]}>
            {k.kind}
          </Badge>
          <span className="text-2xs text-fg-subtle">{k.id}</span>
          {hit && hit.score > 0 && (
            <span className="ml-auto inline-flex items-center gap-1 text-2xs font-medium text-ai-700" title="Semantic relevance (simulated)">
              <span className="h-1.5 w-12 overflow-hidden rounded-full bg-ai-100">
                <span className="block h-full bg-ai-500" style={{ width: `${Math.round(hit.score * 100)}%` }} />
              </span>
              {Math.round(hit.score * 100)}%
            </span>
          )}
        </div>
        <button type="button" onClick={onOpen} className="mt-2 text-left text-sm leading-snug font-semibold text-fg hover:text-primary-700 hover:underline">
          {k.title}
        </button>
        <p className="mt-1 line-clamp-3 text-xs text-fg-secondary">{k.summary}</p>
        {hit && (hit.concepts.length > 0 || hit.terms.length > 0) && <p className="mt-1.5 text-2xs text-ai-700">Matched: {[...hit.concepts, ...hit.terms.filter((t) => !hit.concepts.some((c) => c.includes(t)))].slice(0, 4).join(', ')}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-3">
          {k.metric && (
            <Badge size="sm" tone="success">
              {k.metric}
            </Badge>
          )}
          {k.functions.slice(0, 2).map((f) => (
            <Badge key={f} size="sm">
              {FUNCTION_NAME[f]}
            </Badge>
          ))}
          {k.technologies.slice(0, 2).map((t) => (
            <Badge key={t} size="sm" tone="ai">
              {TECH_BY_ID[t]?.name ?? t}
            </Badge>
          ))}
          <span className="ml-auto text-2xs text-fg-subtle">{formatDate(k.date)}</span>
        </div>
      </article>
    </li>
  )
}

function KnowledgeHome() {
  const item = NAV_BY_ID.knowledge
  const s = useInnovationSnapshot()
  const user = useSession((x) => x.user.name)
  const navigate = useNavigate()
  const setCopilot = useUi((x) => x.setCopilot)
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const kind = (params.get('kind') ?? '') as KnowledgeKind | ''
  const fn = (params.get('fn') ?? '') as FunctionId | ''
  const tech = params.get('tech') ?? ''
  const theme = (params.get('theme') ?? '') as ThemeId | ''
  const tab = params.get('tab') === 'relationships' ? 'relationships' : 'search'
  const sort: Sort = (params.get('sort') as Sort) || (q ? 'relevance' : 'newest')
  const [text, setText] = useState(q)
  const [shown, setShown] = useState(PAGE)
  const setP = (patch: Record<string, string>) =>
    setParams(() => {
      const next = liveSearchParams()
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    }, { replace: true })

  const filter = (k: KnowledgeItem) => (!kind || k.kind === kind) && (!fn || k.functions.includes(fn)) && (!tech || k.technologies.includes(tech)) && (!theme || k.themes.includes(theme))
  const noKind = (k: KnowledgeItem) => (!fn || k.functions.includes(fn)) && (!tech || k.technologies.includes(tech)) && (!theme || k.themes.includes(theme))
  const hits = useMemo(() => (q ? s.knowledgeIndex.search(q, { limit: 200, minScore: 0.08 }) : []), [q, s])
  const pool: SemanticHit<KnowledgeItem>[] = q ? hits : s.knowledge.map((k) => ({ item: k, score: 0, concepts: [], terms: [] }))
  const results = pool.filter((h) => filter(h.item)).sort((a, b) => (sort === 'relevance' && q ? b.score - a.score : b.item.date.localeCompare(a.item.date)))
  const kindCount = (k: KnowledgeKind) => pool.filter((h) => h.item.kind === k && noKind(h.item)).length
  const filtered = Boolean(q || kind || fn || tech || theme)

  // Recommended: items that match the functions and themes of the user's own ideas, newest first.
  const mine = s.ideas.filter((i) => i.author === user || i.contributors.some((c) => c.name === user))
  const myFns = new Set(mine.map((i) => i.fn).filter(Boolean))
  const myThemes = new Set(mine.map((i) => i.theme).filter(Boolean))
  const recommended = s.knowledge
    .filter((k) => k.source === 'authored')
    .map((k) => ({ k, score: k.functions.filter((f) => myFns.has(f)).length * 2 + k.themes.filter((t) => myThemes.has(t)).length + (k.kind === 'Lesson learned' || k.kind === 'Best practice' ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || b.k.date.localeCompare(a.k.date))
    .slice(0, 4)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setP({ q: text.trim(), sort: '', tab: '' })
    setShown(PAGE)
  }

  /* Relationships: technologies × business functions, across knowledge items and live ideas. */
  const ideaTech = useMemo(() => new Map(s.ideas.filter((i) => ACTIVE.includes(i.status)).map((i) => [i.id, technologiesIn(`${i.title} ${i.problem} ${i.solution}`)])), [s])
  const cell = (t: string, f: FunctionId) => ({
    k: s.knowledge.filter((k) => k.source === 'authored' && k.technologies.includes(t) && k.functions.includes(f)).length,
    i: s.ideas.filter((i) => i.fn === f && ideaTech.get(i.id)?.includes(t)).length,
  })
  const matrix = TECHNOLOGIES.map((t) => ({ t, cells: FUNCTIONS.map((f) => ({ f, ...cell(t.id, f.id) })) }))
  const maxCell = Math.max(1, ...matrix.flatMap((r) => r.cells.map((c) => c.k + c.i)))
  const focusTech = tech || matrix.sort((a, b) => b.cells.reduce((n, c) => n + c.k + c.i, 0) - a.cells.reduce((n, c) => n + c.k + c.i, 0))[0]?.t.id || 'ml'
  const techGraph = (): GraphGroup[] => {
    const t = focusTech
    const fns = FUNCTIONS.map((f) => ({ f, ...cell(t, f.id) })).filter((c) => c.k + c.i > 0)
    const ideas = s.ideas.filter((i) => ideaTech.get(i.id)?.includes(t) && (!fn || i.fn === fn)).sort((a, b) => (b.potentialCr ?? 0) - (a.potentialCr ?? 0))
    const inits = ideas.filter((i) => i.status === 'Implemented' || i.status === 'InImplementation').slice(0, 4)
    const know = s.knowledge.filter((k) => k.source === 'authored' && k.technologies.includes(t)).slice(0, 5)
    return [
      { kind: 'function', label: 'Business functions', nodes: fns.map((c) => ({ id: c.f.id, label: c.f.name, weight: c.k + c.i, to: `/knowledge?fn=${c.f.id}&tech=${t}` })) },
      { kind: 'knowledge', label: 'Knowledge', nodes: know.map((k) => ({ id: k.id, label: k.title, to: `/knowledge/${k.id}` })) },
      { kind: 'idea', label: 'Live ideas', nodes: ideas.filter((i) => !inits.includes(i)).slice(0, 6).map((i) => ({ id: i.id, label: i.title, weight: i.potentialCr, to: `/ideas/${i.id}` })) },
      { kind: 'initiative', label: 'Initiatives', nodes: inits.map((i) => ({ id: i.id, label: i.title, weight: i.realizedCr || i.potentialCr, to: canOpen(s.role, 'portfolio') ? `/portfolio?idea=${i.id}` : `/ideas/${i.id}` })) },
    ]
  }

  return (
    <Page
      header={{
        title: item.label,
        description: 'Historical ideas, completed initiatives, rejected ideas, lessons learned, business cases, best practices and technology trends in one searchable place.',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: item.label }],
        actions: (
          <Button variant="ai-soft" onClick={() => setCopilot(true, q ? `Find lessons learned on ${q}` : 'Find lessons learned on predictive maintenance')}>
            Ask Copilot
          </Button>
        ),
      }}
    >
      <form onSubmit={submit} className="mb-3 flex flex-col gap-2 sm:flex-row" role="search">
        <SearchInput aria-label="Search the Knowledge Hub" size="lg" placeholder="Describe what you’re looking for, e.g. reduce procurement cost with suppliers" value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
        <Button type="submit" variant="primary" size="lg">
          Search
        </Button>
      </form>
      <p className="mb-4 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        <AiBadge>Semantic search · simulated</AiBadge>
        Finds items by meaning, so “procurement cost reduction” also finds sourcing savings, supplier spend and tenders. {s.knowledge.length} items, {s.knowledge.filter((k) => k.source === 'idea').length} of them from idea records.
      </p>

      <Tabs
        ariaLabel="Knowledge Hub"
        className="mb-4"
        value={tab}
        onChange={(t) => setP({ tab: t === 'search' ? '' : t })}
        items={[
          { id: 'search', label: q ? 'Search results' : 'Browse', icon: 'search', count: results.length },
          { id: 'relationships', label: 'Relationships', icon: 'layers' },
        ]}
      />

      {tab === 'search' && (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Content type">
            <button type="button" onClick={() => setP({ kind: '' })} aria-pressed={!kind} className={cx('rounded-full border px-3 py-1 text-xs font-medium', !kind ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-border bg-white text-fg-secondary hover:bg-gray-50')}>
              All ({pool.filter((h) => noKind(h.item)).length})
            </button>
            {KNOWLEDGE_KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setP({ kind: kind === k ? '' : k })} aria-pressed={kind === k} className={cx('inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium', kind === k ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-border bg-white text-fg-secondary hover:bg-gray-50')}>
                <Icon name={KIND_ICON[k]} size={12} /> {k} ({kindCount(k)})
              </button>
            ))}
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select aria-label="Business function" value={fn} onChange={(e) => setP({ fn: e.target.value })} options={[{ value: '', label: 'All functions' }, ...FUNCTIONS.map((f) => ({ value: f.id, label: f.name }))]} />
            <Select aria-label="Technology" value={tech} onChange={(e) => setP({ tech: e.target.value })} options={[{ value: '', label: 'All technologies' }, ...TECHNOLOGIES.map((t) => ({ value: t.id, label: t.name }))]} />
            <Select aria-label="Theme" value={theme} onChange={(e) => setP({ theme: e.target.value })} options={[{ value: '', label: 'All themes' }, ...THEMES.map((t) => ({ value: t.id, label: t.name }))]} />
            <Select aria-label="Sort" value={sort} onChange={(e) => setP({ sort: e.target.value })} options={[...(q ? [{ value: 'relevance', label: 'Most relevant' }] : []), { value: 'newest', label: 'Newest first' }]} />
          </div>
          {filtered && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {q && <Tag onRemove={() => (setText(''), setP({ q: '', sort: '' }))}>“{q}”</Tag>}
              {kind && <Tag onRemove={() => setP({ kind: '' })}>{kind}</Tag>}
              {fn && <Tag onRemove={() => setP({ fn: '' })}>{FUNCTION_NAME[fn]}</Tag>}
              {tech && <Tag onRemove={() => setP({ tech: '' })}>{TECH_BY_ID[tech]?.name}</Tag>}
              {theme && <Tag onRemove={() => setP({ theme: '' })}>{THEME_NAME[theme]}</Tag>}
              <Button size="sm" variant="ghost" onClick={() => (setText(''), setP({ q: '', kind: '', fn: '', tech: '', theme: '', sort: '' }))}>
                Clear all
              </Button>
            </div>
          )}

          {!filtered && (
            <section aria-label="Recommended for you" className="mb-[var(--layout-gap)]">
              <h2 className="mb-2 text-sm font-semibold">Recommended for you</h2>
              <ul className="grid gap-[var(--layout-gap)] sm:grid-cols-2 xl:grid-cols-4">
                {recommended.map(({ k }) => (
                  <KnowledgeCard key={k.id} k={k} onOpen={() => navigate(`/knowledge/${k.id}`)} />
                ))}
              </ul>
              <h2 className="mt-6 mb-2 text-sm font-semibold">All knowledge, newest first</h2>
            </section>
          )}

          {results.length === 0 ? (
            <Card>
              <EmptyState icon="book" title="Nothing matches" description="Try other words, or remove a filter. Search works on meaning, so describe the problem in your own words." />
            </Card>
          ) : (
            <>
              <ul className="grid gap-[var(--layout-gap)] sm:grid-cols-2 xl:grid-cols-3" aria-label="Knowledge results">
                {results.slice(0, shown).map((h) => (
                  <KnowledgeCard key={h.item.id} k={h.item} hit={q ? h : undefined} onOpen={() => navigate(`/knowledge/${h.item.id}`)} />
                ))}
              </ul>
              {results.length > shown && (
                <div className="mt-4 text-center">
                  <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                    Show more ({results.length - shown} more)
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === 'relationships' && (
        <div className="space-y-[var(--layout-gap)]">
          <Card flush className="overflow-hidden">
            <CardHeader divider title="Technologies × business functions" icon="table" description="Knowledge items and live ideas that apply each technology in each function. Select a cell to see them." />
            <div className="ih-scroll overflow-x-auto">
              <table className="w-full min-w-[860px] text-xs">
                <caption className="sr-only">Technologies by business function</caption>
                <thead className="bg-[var(--table-head-bg)] text-[var(--table-head-fg)]">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left font-medium">Technology</th>
                    {FUNCTIONS.map((f) => (
                      <th key={f.id} scope="col" className="px-2 py-2 text-center font-medium">
                        {f.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {TECHNOLOGIES.map((t) => {
                    const row = matrix.find((r) => r.t.id === t.id)!
                    return (
                      <tr key={t.id}>
                        <th scope="row" className="px-3 py-1.5 text-left font-medium">
                          <button type="button" className={cx('hover:underline', focusTech === t.id && 'text-primary-700')} onClick={() => setP({ tech: t.id })}>
                            {t.name}
                          </button>
                        </th>
                        {row.cells.map((c) => {
                          const n = c.k + c.i
                          return (
                            <td key={c.f.id} className="px-1 py-1 text-center">
                              {n ? (
                                <button
                                  type="button"
                                  aria-label={`${t.name} in ${c.f.name}: ${c.k} knowledge items, ${c.i} ideas`}
                                  onClick={() => setP({ tab: '', tech: t.id, fn: c.f.id, kind: '', q: '' })}
                                  className="h-7 w-full rounded font-medium tabular"
                                  style={{ background: `rgb(79 70 229 / ${0.08 + (n / maxCell) * 0.6})`, color: n / maxCell > 0.55 ? '#fff' : '#1f2a6b' }}
                                >
                                  {n}
                                </button>
                              ) : (
                                <span className="text-fg-subtle">·</span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <Card>
            <CardHeader
              title={`Relationship map: ${TECH_BY_ID[focusTech]?.name}`}
              icon="layers"
              description="How this technology connects business functions, knowledge, live ideas and initiatives."
              actions={<Select size="sm" aria-label="Technology for the map" value={focusTech} className="w-56" onChange={(e) => setP({ tech: e.target.value })} options={TECHNOLOGIES.map((t) => ({ value: t.id, label: t.name }))} />}
            />
            <RelationshipGraph center={TECH_BY_ID[focusTech]?.name ?? focusTech} groups={techGraph()} label={`Relationships for ${TECH_BY_ID[focusTech]?.name}`} />
          </Card>
        </div>
      )}
    </Page>
  )
}

function KnowledgeItemPage() {
  const { id } = useParams()
  const s = useInnovationSnapshot()
  const navigate = useNavigate()
  const setCopilot = useUi((x) => x.setCopilot)
  const k = s.knowledge.find((x) => x.id === id)
  if (!k) {
    return (
      <Page>
        <Card>
          <EmptyState icon="book" title="Knowledge item not found" description="It may come from an idea you can’t access." action={<Button onClick={() => navigate('/knowledge')}>Back to the Knowledge Hub</Button>} />
        </Card>
      </Page>
    )
  }
  const ideas = k.ideaIds.map((x) => s.ideas.find((i) => i.id === x)).filter((x): x is IdeaRecord => Boolean(x))
  const related = s.knowledgeIndex.related(k, { limit: 6, filter: (x) => !(x.source === 'idea' && x.ideaId === k.ideaId) })
  const initiatives = [
    ...ideas.filter((i) => i.status === 'Implemented' || i.status === 'InImplementation'),
    ...s.knowledge.filter((x) => x.kind === 'Completed initiative' && x.id !== k.id && related.some((r) => r.item.id === x.id)).flatMap((x) => (x.ideaId ? (s.ideas.find((i) => i.id === x.ideaId) ?? []) : [])),
  ]
  const ideaTo = (i: IdeaRecord) => s.ideaRoute(i.id)
  const groups: GraphGroup[] = [
    { kind: 'function', label: 'Business functions', nodes: k.functions.map((f) => ({ id: f, label: FUNCTION_NAME[f], to: `/knowledge?fn=${f}` })) },
    { kind: 'technology', label: 'Technologies', nodes: k.technologies.map((t) => ({ id: t, label: TECH_BY_ID[t]?.name ?? t, to: `/knowledge?tab=relationships&tech=${t}` })) },
    { kind: 'idea', label: 'Ideas', nodes: ideas.filter((i) => !initiatives.includes(i)).slice(0, 6).map((i) => ({ id: i.id, label: i.title, to: ideaTo(i), weight: i.potentialCr })) },
    { kind: 'initiative', label: 'Initiatives', nodes: [...new Set(initiatives)].slice(0, 4).map((i) => ({ id: i.id, label: `${s.demands.find((d) => d.ideaId === i.id)?.id ?? i.id} ${i.title}`, to: ideaTo(i), weight: i.realizedCr || i.potentialCr })) },
    { kind: 'knowledge', label: 'Related knowledge', nodes: related.slice(0, 4).map((r) => ({ id: r.item.id, label: r.item.title, to: `/knowledge/${r.item.id}`, weight: r.score })) },
  ]
  return (
    <Page
      header={{
        title: k.title,
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'Knowledge Hub', to: '/knowledge' }, { label: k.id }],
        meta: (
          <Badge tone={KIND_TONE[k.kind]} icon={KIND_ICON[k.kind]}>
            {k.kind}
          </Badge>
        ),
        description: `${k.id} · ${k.author} · ${formatDate(k.date)}${k.source === 'idea' ? ' · generated from the idea record' : ''}`,
        actions: (
          <>
            {k.ideaId && (
              <Button variant="secondary" icon="lightbulb" onClick={() => navigate(s.ideaRoute(k.ideaId!))}>
                Open idea
              </Button>
            )}
            <Button variant="ai-soft" onClick={() => setCopilot(true, `Find ideas related to ${k.title.replace(/ –.*$/, '').toLowerCase()}`)}>
              Ask Copilot
            </Button>
          </>
        ),
      }}
    >
      <div className="grid gap-[var(--layout-gap)] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-[var(--layout-gap)]">
          <Card>
            <p className="text-base text-fg">{k.summary}</p>
            {k.metric && (
              <p className="mt-3">
                <Badge tone="success">{k.metric}</Badge>
              </p>
            )}
            <div className="mt-4 space-y-3 text-sm text-fg-secondary">
              {k.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            {k.keyPoints.length > 0 && (
              <div className="mt-5 rounded-lg bg-gray-50 p-4">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase">{k.kind === 'Lesson learned' ? 'Lessons' : 'Key points'}</h2>
                <ul className="space-y-1.5 text-sm">
                  {k.keyPoints.map((p) => (
                    <li key={p} className="flex items-start gap-2">
                      <Icon name="check" size={14} className="mt-0.5 shrink-0 text-primary-600" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Relationships" icon="layers" description="Business functions, technologies, ideas and initiatives connected to this item." />
            <RelationshipGraph center={k.title} groups={groups} label={`Relationships for ${k.id}`} />
          </Card>
        </div>
        <div className="min-w-0 space-y-[var(--layout-gap)]">
          <Card>
            <CardHeader title="Details" icon="info" />
            <dl className="space-y-3 text-sm">
              {[
                ['Business functions', k.functions.map((f) => FUNCTION_NAME[f])],
                ['Themes', k.themes.map((t) => THEME_NAME[t])],
                ['Technologies', k.technologies.map((t) => TECH_BY_ID[t]?.name ?? t)],
                ['Tags', k.tags],
              ].map(([label, vals]) => (
                <div key={label as string}>
                  <dt className="text-2xs font-semibold tracking-wide text-fg-subtle uppercase">{label as string}</dt>
                  <dd className="mt-1 flex flex-wrap gap-1">{(vals as string[]).length ? (vals as string[]).map((v) => <Badge key={v} size="sm">{v}</Badge>) : <span className="text-fg-subtle">—</span>}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardHeader title="Linked ideas" icon="lightbulb" description={k.source === 'authored' ? 'Ideas this item applies to, by concept.' : undefined} />
            {ideas.length === 0 ? (
              <p className="text-sm text-fg-muted">No linked ideas you can see.</p>
            ) : (
              <ul className="space-y-2" aria-label="Linked ideas">
                {ideas.slice(0, 8).map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-2 text-sm">
                    <button type="button" className="min-w-0 text-left text-link hover:underline" onClick={() => navigate(ideaTo(i))}>
                      {i.title}
                      <span className="block text-xs text-fg-muted">
                        {i.id} · {IDEA_STATUS_LABEL[i.status]}
                      </span>
                    </button>
                    <IdeaStatusBadge status={i.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Related content" icon="sparkles" description="Recommended by semantic similarity (simulated)." />
            <ul className="space-y-2" aria-label="Related content">
              {related.map((r) => (
                <li key={r.item.id}>
                  <button type="button" className="w-full text-left text-sm hover:underline" onClick={() => navigate(`/knowledge/${r.item.id}`)}>
                    <span className="text-link">{r.item.title}</span>
                    <span className="block text-xs text-fg-muted">
                      {r.item.kind} · {Math.round(r.score * 100)}% similar{r.concepts.length ? ` · ${r.concepts.slice(0, 2).join(', ')}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </Page>
  )
}

/** /knowledge/* */
export function KnowledgeRoutes() {
  return (
    <Routes>
      <Route index element={<KnowledgeHome />} />
      <Route path=":id" element={<KnowledgeItemPage />} />
    </Routes>
  )
}
