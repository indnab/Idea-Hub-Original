import { cx } from '../lib/cx'

/** Product mark: lightbulb with a small AI sparkle, on the brand blue. */
export function LogoMark({ size = 32, onDark }: { size?: number; onDark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill={onDark ? '#ffffff' : '#2e3196'} />
      <path d="M16 7.5a6.2 6.2 0 0 0-3.7 11.2c.6.5.9 1.1.9 1.8v1.3h5.6v-1.3c0-.7.3-1.3.9-1.8A6.2 6.2 0 0 0 16 7.5Z" fill="none" stroke={onDark ? '#2e3196' : '#fff'} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13.7 25h4.6" stroke={onDark ? '#2e3196' : '#fff'} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24 5.5l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="#8b5cf6" />
    </svg>
  )
}

/** Sidebar brand lockup: company wordmark, "Powered by DE", product name. */
export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  if (collapsed) return <LogoMark onDark />
  return (
    <span className={cx('flex w-full flex-col items-center text-center leading-tight text-white', className)}>
      <span className="text-[15px] font-extrabold tracking-[0.08em]">MARUTI SUZUKI</span>
      <span className="mt-1.5 inline-flex items-center gap-1 text-[15px] font-semibold">
        Powered by <span className="font-extrabold tracking-wide">DE</span>
        <span aria-hidden className="-ml-0.5 font-extrabold">»</span>
      </span>
      <span className="mt-2 rounded-full bg-white/10 px-2.5 py-0.5 text-2xs font-medium text-white/90">Original Idea Hub</span>
    </span>
  )
}
