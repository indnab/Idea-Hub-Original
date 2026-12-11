import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cx } from '../../lib/cx'

/* ---------- Checkbox ---------- */
export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode
  description?: ReactNode
}

export function Checkbox({ label, description, className, id, ...rest }: CheckboxProps) {
  const auto = useId()
  const cid = id ?? auto
  return (
    <label htmlFor={cid} className={cx('inline-flex cursor-pointer items-start gap-2.5 text-sm', rest.disabled && 'cursor-not-allowed opacity-60', className)}>
      <input
        id={cid}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-border-strong accent-primary-600 focus-visible:outline-2 focus-visible:outline-offset-2"
        {...rest}
      />
      {(label || description) && (
        <span>
          {label && <span className="font-medium text-fg-secondary">{label}</span>}
          {description && <span className="block text-xs text-fg-muted">{description}</span>}
        </span>
      )}
    </label>
  )
}

/* ---------- Radio group ---------- */
export interface RadioOption {
  value: string
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
}

export function RadioGroup({
  name,
  value,
  onChange,
  options,
  legend,
  direction = 'vertical',
  className,
}: {
  name: string
  value: string
  onChange: (value: string) => void
  options: RadioOption[]
  legend?: ReactNode
  direction?: 'vertical' | 'horizontal'
  className?: string
}) {
  return (
    <fieldset className={className}>
      {legend && <legend className="mb-2 text-sm font-medium text-fg-secondary">{legend}</legend>}
      <div className={cx('flex gap-3', direction === 'vertical' ? 'flex-col' : 'flex-wrap gap-x-5')}>
        {options.map((o) => (
          <label key={o.value} className={cx('inline-flex cursor-pointer items-start gap-2.5 text-sm', o.disabled && 'cursor-not-allowed opacity-60')}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary-600"
            />
            <span>
              <span className="font-medium text-fg-secondary">{o.label}</span>
              {o.description && <span className="block text-xs text-fg-muted">{o.description}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/* ---------- Switch ---------- */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  tone = 'primary',
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: ReactNode
  description?: ReactNode
  disabled?: boolean
  tone?: 'primary' | 'ai'
}) {
  const id = useId()
  return (
    <div className="inline-flex items-start gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative mt-px inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-50',
          checked ? (tone === 'ai' ? 'bg-ai-600' : 'bg-primary-600') : 'bg-gray-300',
        )}
      >
        <span
          className={cx('inline-block size-4 rounded-full bg-white shadow-sm transition-transform duration-150', checked ? 'translate-x-[18px]' : 'translate-x-0.5')}
        />
      </button>
      {(label || description) && (
        <label htmlFor={id} className="cursor-pointer text-sm">
          {label && <span className="font-medium text-fg-secondary">{label}</span>}
          {description && <span className="block text-xs text-fg-muted">{description}</span>}
        </label>
      )}
    </div>
  )
}

/* ---------- Segmented control (small pill toggle) ---------- */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  ariaLabel: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex rounded-lg bg-[var(--tabs-pill-bg)] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-md font-medium whitespace-nowrap transition-colors',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            value === o.value ? 'bg-white text-fg shadow-xs' : 'text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
