import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from '../icons/Icon'
import { Spinner } from './Feedback'

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger' | 'ai' | 'ai-soft' | 'link'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  // Design language: gradient pill for the main action, blue outline pill for secondary actions.
  primary:
    'text-white border border-transparent shadow-[0_6px_14px_-6px_rgb(36_71_230/0.55)] [background:var(--brand-gradient)] hover:[background:var(--brand-gradient-hover)] focus-visible:shadow-focus',
  secondary:
    'bg-white text-primary-700 border border-primary-600 hover:bg-primary-50 active:bg-primary-100',
  tertiary:
    'bg-primary-50 text-primary-700 border border-transparent hover:bg-primary-100 active:bg-primary-200',
  ghost:
    'bg-transparent text-fg-secondary border border-transparent hover:bg-gray-100 hover:text-fg active:bg-gray-200',
  danger:
    'bg-danger-600 text-white border border-danger-600 shadow-xs hover:bg-danger-700 hover:border-danger-700',
  // AI actions: solid violet for the main AI action on a screen, soft for secondary AI actions.
  ai: 'bg-ai-600 text-white border border-ai-600 shadow-xs hover:bg-ai-700 hover:border-ai-700 active:bg-ai-800',
  'ai-soft': 'bg-ai-50 text-ai-700 border border-ai-200 hover:bg-ai-100 hover:border-ai-300',
  link: 'bg-transparent text-link border border-transparent px-0! h-auto! hover:underline underline-offset-2',
}

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-[var(--btn-h-sm)] px-[var(--btn-px-sm)] text-xs gap-1.5',
  md: 'h-[var(--btn-h-md)] px-[var(--btn-px-md)] text-sm gap-2',
  lg: 'h-[var(--btn-h-lg)] px-[var(--btn-px-lg)] text-sm gap-2',
}

const ICON_SIZE: Record<ButtonSize, number> = { sm: 14, md: 16, lg: 18 }

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Icon before the label. AI variants default to the sparkle icon. */
  icon?: IconName | null
  iconRight?: IconName
  loading?: boolean
  fullWidth?: boolean
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, loading, fullWidth, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  const isAi = variant === 'ai' || variant === 'ai-soft'
  const leading = icon === null ? undefined : (icon ?? (isAi ? 'sparkles' : undefined))
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--btn-radius)] font-semibold transition-colors duration-150',
        'disabled:opacity-50 disabled:pointer-events-none',
        VARIANT[variant],
        SIZE[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size={ICON_SIZE[size]} /> : leading && <Icon name={leading} size={ICON_SIZE[size]} />}
      {children}
      {iconRight && !loading && <Icon name={iconRight} size={ICON_SIZE[size]} />}
    </button>
  )
})

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName
  /** Required: icon-only buttons need an accessible name. */
  label: string
  variant?: 'ghost' | 'secondary' | 'ai-soft' | 'dark'
  size?: ButtonSize
  /** Small dot (e.g. unread notifications). */
  dot?: boolean
}

const ICON_BTN_SIZE: Record<ButtonSize, string> = { sm: 'size-8', md: 'size-9', lg: 'size-11' }
const ICON_BTN_VARIANT = {
  ghost: 'text-fg-muted hover:bg-gray-100 hover:text-fg',
  secondary: 'bg-white border border-border-strong text-fg-secondary shadow-xs hover:bg-gray-50',
  'ai-soft': 'bg-ai-50 text-ai-700 border border-ai-200 hover:bg-ai-100',
  dark: 'text-[var(--nav-fg)] hover:bg-[var(--nav-item-hover-bg)] hover:text-white',
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = 'ghost', size = 'md', dot, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'relative inline-flex items-center justify-center rounded-[var(--btn-radius)] transition-colors duration-150 disabled:opacity-50',
        ICON_BTN_SIZE[size],
        ICON_BTN_VARIANT[variant],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={size === 'lg' ? 20 : 18} />
      {dot && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger-500 ring-2 ring-white" aria-hidden />}
    </button>
  )
})
