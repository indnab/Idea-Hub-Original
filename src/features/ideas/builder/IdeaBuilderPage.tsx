import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../../../components/icons/Icon'
import { Breadcrumbs } from '../../../components/layout/Page'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Segmented } from '../../../components/ui/Choice'
import { Modal } from '../../../components/ui/Modal'
import { toast } from '../../../components/ui/toastStore'
import { formatDate } from '../../../domain/dates'
import { filledFields, IDEA_FIELDS, type IdeaRecord } from '../../../domain/idea'
import { cx } from '../../../lib/cx'
import { useIdeaStore } from '../../../store/ideaStore'
import { IdeaStatusBadge } from '../ideaUi'
import { AssistantPanel } from './AssistantPanel'
import { StepCollaborate, StepConversation, StepDetails, StepEnrich, StepReview, type StepProps } from './BuilderSteps'
import { useIdeaBuilder } from './useIdeaBuilder'

const STEPS = [
  { id: 1, label: 'AI Conversation', icon: 'message' },
  { id: 2, label: 'Idea Details', icon: 'fileText' },
  { id: 3, label: 'Enrich and Analyze', icon: 'sparkles' },
  { id: 4, label: 'Collaborate', icon: 'users' },
  { id: 5, label: 'Review and Submit', icon: 'checkCircle' },
] as const

/**
 * Conversational AI Idea Builder (S-07). Split screen: the idea on the left (5 steps), the
 * assistant on the right. On phones the two panels switch with a toggle.
 */
