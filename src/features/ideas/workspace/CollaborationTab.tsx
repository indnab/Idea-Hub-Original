import { Fragment, useState, type ReactNode } from 'react'
import { AiSparkle } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Button, IconButton } from '../../../components/ui/Button'
import { Card, CardHeader } from '../../../components/ui/Card'
import { Checkbox, Segmented } from '../../../components/ui/Choice'
import { Input, Select, Textarea } from '../../../components/ui/Input'
import { canManageHub } from '../../../domain/access'
import { APP_TODAY, daysAgo, formatDate, formatRelative } from '../../../domain/dates'
import type { ActivityEntry, Contributor, IdeaComment } from '../../../domain/idea'
import { cx } from '../../../lib/cx'
import { PEOPLE } from '../../../mock/catalog'
import type { IdeaWorkspaceState } from './useIdeaWorkspace'

const MAX_CONTRIBUTORS = 10

/** Highlights @mentions of people on the idea. */
function WithMentions({ text, names }: { text: string; names: string[] }) {
  if (!names.length) return <>{text}</>
  const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))`, 'g')
  return (
    <>
      {text.split(re).map((part, i) =>
        part.startsWith('@') && names.includes(part.slice(1)) ? (
          <span key={i} className="rounded bg-primary-50 px-0.5 font-medium text-primary-700">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

function Composer({ placeholder, onSend, people, submitLabel = 'Post', autoFocus, onCancel }: { placeholder: string; onSend: (t: string) => void; people: string[]; submitLabel?: string; autoFocus?: boolean; onCancel?: () => void }) {
  const [text, setText] = useState('')
  const send = () => {
    if (!text.trim()) return
    onSend(text)
    setText('')
  }
  return (
    <div>
      <Textarea
        aria-label={placeholder}
        rows={2}
        value={text}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send()
        }}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {people.slice(0, 4).map((p) => (
            <button key={p} type="button" onClick={() => setText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}@${p} `)} className="rounded-full border border-border px-2 py-0.5 text-2xs text-fg-muted hover:border-primary-300 hover:text-primary-700">
              @{p}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {onCancel && (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button size="sm" variant="primary" icon="send" disabled={!text.trim()} onClick={send}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

function CommentBody({ c, names, children }: { c: IdeaComment; names: string[]; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      {c.ai ? (
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ai-50 ring-1 ring-ai-200">
          <AiSparkle size={15} />
        </span>
      ) : (
        <Avatar name={c.author} size="sm" />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-medium text-fg">{c.author}</span>
          {c.ai && (
            <Badge tone="ai" size="sm">
              AI · simulated
            </Badge>
          )}
          <span className="text-xs text-fg-subtle">{formatRelative(c.at)}</span>
        </p>
        <p className="mt-0.5 text-sm whitespace-pre-line text-fg-secondary">
          <WithMentions text={c.text} names={names} />
        </p>
        {children}
      </div>
    </div>
  )
}

const ACTIVITY_ICON: Record<ActivityEntry['kind'], Parameters<typeof Icon>[0]['name']> = {
  created: 'plus',
  saved: 'download',
  submitted: 'send',
  status: 'flag',
  edited: 'pencil',
  ai: 'sparkles',
  comment: 'message',
  reply: 'message',
  resolved: 'checkCircle',
  action: 'clipboardCheck',
  'action-done': 'check',
  contributor: 'users',
  attachment: 'paperclip',
  restored: 'history',
}

export function CollaborationTab({ w }: { w: IdeaWorkspaceState }) {
  const idea = w.idea!
  const [show, setShow] = useState<'open' | 'resolved'>('open')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [person, setPerson] = useState('')
  const [perm, setPerm] = useState<Contributor['permission']>('Comment')
  const [actionTitle, setActionTitle] = useState('')
  const [actionOwner, setActionOwner] = useState(idea.author)
  const [actionDue, setActionDue] = useState(daysAgo(-7))

  const team = [idea.author, ...idea.contributors.map((c) => c.name)]
  const names = Array.from(new Set([...team, ...PEOPLE.map((p) => p.name), w.user.name]))
  const comments = idea.comments ?? []
  const threads = comments.filter((c) => !c.parentId).sort((a, b) => b.at.localeCompare(a.at))
  const shown = threads.filter((t) => (show === 'open' ? !t.resolved : t.resolved))
  const replies = (id: string) => comments.filter((c) => c.parentId === id).sort((a, b) => a.at.localeCompare(b.at))
  const actions = [...(idea.actionItems ?? [])].sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due))
  const activity = [...(idea.activity ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25)
  const canInvite = w.isAuthor || (w.hub ? canManageHub(w.hub, w.role, w.user.name) : false)
  const available = PEOPLE.filter((p) => p.name !== idea.author && !idea.contributors.some((c) => c.name === p.name))

  return (
    <div className="grid gap-[var(--layout-gap)] lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* Discussions */}
      <Card>
        <CardHeader
          title="Discussion"
          icon="message"
          description="Threads with replies. Use @name to mention someone."
          actions={<Segmented size="sm" ariaLabel="Show threads" value={show} onChange={setShow} options={[{ value: 'open', label: `Open (${threads.filter((t) => !t.resolved).length})` }, { value: 'resolved', label: `Resolved (${threads.filter((t) => t.resolved).length})` }]} />}
        />
        {w.discuss ? (
          <div className="mb-5">
            <Composer placeholder="Start a discussion…" people={team.filter((n) => n !== w.user.name)} onSend={(t) => w.addComment(t)} />
          </div>
        ) : (
          <p className="mb-5 rounded-lg bg-gray-50 px-3 py-2 text-xs text-fg-muted">Discussion is closed for this idea ({idea.status === 'Draft' ? 'drafts are private to the author and contributors' : 'a final decision has been made'}).</p>
        )}
        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-fg-muted">{show === 'open' ? 'No open discussions.' : 'No resolved discussions.'}</p>
        ) : (
          <ul className="space-y-5">
            {shown.map((t) => (
              <li key={t.id} className={cx('rounded-xl border p-4', t.ai ? 'border-ai-100 bg-ai-25/50' : 'border-border')}>
                <CommentBody c={t} names={names}>
                  <ul className="mt-3 space-y-3 border-l-2 border-border pl-4">
                    {replies(t.id).map((r) => (
                      <li key={r.id}>
                        <CommentBody c={r} names={names} />
                      </li>
                    ))}
                  </ul>
                  {replyTo === t.id ? (
                    <div className="mt-3">
                      <Composer
                        autoFocus
                        placeholder="Write a reply…"
                        submitLabel="Reply"
                        people={team.filter((n) => n !== w.user.name)}
                        onCancel={() => setReplyTo(null)}
                        onSend={(text) => {
                          w.addComment(text, t.id)
                          setReplyTo(null)
                        }}
                      />
                    </div>
                  ) : (
                    w.discuss && (
                      <div className="mt-2 flex gap-1">
                        <Button size="sm" variant="ghost" icon="message" onClick={() => setReplyTo(t.id)}>
                          Reply{replies(t.id).length ? ` (${replies(t.id).length})` : ''}
                        </Button>
                        <Button size="sm" variant="ghost" icon={t.resolved ? 'refresh' : 'checkCircle'} onClick={() => w.toggleResolved(t.id)}>
                          {t.resolved ? 'Reopen' : 'Resolve'}
                        </Button>
                      </div>
                    )
                  )}
                </CommentBody>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="space-y-[var(--layout-gap)]">
        {/* Contributors */}
        <Card>
          <CardHeader title="Contributors" icon="users" description={`${idea.contributors.length} of ${MAX_CONTRIBUTORS} · ${idea.author} is the author`} />
          <ul className="space-y-2.5">
            <li className="flex items-center gap-2.5">
              <Avatar name={idea.author} size="sm" />
              <span className="flex-1 text-sm font-medium">{idea.author}</span>
              <Badge size="sm">Author</Badge>
            </li>
            {idea.contributors.map((c) => (
              <li key={c.name} className="flex items-center gap-2.5">
                <Avatar name={c.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{c.name}</span>
                  {c.title && <span className="block truncate text-xs text-fg-muted">{c.title}</span>}
                </span>
                {canInvite ? (
                  <>
                    <Select size="sm" aria-label={`${c.name} permission`} value={c.permission} className="w-28" onChange={(e) => w.setPermission(c.name, e.target.value as Contributor['permission'])} options={[{ value: 'Comment', label: 'Comment' }, { value: 'Edit', label: 'Edit' }]} />
                    <IconButton icon="x" size="sm" label={`Remove ${c.name}`} onClick={() => w.removeContributor(c.name)} />
                  </>
                ) : (
                  <span className="text-xs text-fg-muted">Can {c.permission.toLowerCase()}</span>
                )}
              </li>
            ))}
          </ul>
          {canInvite && idea.contributors.length < MAX_CONTRIBUTORS && (
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <Select aria-label="Colleague to invite" value={person} placeholder="Invite a colleague…" onChange={(e) => setPerson(e.target.value)} options={available.map((p) => ({ value: p.id, label: `${p.name} – ${p.title}` }))} />
              <div className="flex items-center justify-between gap-2">
                <Segmented size="sm" ariaLabel="Permission" value={perm} onChange={setPerm} options={[{ value: 'Comment', label: 'Can comment' }, { value: 'Edit', label: 'Can edit' }]} />
                <Button
                  size="sm"
                  variant="primary"
                  icon="plus"
                  disabled={!person}
                  onClick={() => {
                    const p = PEOPLE.find((x) => x.id === person)
                    if (p) w.addContributor({ name: p.name, title: p.title, permission: perm })
                    setPerson('')
                  }}
                >
                  Invite
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Action items */}
        <Card>
          <CardHeader title="Action items" icon="clipboardCheck" description={`${actions.filter((a) => !a.done).length} open`} />
          {actions.length === 0 ? (
            <p className="text-sm text-fg-muted">No actions yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {actions.map((a) => {
                const overdue = !a.done && a.due < APP_TODAY
                return (
                  <li key={a.id} className="flex items-start gap-2">
                    <Checkbox aria-label={`Mark “${a.title}” ${a.done ? 'not done' : 'done'}`} checked={a.done} disabled={!w.discuss} onChange={() => w.toggleAction(a.id)} />
                    <span className="min-w-0 flex-1">
                      <span className={cx('block text-sm', a.done ? 'text-fg-subtle line-through' : 'text-fg')}>{a.title}</span>
                      <span className="block text-xs text-fg-muted">
                        {a.owner} · <span className={overdue ? 'font-medium text-danger-700' : undefined}>due {formatDate(a.due)}</span>
                        {a.source && <span className="text-ai-700"> · {a.source}</span>}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {w.discuss && (
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <Input aria-label="New action" placeholder="Add an action…" value={actionTitle} onChange={(e) => setActionTitle(e.target.value)} />
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <Select size="sm" aria-label="Owner" value={actionOwner} onChange={(e) => setActionOwner(e.target.value)} options={team.map((n) => ({ value: n, label: n }))} />
                <Input size="sm" type="date" aria-label="Due date" value={actionDue} min={APP_TODAY} onChange={(e) => setActionDue(e.target.value)} />
              </div>
              <Button
                size="sm"
                variant="secondary"
                icon="plus"
                fullWidth
                disabled={actionTitle.trim().length < 3}
                onClick={() => {
                  w.addAction({ title: actionTitle.trim(), owner: actionOwner, due: actionDue })
                  setActionTitle('')
                }}
              >
                Add action
              </Button>
            </div>
          )}
        </Card>

        {/* Activity */}
        <Card>
          <CardHeader title="Activity history" icon="history" />
          {activity.length === 0 ? (
            <p className="text-sm text-fg-muted">No activity recorded yet.</p>
          ) : (
            <ol className="relative space-y-3 before:absolute before:top-1 before:bottom-1 before:left-[11px] before:w-px before:bg-border">
              {activity.map((a) => (
                <li key={a.id} className="relative flex items-start gap-3">
                  <span className={cx('relative z-[1] inline-flex size-6 shrink-0 items-center justify-center rounded-full ring-2 ring-white', a.kind === 'ai' ? 'bg-ai-50 text-ai-600' : 'bg-gray-100 text-fg-muted')}>
                    <Icon name={ACTIVITY_ICON[a.kind]} size={12} />
                  </span>
                  <span className="text-sm text-fg-secondary">
                    <span className="font-medium text-fg">{a.actor}</span> {a.text}
                    <span className="block text-xs text-fg-subtle">{formatRelative(a.at)}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  )
}
