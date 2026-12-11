import { useSyncExternalStore } from 'react'
import { breakpoints } from '../design/tokens'

/** Subscribes to a CSS media query. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export type Viewport = 'mobile' | 'tablet' | 'desktop'

/** mobile < 768px, tablet 768-1279px, desktop >= 1280px (matches the shell behaviour). */
export function useViewport(): Viewport {
  const isDesktop = useMediaQuery(`(min-width: ${breakpoints.xl}px)`)
  const isTablet = useMediaQuery(`(min-width: ${breakpoints.md}px)`)
  return isDesktop ? 'desktop' : isTablet ? 'tablet' : 'mobile'
}
