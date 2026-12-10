import { useSyncExternalStore } from 'react'

/**
 * Narrow screens (phones): the filters and shop details cover the map, and shop details are shown in a bottom sheet
 * (ShopPanel) rather than in the Sidebar. Matches Tailwind's md breakpoint (768px), which the layout classes use
 */
const NARROW_SCREEN = '(max-width: 767px)'

export function isNarrowScreen(): boolean {
  return window.matchMedia(NARROW_SCREEN).matches
}

/** A media query that components can subscribe to without an effect (created once, so the subscription is stable) */
function mediaQuery(query: string) {
  const subscribe = (onChange: () => void) => {
    const mql = window.matchMedia(query)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }
  const matches = () => window.matchMedia(query).matches
  return () => useSyncExternalStore(subscribe, matches)
}

/** Whether the screen is narrow (see NARROW_SCREEN) */
export const useIsNarrowScreen = mediaQuery(NARROW_SCREEN)
/** Whether the user asked for less motion */
export const useReducedMotion = mediaQuery('(prefers-reduced-motion: reduce)')
