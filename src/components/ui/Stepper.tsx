import { cx } from '../../lib/cx'
import { Icon } from '../icons/Icon'

export interface StepItem {
  id: number
  label: string
  /** Shows a warning dot (step has blocking issues). */
  issues?: number
}

/**
 * Horizontal stepper. Steps are buttons so users can jump back and forth; the current step is
 * announced with aria-current. On phones only the numbers show, with the current label below.
 */
export function Stepper({ steps, current, onSelect, completed }: { steps: StepItem[]; current: number; onSelect: (id: number) => void; completed: number[] }) {
  const active = steps.find((s) => s.id === current)
  return (
    <nav aria-label="Progress">
      <ol className="flex items-center">
        {steps.map((s, i) => {
          const isCurrent = s.id === current
          const isDone = completed.includes(s.id) && !isCurrent
          return (
            <li key={s.id} className={cx('flex items-center', i < steps.length - 1 && 'flex-1')}>
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Step ${s.id}: ${s.label}${isDone ? ', complete' : ''}${s.issues ? `, ${s.issues} issue${s.issues > 1 ? 's' : ''}` : ''}`}
                className="group flex shrink-0 items-center gap-2.5 rounded-lg py-1 pr-2 text-left"
              >
                <span
                  className={cx(
                    'relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                    isCurrent && 'bg-primary-600 text-white shadow-[0_0_0_4px_var(--color-primary-100)]',
                    isDone && 'bg-primary-50 text-primary-700 ring-1 ring-primary-200',
                    !isCurrent && !isDone && 'bg-white text-fg-muted ring-1 ring-border-strong group-hover:ring-gray-400',
                  )}
                >
                  {isDone ? <Icon name="check" size={16} /> : s.id}
                  {Boolean(s.issues) && !isCurrent && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-warning-500 ring-2 ring-white" aria-hidden />}
                </span>
                <span className={cx('hidden text-sm font-medium whitespace-nowrap lg:block', isCurrent ? 'text-fg' : 'text-fg-muted group-hover:text-fg')}>{s.label}</span>
              </button>
              {i < steps.length - 1 && <span className={cx('mx-2 h-px flex-1', isDone ? 'bg-primary-200' : 'bg-border')} aria-hidden />}
            </li>
          )
        })}
      </ol>
      {active && (
        <p className="mt-2 text-sm font-medium text-fg lg:hidden">
          Step {active.id} of {steps.length}: {active.label}
        </p>
      )}
    </nav>
  )
}
