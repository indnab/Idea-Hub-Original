import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { NAV_BY_ID, canOpen, navForRole } from '../app/navigation'
import { Icon, type IconName } from '../components/icons/Icon'
import { Badge } from '../components/ui/Badge'
import { cx } from '../lib/cx'
import { SEARCH_RECORDS, type SearchKind } from '../mock/shell'
import { canSeeHub } from '../domain/access'
import { hubStatus } from '../domain/ideahub'
import { THEME_NAME } from '../mock/catalog'
import { useCampaigns } from '../store/campaignStore'
import { useAllIdeas } from '../store/ideaStore'
import { IDEA_STATUS_LABEL } from '../domain/idea'
import { useRole, useSession } from '../store/sessionStore'
import { useUi } from '../store/uiStore'

interface Result {
  key: string
  group: 'Pages' | 'IdeaHubs' | 'Ideas' | 'Opportunities' | 'Knowledge'
  title: string
  subtitle: string
  icon: IconName
  to: string
}

const KIND_GROUP: Record<SearchKind, Result['group']> = { IdeaHub: 'IdeaHubs', Idea: 'Ideas', Opportunity: 'Opportunities', Knowledge: 'Knowledge' }
const KIND_ICON: Record<SearchKind, IconName> = { IdeaHub: 'layers', Idea: 'lightbulb', Opportunity: 'flag', Knowledge: 'book' }

function matches(text: string, query: string) {
  const hay = text.toLowerCase()
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
}

/** Top-bar trigger. Wide field on tablet/desktop, icon on phones. */
export function SearchTrigger() {
  const setOpen = useUi((s) => s.setSearch)
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 w-full max-w-md items-center gap-2 rounded-lg border border-border bg-gray-50 px-3 text-sm text-fg-subtle transition-colors hover:border-border-strong hover:bg-white md:flex"
      >
        <Icon name="search" size={16} />
        <span className="flex-1 truncate text-left">Search IdeaHubs, ideas, knowledge…</span>
        <kbd className="rounded border border-border bg-white px-1.5 py-0.5 font-sans text-2xs font-medium text-fg-muted">{mac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="inline-flex size-9 items-center justify-center rounded-lg text-fg-muted hover:bg-gray-100 hover:text-fg md:hidden"
      >
        <Icon name="search" size={18} />
      </button>
    </>
  )
}

/**
 * Command-palette style global search (FR-X-02). Results are limited to pages and records the
 * current role may open. ⌘K / Ctrl+K or "/" opens it from anywhere.
 */
