import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Page } from '../../../components/layout/Page'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Alert } from '../../../components/ui/Feedback'
import { Modal } from '../../../components/ui/Modal'
import { Stepper } from '../../../components/ui/Stepper'
import { toast } from '../../../components/ui/toastStore'
import { APP_TODAY, formatDate } from '../../../domain/dates'
import { formatCount } from '../../../domain/format'
import { hubStatus } from '../../../domain/ideahub'
import type { IdeaHub } from '../../../domain/types'
import { communityReach } from '../../../domain/community'
import { useCampaigns } from '../../../store/campaignStore'
import { HubStatusBadge } from '../hubUi'
import { IdeaHubCard } from '../IdeaHubCard'
import { IdeaHubDetail } from '../IdeaHubDetail'
import { AiDesignerPanel } from './AiDesignerPanel'
import { StepCommunity } from './StepCommunity'
import { StepEvaluators } from './StepEvaluators'
import { StepInformation } from './StepInformation'
import { ReadinessScore, StepReview } from './StepReview'
import { StepSchedule } from './StepSchedule'
import type { StepProps } from './stepProps'
import { useCampaignDraft } from './useCampaignDraft'

const STEPS = [
  { id: 1, label: 'Information' },
  { id: 2, label: 'Schedule' },
  { id: 3, label: 'Community' },
  { id: 4, label: 'Evaluation' },
  { id: 5, label: 'Review and launch' },
]

const STEP_DESCRIPTION: Record<number, string> = {
  1: 'Title, objective, theme, goals and how success will be measured.',
  2: 'When submissions open and close, and when voting, evaluation and the decision happen.',
  3: 'Who can see the IdeaHub and which groups are invited.',
  4: 'Evaluation stages, who evaluates each stage and how ideas are scored.',
  5: 'Check readiness, approve AI content and launch.',
}

