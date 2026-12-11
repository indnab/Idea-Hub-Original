import { useNavigate } from 'react-router-dom'
import { AiBadge, AiSparkle } from '../components/ai/AiMark'
import { Button } from '../components/ui/Button'
import { Drawer } from '../components/ui/Modal'
import { CopilotComposer, CopilotConversation } from '../features/copilot/CopilotChat'
import { useUi } from '../store/uiStore'

export function CopilotButton() {
  const setCopilot = useUi((s) => s.setCopilot)
  return (
    <>
      <div className="hidden sm:block">
        <Button variant="ai-soft" size="md" onClick={() => setCopilot(true)} aria-keyshortcuts="Control+J Meta+J">
          Ask Copilot
        </Button>
      </div>
      <button
        type="button"
        onClick={() => setCopilot(true)}
        aria-label="Ask Copilot"
        className="inline-flex size-9 items-center justify-center rounded-lg border border-ai-200 bg-ai-50 sm:hidden"
      >
        <AiSparkle size={18} />
      </button>
    </>
  )
}

/**
 * Global AI Copilot panel (S-19), mounted once in the app shell so it opens from every module
 * (top bar button or Ctrl/⌘ + J). It shares one conversation with the Copilot page and reads the
 * page and record you are on as context.
 */
export function CopilotPanel() {
  const open = useUi((s) => s.copilotOpen)
  const setCopilot = useUi((s) => s.setCopilot)
  const navigate = useNavigate()
  return (
    <Drawer
      open={open}
      onClose={() => setCopilot(false)}
      tone="ai"
      width="480px"
      eyebrow={
        <span className="flex items-center gap-2">
          <AiBadge>AI Copilot</AiBadge>
          <button type="button" className="text-2xs font-medium text-ai-700 hover:underline" onClick={() => (setCopilot(false), navigate('/copilot'))}>
            Open full page
          </button>
        </span>
      }
      title="Original Idea Hub Copilot"
      footer={<CopilotComposer autoFocus />}
    >
      <CopilotConversation onNavigate={() => setCopilot(false)} className="min-h-full" />
    </Drawer>
  )
}