export function GlobalSearch() {
  const open = useUi((s) => s.searchOpen)
  const setOpen = useUi((s) => s.setSearch)

  // Global shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!useUi.getState().searchOpen)
      } else if (e.key === '/' && !typing && !useUi.getState().searchOpen) {
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [setOpen])

  // The dialog mounts on open, so its query and selection always start empty.
  return open ? <SearchDialog onClose={() => setOpen(false)} /> : null
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const role = useRole()
  const userName = useSession((s) => s.user.name)
  const hubs = useCampaigns((s) => s.hubs)
  const joined = useCampaigns((s) => s.joined)
  const ideas = useAllIdeas()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  // Knowledge Hub: the same semantic index the Knowledge Hub and the Copilot use, loaded on demand.
  const [knowledge, setKnowledge] = useState<{ query: string; result: Result }[]>([])
  useEffect(() => {
    if (query.trim().length < 3 || !canOpen(role, 'knowledge')) return
    let live = true
    const t = window.setTimeout(() => {
      void import('../services/ai/platform/snapshot').then(({ takeSnapshot }) => {
        if (!live) return
        const hits = takeSnapshot().knowledgeIndex.search(query, { limit: 5, minScore: 0.12, filter: (k) => k.source === 'authored' || /^(CI|RI)-/.test(k.id) })
        setKnowledge(hits.map((h) => ({ query, result: { key: h.item.id, group: 'Knowledge' as const, title: h.item.title, subtitle: `${h.item.id} · ${h.item.kind}`, icon: 'book' as const, to: `/knowledge/${h.item.id}` } })))
      })
    }, 120)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [query, role, ideas])

  const results = useMemo<Result[]>(() => {
    const pages: Result[] = navForRole(role)
      .filter((n) => !query || matches(`${n.label} ${n.description}`, query))
      .map((n) => ({ key: `page-${n.id}`, group: 'Pages', title: n.label, subtitle: n.description, icon: n.icon, to: n.path }))
    const records: Result[] = query
      ? SEARCH_RECORDS.filter((r) => canOpen(role, r.nav) && matches(`${r.title} ${r.subtitle} ${r.keywords} ${r.id}`, query)).map((r) => ({
          key: r.id,
          group: KIND_GROUP[r.kind],
          title: r.title,
          subtitle: `${r.id} · ${r.subtitle}`,
          icon: KIND_ICON[r.kind],
          to: `${NAV_BY_ID[r.nav].path}?ref=${encodeURIComponent(r.id)}`,
        }))
      : []
    const hubResults: Result[] = query
      ? hubs
          .filter((h) => hubStatus(h) !== 'Draft' && canSeeHub(h, role, userName, joined) && matches(`${h.title} ${h.objective} ${h.id} ${h.theme ? THEME_NAME[h.theme] : ''}`, query))
          .slice(0, 6)
          .map((h) => ({ key: h.id, group: 'IdeaHubs', title: h.title, subtitle: `${h.id} · ${hubStatus(h)} · ${h.participants} participants · ${h.ideaCount} ideas`, icon: 'layers', to: `/discover/${h.id}` }))
      : []
    const ideaResults: Result[] = query
      ? ideas
          .filter((i) => {
            if (i.author === userName) return true
            if (i.status === 'Draft') return false
            const hub = hubs.find((h) => h.id === i.hubId)
            return !hub || canSeeHub(hub, role, userName, joined)
          })
          .filter((i) => matches(`${i.title} ${i.id} ${i.problem}`, query))
          .slice(0, 6)
          .map((i) => ({ key: i.id, group: 'Ideas', title: i.title || 'Untitled idea', subtitle: `${i.id} · ${IDEA_STATUS_LABEL[i.status]}${i.netScore ? ` · net score ${i.netScore.toFixed(1)}` : ''}`, icon: 'lightbulb', to: i.status === 'Draft' ? `/ideas/${i.id}/build` : `/ideas/${i.id}` }))
      : []
    return [...hubResults, ...ideaResults, ...(query ? knowledge.filter((k) => k.query === query).map((k) => k.result) : []), ...records, ...(query ? pages : pages.slice(0, 6))]
  }, [query, role, hubs, joined, userName, ideas, knowledge])

  const go = (r: Result) => {
    onClose()
    navigate(r.to)
  }

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(results.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      go(results[active])
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  const groups = results.reduce<Record<string, Result[]>>((acc, r) => {
    ;(acc[r.group] ??= []).push(r)
    return acc
  }, {})
  let index = -1

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-modal)] flex justify-center p-2 pt-[8vh] sm:p-6 sm:pt-[12vh]">
      <div className="absolute inset-0 animate-fade-in bg-[var(--overlay-bg)]" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Search" className="relative flex max-h-[76dvh] w-full max-w-xl animate-slide-up flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Icon name="search" size={18} className="text-fg-subtle" />
          <input
            ref={input}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Search IdeaHubs, ideas, opportunities, knowledge…"
            role="combobox"
            aria-expanded="true"
            aria-controls="global-search-results"
            aria-activedescendant={results[active] ? `gs-${results[active].key}` : undefined}
            className="h-14 flex-1 bg-transparent text-base text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-2xs text-fg-muted sm:inline">Esc</kbd>
        </div>
        <div id="global-search-results" role="listbox" className="ih-scroll flex-1 overflow-y-auto p-2">
          {results.length === 0 && (
            <p className="px-3 py-10 text-center text-sm text-fg-muted">
              No results for “{query}”. Results only include pages and records your role can open.
            </p>
          )}
          {Object.entries(groups).map(([group, items]) => (
            <div key={group} className="mb-2 last:mb-0" role="group" aria-label={group}>
              <p className="ih-overline px-3 pt-2 pb-1 text-fg-subtle">{group === 'Pages' && !query ? 'Go to' : group}</p>
              {items.map((r) => {
                index += 1
                const i = index
                return (
                  <div
                    key={r.key}
                    id={`gs-${r.key}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                    className={cx('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2', i === active && 'bg-primary-25')}
                  >
                    <span className={cx('inline-flex size-8 shrink-0 items-center justify-center rounded-md border', i === active ? 'border-primary-100 bg-white text-primary-600' : 'border-border bg-gray-50 text-fg-muted')}>
                      <Icon name={r.icon} size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-fg">{r.title}</span>
                      <span className="block truncate text-xs text-fg-muted">{r.subtitle}</span>
                    </span>
                    {i === active && <Icon name="arrowRight" size={14} className="text-primary-600" />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <div className="hidden items-center gap-4 border-t border-border bg-gray-50 px-4 py-2 text-2xs text-fg-muted sm:flex">
          <span>↑↓ to move</span>
          <span>↵ to open</span>
          <span className="ml-auto inline-flex items-center gap-1">
            Showing results for your role <Badge size="sm" tone="neutral">{role === 'DecisionMaker' ? 'Decision Maker' : role}</Badge>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
