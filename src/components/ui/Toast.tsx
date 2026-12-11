import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'
import { useToasts, type ToastTone } from './toastStore'

const ICON: Record<ToastTone, IconName> = { neutral: 'info', success: 'checkCircle', danger: 'alertCircle', ai: 'sparkles' }
const ICON_CLS: Record<ToastTone, string> = { neutral: 'text-primary-300', success: 'text-success-500', danger: 'text-danger-500', ai: 'text-ai-300' }

export function Toaster() {
  const { items, dismiss } = useToasts()
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[var(--z-toast)] flex flex-col items-center gap-2 px-4 sm:right-6 sm:left-auto sm:items-end">
      {items.map((t) => (
        <div key={t.id} role="status" className="pointer-events-auto flex w-full max-w-sm animate-slide-up items-start gap-3 rounded-xl bg-navy-900 px-4 py-3 text-sm text-white shadow-lg">
          <Icon name={ICON[t.tone]} size={18} className={cx('mt-px', ICON_CLS[t.tone])} />
          <span className="flex-1">{t.message}</span>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="-m-1 rounded p-1 text-white/60 hover:text-white">
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
