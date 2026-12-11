import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'

/* Shared control styling. Height and padding come from the --input-* tokens. */
export type ControlSize = 'sm' | 'md' | 'lg'
const H: Record<ControlSize, string> = {
  sm: 'h-[var(--input-h-sm)] text-xs',
  md: 'h-[var(--input-h-md)] text-sm',
  lg: 'h-[var(--input-h-lg)] text-sm',
}

function controlClass(invalid?: boolean) {
  return cx(
    'w-full rounded-[var(--input-radius)] border bg-[var(--input-bg)] text-fg shadow-xs transition-[border-color,box-shadow] duration-150',
    'placeholder:text-[var(--input-placeholder)]',
    'hover:border-[var(--input-border-hover)] focus:outline-none focus-visible:outline-none',
    'disabled:cursor-not-allowed disabled:bg-[var(--input-disabled-bg)] disabled:text-fg-muted disabled:shadow-none',
    invalid
      ? 'border-danger-500 hover:border-danger-500 focus:shadow-focus-danger'
      : 'border-[var(--input-border)] focus:border-[var(--input-border-focus)] focus:shadow-focus',
  )
}

/* ---------- Field wrapper: label, hint, error ---------- */
export interface FieldProps {
  label?: ReactNode
  /** Rendered as the htmlFor target; Field passes it to its child via render prop. */
  id?: string
  required?: boolean
  optional?: boolean
  hint?: ReactNode
  error?: ReactNode
  /** Label + counter on one line, e.g. "120 / 300". */
  counter?: ReactNode
  className?: string
  children: (props: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
}

export function Field({ label, id, required, optional, hint, error, counter, className, children }: FieldProps) {
  const auto = useId()
  const fieldId = id ?? auto
  const hintId = hint ? `${fieldId}-hint` : undefined
  const errId = error ? `${fieldId}-err` : undefined
  const describedBy = [errId, hintId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {(label || counter) && (
        <div className="flex items-baseline justify-between gap-2">
          {label && (
            <label htmlFor={fieldId} className="text-sm font-medium text-fg-secondary">
              {label}
              {required && <span className="ml-0.5 text-danger-600" aria-hidden> *</span>}
              {optional && <span className="ml-1 font-normal text-fg-subtle">(optional)</span>}
            </label>
          )}
          {counter && <span className="tabular text-xs text-fg-subtle">{counter}</span>}
        </div>
      )}
      {children({ id: fieldId, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errId} className="flex items-center gap-1 text-xs text-danger-700">
          <Icon name="alertCircle" size={14} /> {error}
        </p>
      ) : (
        hint && <p id={hintId} className="text-xs text-fg-muted">{hint}</p>
      )}
    </div>
  )
}

/* ---------- Text input ---------- */
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: ControlSize
  invalid?: boolean
  leadingIcon?: IconName
  trailing?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = 'md', invalid, leadingIcon, trailing, className, ...rest },
  ref,
) {
  return (
    <div className={cx('relative flex items-center', className)}>
      {leadingIcon && <Icon name={leadingIcon} size={16} className="pointer-events-none absolute left-3 text-fg-subtle" />}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cx(controlClass(invalid), H[size], 'px-[var(--input-px)]', leadingIcon && 'pl-9', trailing ? 'pr-10' : undefined)}
        {...rest}
      />
      {trailing && <div className="absolute right-2 flex items-center">{trailing}</div>}
    </div>
  )
})

/* ---------- Search input ---------- */
export const SearchInput = forwardRef<HTMLInputElement, Omit<InputProps, 'leadingIcon' | 'type'> & { shortcut?: string }>(
  function SearchInput({ shortcut, placeholder = 'Search', ...rest }, ref) {
    return (
      <Input
        ref={ref}
        type="search"
        leadingIcon="search"
        placeholder={placeholder}
        trailing={
          shortcut ? (
            <kbd className="hidden rounded border border-border bg-gray-50 px-1.5 py-0.5 font-sans text-2xs font-medium text-fg-muted sm:inline">
              {shortcut}
            </kbd>
          ) : undefined
        }
        {...rest}
      />
    )
  },
)

/* ---------- Textarea ---------- */
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean
}
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, className, rows = 4, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cx(controlClass(invalid), 'min-h-20 px-[var(--input-px)] py-2 text-sm leading-relaxed', className)}
      {...rest}
    />
  )
})

/* ---------- Native select (accessible, mobile-friendly) ---------- */
export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}
export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: ControlSize
  invalid?: boolean
  options: SelectOption[]
  placeholder?: string
}
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { size = 'md', invalid, options, placeholder, className, ...rest },
  ref,
) {
  return (
    <div className={cx('relative', className)}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cx(controlClass(invalid), H[size], 'appearance-none pr-9 pl-[var(--input-px)]')}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-fg-muted" />
    </div>
  )
})