export function IdeaBuilderPage({ initial }: { initial: IdeaRecord }) {
  const b = useIdeaBuilder(initial)
  const { idea } = b
  const saveDraft = useIdeaStore((s) => s.saveDraft)
  const submit = useIdeaStore((s) => s.submit)
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = useState<number>((location.state as { step?: number } | null)?.step ?? 1)
  const [mobilePanel, setMobilePanel] = useState<'idea' | 'assistant'>('assistant')
  const [confirm, setConfirm] = useState(false)
  const filled = filledFields(idea).length
  const isResubmission = idea.status === 'MoreInfoRequested'

  useEffect(() => {
    if (!b.dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [b.dirty])

  const goTo: StepProps['goTo'] = (s, anchor) => {
    setStep(s)
    setMobilePanel('idea')
    requestAnimationFrame(() => {
      if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      else document.getElementById('idea-left')?.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const onSave = () => {
    const stored = saveDraft(idea)
    b.setIdea(stored)
    b.markSaved()
    toast(`Draft saved as ${stored.id}. Find it in My Ideas.`, 'success')
    if (!idea.id) navigate(`/ideas/${stored.id}/build`, { replace: true, state: { step, builderKey: 'new' } })
  }

  const onSubmit = () => {
    const r = submit(idea)
    setConfirm(false)
    if (!r.ok) {
      toast(r.reason, 'danger')
      goTo(5)
      return
    }
    b.markSaved()
    toast(isResubmission ? `${r.idea.id} sent back to the Decision Maker.` : `${r.idea.id} submitted to ${b.hub?.title}.`, 'success')
    navigate(`/ideas/${r.idea.id}`)
  }

  const stepProps: StepProps = { b, goTo, showAssistant: () => setMobilePanel('assistant') }

  return (
    <div className="mx-auto flex w-full max-w-[var(--layout-content-max)] flex-col px-[var(--layout-page-px)] py-[var(--layout-page-py)] lg:h-[calc(100dvh-var(--layout-topbar-h))]">
      {/* Header */}
      <header className="mb-4 shrink-0">
        <Breadcrumbs items={[{ label: 'Original Idea Hub', to: '/' }, { label: 'My Ideas', to: '/ideas' }, { label: idea.id || 'New idea' }]} />
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{idea.title || 'New idea'}</h1>
              {idea.id && <Badge tone="neutral">{idea.id}</Badge>}
              <IdeaStatusBadge status={idea.status} />
              {b.dirty && <Badge tone="warning">Unsaved changes</Badge>}
            </div>
            <p className="mt-0.5 text-sm text-fg-muted">
              {filled} of {IDEA_FIELDS.length} fields · readiness {b.score}%{b.hub ? ` · for ${b.hub.title}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {idea.status === 'Draft' && (
              <Button variant="secondary" icon="download" onClick={onSave}>
                Save draft
              </Button>
            )}
            <Button variant="primary" icon="send" onClick={() => (b.canSubmit ? setConfirm(true) : (goTo(5), toast('A few things are still needed before you can submit.')))}>
              {isResubmission ? 'Send response' : 'Submit idea'}
            </Button>
          </div>
        </div>
      </header>

      {/* Phone panel switch */}
      <div className="mb-3 lg:hidden">
        <Segmented
          ariaLabel="Panel"
          value={mobilePanel}
          onChange={setMobilePanel}
          options={[
            { value: 'assistant', label: 'Assistant' },
            { value: 'idea', label: `Idea (${filled}/${IDEA_FIELDS.length})` },
          ]}
        />
      </div>

      <div className="grid min-h-0 flex-1 gap-[var(--layout-gap)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* LEFT: idea */}
        <section aria-label="Idea" className={cx('ih-card min-h-0 flex-col overflow-hidden', mobilePanel === 'idea' ? 'flex' : 'hidden lg:flex')}>
          <nav aria-label="Idea creation steps" className="shrink-0 border-b border-border">
            <ol className="ih-no-scrollbar flex overflow-x-auto px-2">
              {STEPS.map((s) => {
                const active = s.id === step
                const done = (s.id === 1 && filled === IDEA_FIELDS.length) || (s.id === 2 && filled === IDEA_FIELDS.length) || (s.id === 3 && Boolean(idea.impact)) || (s.id === 4 && idea.contributors.length > 0)
                return (
                  <li key={s.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => goTo(s.id)}
                      aria-current={active ? 'step' : undefined}
                      className={cx('-mb-px flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors', active ? 'border-primary-600 text-fg' : 'border-transparent text-fg-muted hover:text-fg')}
                    >
                      <span className={cx('inline-flex size-5 items-center justify-center rounded-full text-2xs font-semibold', active ? 'bg-primary-600 text-white' : done ? 'bg-success-50 text-success-700' : 'bg-gray-100 text-fg-muted')}>
                        {done && !active ? <Icon name="check" size={11} /> : s.id}
                      </span>
                      {s.label}
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>
          <div id="idea-left" className="ih-scroll min-h-0 flex-1 overflow-y-auto p-[var(--card-pad)]">
            {step === 1 && <StepConversation {...stepProps} />}
            {step === 2 && <StepDetails {...stepProps} />}
            {step === 3 && <StepEnrich {...stepProps} />}
            {step === 4 && <StepCollaborate {...stepProps} />}
            {step === 5 && <StepReview {...stepProps} />}
          </div>
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-[var(--card-pad)] py-3">
            <Button variant="ghost" icon="chevronLeft" disabled={step === 1} onClick={() => goTo(step - 1)}>
              Back
            </Button>
            {step < 5 ? (
              <Button variant="secondary" iconRight="chevronRight" onClick={() => goTo(step + 1)}>
                {STEPS[step].label}
              </Button>
            ) : (
              <Button variant="primary" icon="send" disabled={!b.canSubmit} onClick={() => setConfirm(true)}>
                {isResubmission ? 'Send response' : 'Submit idea'}
              </Button>
            )}
          </div>
        </section>

        {/* RIGHT: assistant */}
        <AssistantPanel b={b} className={cx('h-[72dvh] lg:h-auto', mobilePanel === 'assistant' ? 'flex' : 'hidden lg:flex')} />
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={isResubmission ? 'Send your response?' : 'Submit this idea?'}
        description={
          isResubmission
            ? 'The Decision Maker will see your updated idea and can decide.'
            : `It goes to “${b.hub?.title}” and becomes visible to its community for voting. After submitting, you can still add comments and attachments, but the content is locked unless more information is requested.`
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Keep editing
            </Button>
            <Button variant="primary" icon="send" onClick={onSubmit}>
              {isResubmission ? 'Send response' : 'Submit idea'}
            </Button>
          </>
        }
      >
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className="text-xs text-fg-muted">Idea</dt>
            <dd className="font-medium">{idea.title}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">IdeaHub</dt>
            <dd className="font-medium">{b.hub?.title}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Voting ends</dt>
            <dd className="font-medium">{b.hub?.schedule.votingEnd ? formatDate(b.hub.schedule.votingEnd) : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Readiness</dt>
            <dd className="font-medium tabular">{b.score}%</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Contributors</dt>
            <dd className="font-medium tabular">{idea.contributors.length}</dd>
          </div>
        </dl>
      </Modal>
    </div>
  )
}