export function CampaignWizard({ initial }: { initial: IdeaHub }) {
  const draft = useCampaignDraft(initial)
  const { hub, readiness, dirty } = draft
  const saveDraft = useCampaigns((s) => s.saveDraft)
  const saveLaunched = useCampaigns((s) => s.saveLaunched)
  const launch = useCampaigns((s) => s.launch)
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [step, setStep] = useState<number>((location.state as { step?: number } | null)?.step ?? 1)
  const [visited, setVisited] = useState<number[]>([1])
  const [prompt, setPrompt] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const isDraft = hub.lifecycle === 'Draft'
  const status = hubStatus(hub)
  const locked: StepProps['locked'] = status === 'Live' ? ['submissionStart'] : []

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const goTo = (s: number, section?: string) => {
    setStep(s)
    setVisited((v) => (v.includes(s) ? v : [...v, s]))
    requestAnimationFrame(() => {
      if (section) document.getElementById(`section-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      else window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const onSaveDraft = () => {
    const stored = saveDraft(hub)
    draft.setHub(stored)
    draft.markSaved()
    toast(`Draft saved as ${stored.id}.`, 'success')
    if (!hub.id) navigate(`/ideahubs/${stored.id}/edit`, { replace: true, state: { step, wizardKey: 'new' } })
  }

  const onSaveChanges = () => {
    const r = saveLaunched(hub)
    if (!r.ok) {
      toast(r.reason, 'danger')
      goTo(5)
      return
    }
    draft.markSaved()
    toast(`Changes to ${hub.title} saved.`, 'success')
    navigate(`/discover/${hub.id}`)
  }

  const onLaunch = () => {
    const r = launch(hub)
    setConfirmOpen(false)
    if (!r.ok) {
      toast(r.reason, 'danger')
      return
    }
    draft.markSaved()
    const opensLater = r.hub.schedule.submissionStart > APP_TODAY
    toast(opensLater ? `${r.hub.title} is scheduled to open on ${formatDate(r.hub.schedule.submissionStart)}.` : `${r.hub.title} is live.`, 'success')
    navigate(`/discover?highlight=${r.hub.id}&status=all`)
  }

  const stepProps: StepProps = { draft, prompt, goTo, locked }
  const issuesByStep = (s: number) => readiness.blocking.filter((i) => i.step === s).length
  const completed = visited.filter((s) => s !== step && issuesByStep(s) === 0)
  const reach = communityReach(hub)
  const opensLater = hub.schedule.submissionStart > APP_TODAY

  return (
    <Page
      header={{
        title: isDraft ? (hub.id ? 'Edit draft IdeaHub' : 'Create IdeaHub') : 'Edit IdeaHub',
        breadcrumbs: [{ label: 'Original Idea Hub', to: '/' }, { label: 'My IdeaHubs', to: '/ideahubs' }, { label: hub.id || 'New IdeaHub' }],
        meta: (
          <>
            {hub.id && <Badge tone="neutral">{hub.id}</Badge>}
            <HubStatusBadge hub={hub} />
            {dirty && <Badge tone="warning">Unsaved changes</Badge>}
          </>
        ),
        actions: (
          <>
            <Button variant="secondary" icon="eye" onClick={() => setPreviewOpen(true)}>
              Preview
            </Button>
            {isDraft ? (
              <Button variant="secondary" icon="download" onClick={onSaveDraft}>
                Save draft
              </Button>
            ) : (
              <Button variant="primary" icon="check" onClick={onSaveChanges} disabled={!dirty}>
                Save changes
              </Button>
            )}
          </>
        ),
      }}
    >
      {!isDraft && (
        <Alert tone="info" className="mb-5" title={`This IdeaHub is ${status.toLowerCase()}`}>
          Changes are visible to participants as soon as you save. {status === 'Live' && 'The opening date can no longer change.'}
        </Alert>
      )}

      <div className="mb-6">
        <Stepper steps={STEPS.map((s) => ({ ...s, issues: issuesByStep(s.id) }))} current={step} completed={completed} onSelect={(s) => goTo(s)} />
      </div>

      <div className="grid gap-[var(--layout-gap)] lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="order-2 min-w-0 lg:order-1">
          <Card>
            <div className="mb-5 border-b border-border pb-4">
              <h2 className="text-lg font-semibold">
                {step}. {STEPS[step - 1].label}
              </h2>
              <p className="mt-0.5 text-sm text-fg-muted">{STEP_DESCRIPTION[step]}</p>
            </div>
            {step === 1 && <StepInformation {...stepProps} />}
            {step === 2 && <StepSchedule {...stepProps} />}
            {step === 3 && <StepCommunity {...stepProps} />}
            {step === 4 && <StepEvaluators {...stepProps} />}
            {step === 5 && <StepReview {...stepProps} />}

            <div className="mt-8 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="ghost" icon="chevronLeft" disabled={step === 1} onClick={() => goTo(step - 1)}>
                Back
              </Button>
              {step < 5 ? (
                <Button variant="primary" iconRight="chevronRight" onClick={() => goTo(step + 1)}>
                  Next: {STEPS[step].label}
                </Button>
              ) : isDraft ? (
                <Button variant="primary" icon="zap" disabled={!readiness.canLaunch} onClick={() => setConfirmOpen(true)} title={readiness.canLaunch ? undefined : 'Fix the blocking issues first'}>
                  Launch IdeaHub
                </Button>
              ) : (
                <Button variant="primary" icon="check" disabled={!readiness.canLaunch || !dirty} onClick={onSaveChanges}>
                  Save changes
                </Button>
              )}
            </div>
          </Card>
        </div>

        <div className="order-1 min-w-0 space-y-[var(--layout-gap)] lg:sticky lg:top-[calc(var(--layout-topbar-h)+16px)] lg:order-2 lg:self-start">
          <AiDesignerPanel draft={draft} prompt={prompt} setPrompt={setPrompt} goTo={goTo} autoFocus={params.get('ai') === '1'} />
          <Card className="hidden lg:block">
            <h2 className="mb-3 text-sm font-semibold">Readiness</h2>
            <ReadinessScore readiness={readiness} compact />
            <Button size="sm" variant="secondary" fullWidth className="mt-4" onClick={() => goTo(5)}>
              View assessment
            </Button>
          </Card>
        </div>
      </div>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} size="xl" title={hub.title || 'Untitled IdeaHub'} eyebrow={<Badge tone="neutral">Preview · what participants will see</Badge>}>
        <div className="mb-5 max-w-sm">
          <p className="ih-overline mb-2 text-fg-subtle">Discover card</p>
          <IdeaHubCard hub={{ ...hub, lifecycle: 'Launched' }} />
        </div>
        <p className="ih-overline mb-2 text-fg-subtle">IdeaHub page</p>
        <IdeaHubDetail hub={hub} />
      </Modal>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={opensLater ? 'Schedule this IdeaHub?' : 'Launch this IdeaHub now?'}
        description={opensLater ? `It will appear in Discover as Scheduled and open on ${formatDate(hub.schedule.submissionStart)}.` : 'It will appear in Discover immediately and start collecting ideas.'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep editing
            </Button>
            <Button variant="primary" icon="zap" onClick={onLaunch}>
              {opensLater ? 'Schedule IdeaHub' : 'Launch now'}
            </Button>
          </>
        }
      >
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-fg-muted">Campaign</dt>
            <dd className="font-medium">{hub.title}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Submissions close</dt>
            <dd className="font-medium">{hub.schedule.submissionEnd && formatDate(hub.schedule.submissionEnd)}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Visibility</dt>
            <dd className="font-medium">{hub.visibility === 'Public' ? 'Public' : 'Invite only'}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Notified</dt>
            <dd className="font-medium tabular">{formatCount(reach)} people</dd>
          </div>
        </dl>
        {readiness.advisory.length > 0 && (
          <Alert tone="warning" className="mt-4" title={`${readiness.advisory.length} suggestion${readiness.advisory.length > 1 ? 's' : ''} not addressed`}>
            You can launch anyway. Review them in the assessment if you want to improve the campaign first.
          </Alert>
        )}
      </Modal>
    </Page>
  )
}
