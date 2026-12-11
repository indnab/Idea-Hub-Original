import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { NAV_ITEMS } from '../../app/navigation'
import type { AiContext } from '../../services/ai/platform/types'
import { useAllIdeas } from '../../store/ideaStore'
import { useSession } from '../../store/sessionStore'

/** The Copilot's view of where the user is: page, role and the record open on screen. */
export function useCopilotContext(): AiContext {
  const { pathname, search } = useLocation()
  const role = useSession((s) => s.role)
  const userName = useSession((s) => s.user.name)
  const ideas = useAllIdeas()
  return useMemo(() => {
    const page = NAV_ITEMS.find((n) => (n.path === '/' ? pathname === '/' : pathname.startsWith(n.path)))
    const ideaId = pathname.match(/^\/(?:ideas|studio|demand|evaluations)\/(IDEA-\d{4})/)?.[1] ?? new URLSearchParams(search).get('idea') ?? undefined
    const knowledgeId = pathname.match(/^\/knowledge\/([A-Z]{2}-[\w-]+)/)?.[1]
    const entity = ideaId
      ? { kind: 'idea' as const, id: ideaId, title: ideas.find((i) => i.id === ideaId)?.title }
      : knowledgeId
        ? { kind: 'knowledge' as const, id: knowledgeId }
        : undefined
    return { role, userName, path: pathname, pageId: page?.id, pageLabel: page?.label, entity }
  }, [pathname, search, role, userName, ideas])
}
