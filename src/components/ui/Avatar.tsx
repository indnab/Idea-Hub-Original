import { cx } from '../../lib/cx'

const SIZES = { xs: 'size-6 text-2xs', sm: 'size-8 text-xs', md: 'size-9 text-sm', lg: 'size-12 text-base' }

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

/** Initials avatar. `ring` draws a coloured ring (used for the current role). */
export function Avatar({ name, size = 'md', ring, className }: { name: string; size?: keyof typeof SIZES; ring?: string; className?: string }) {
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full bg-primary-100 font-semibold text-primary-800 select-none', SIZES[size], className)}
      style={ring ? { boxShadow: `0 0 0 2px #fff, 0 0 0 4px ${ring}` } : undefined}
      aria-hidden
    >
      {initials(name)}
    </span>
  )
}
