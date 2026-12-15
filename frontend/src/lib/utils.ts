import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

/** What a mobile number field keeps: digits only, without a +91 or leading 0 (pasted or typed), at most 10. */
export function tenDigits(raw: string) {
  let d = raw.replace(/\D/g, '')
  if (raw.trim().startsWith('+') && d.startsWith('91')) d = d.slice(2) // "+91…" typed key by key
  else if (d.length > 10 && d.startsWith('91')) d = d.slice(2) // "91 98765 43210"
  else if (d.length > 10 && d.startsWith('0')) d = d.slice(1) // "098765 43210"
  return d.slice(0, 10)
}

/** A 10-digit Indian mobile number (starts with 6, 7, 8 or 9), like the server checks. */
export const isMobile = (v: string) => /^[6-9]\d{9}$/.test(v)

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
