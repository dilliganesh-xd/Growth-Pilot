import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

export function shareOnWhatsApp(text: string) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export function storage<T>(key: string, fallback: T) {
  return {
    get(): T {
      try {
        const v = localStorage.getItem(key)
        return v === null ? fallback : (JSON.parse(v) as T)
      } catch {
        return fallback
      }
    },
    set(v: T) {
      try {
        localStorage.setItem(key, JSON.stringify(v))
      } catch {
        /* private mode */
      }
    },
  }
}

/**
 * In-page link handler: scroll to the section instead of changing the URL hash.
 * The static demo routes with #/ URLs, so a plain href="#how" would be read as a page and show "Page not found".
 */
export function jumpTo(e: { preventDefault: () => void }, id: string) {
  const el = document.getElementById(id)
  if (!el) return
  e.preventDefault()
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
}
