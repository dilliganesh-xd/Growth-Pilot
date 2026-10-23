import { useSyncExternalStore } from 'react'
import { storage } from './utils'

export type ThemePref = 'system' | 'light' | 'dark'
// Light by default; dark only when the owner picks it.
const store = storage<ThemePref>('ingage.theme', 'light')
const listeners = new Set<() => void>()
const media = window.matchMedia('(prefers-color-scheme: dark)')

function resolved(pref: ThemePref): 'dark' | 'light' {
  return pref === 'dark' || (pref === 'system' && media.matches) ? 'dark' : 'light'
}

function apply(pref: ThemePref) {
  const mode = resolved(pref)
  const root = document.documentElement
  root.classList.add('theme-switching')
  root.classList.toggle('dark', mode === 'dark')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', mode === 'dark' ? '#0B0B22' : '#F7F5FA')
  // Let the new colours land in one frame, then re-enable transitions.
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
  listeners.forEach((l) => l())
}

media.addEventListener('change', () => apply(store.get()))

/** Switch theme. With an origin point, the new theme grows out of it as a circle (View Transitions). */
export function setTheme(pref: ThemePref, origin?: { x: number; y: number }) {
  store.set(pref)
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!origin || !doc.startViewTransition || still) return apply(pref)
  const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y))
  doc.startViewTransition(() => apply(pref)).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
      { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  })
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Current preference plus the mode actually shown. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, () => store.get())
  const mode = useSyncExternalStore(subscribe, () => resolved(store.get()))
  return { pref, mode, setTheme }
}

/** Live CSS variable values, for canvas and WebGL drawing that cannot use classes. */
export function useThemeColors() {
  const { mode } = useTheme()
  const read = () => {
    const s = getComputedStyle(document.documentElement)
    const v = (n: string) => s.getPropertyValue(n).trim()
    return {
      mode,
      primary: v('--primary'), primary2: v('--primary-2'), accent: v('--accent'), pink: v('--pink'),
      success: v('--success'), warning: v('--warning'), info: v('--info'), fg: v('--fg'), surface: v('--surface'),
      bg: v('--bg'), line: v('--line'),
    }
  }
  return read()
}
