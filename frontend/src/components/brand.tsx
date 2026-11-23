import * as Popover from '@radix-ui/react-dialog'
import { Check, ChevronDown, Globe, Moon, Sun } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { LANGS, useT } from '@/i18n'
import { api } from '@/lib/api'
import { useTheme } from '@/lib/theme'
import type { Lang } from '@/lib/types'
import { cn } from '@/lib/utils'
import i18n from '@/i18n'

/* The Growth Pilot mark, in a 100 x 100 box (same drawing as public/brand/mark.svg). */
const SILHOUETTE = 'M50 5Q36 30 6 55Q26 62 34 98L66 98Q74 62 94 55Q64 30 50 5Z'
/** Four-point AI star whose bottom point runs down into the gap between the two ribbons. */
const STAR_CUT = 'M50 18Q53.6 36.4 72.5 42.5Q55.6 47 52.6 56Q51.1 66 50.8 100L49.2 100Q48.9 66 47.4 56Q44.4 47 27.5 42.5Q46.4 36.4 50 18Z'

/**
 * The Growth Pilot mark: a gem-shaped spark (violet to pink to orange) with a four-point AI star cut
 * through it; below, two ribbons flow down to a stem and fade out, like growth rising from a root.
 * The star is a true cut-out, so the page shows through in light and dark mode alike.
 * `animated`: a slow breathing glow (used as the live indicator in the hero badge).
 */
export function LogoMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className={cn('h-8 w-8 overflow-visible', className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8B5CF6" />
          <stop offset="0.3" stopColor="#A34BF0" />
          <stop offset="0.52" stopColor="#F0508C" />
          <stop offset="0.75" stopColor="#FF6A5C" />
          <stop offset="1" stopColor="#FFA36B" />
        </linearGradient>
        <radialGradient id={`${id}t`} cx="0.5" cy="0.12" r="0.45">
          <stop offset="0" stopColor="#FF5A7A" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FF5A7A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <rect width="100" height="100" fill={`url(#${id}f)`} />
          <path fill="#000" d={STAR_CUT} />
        </mask>
      </defs>
      <g mask={`url(#${id}m)`} className={animated ? 'logo-star-breathe' : undefined}>
        <path fill={`url(#${id}g)`} d={SILHOUETTE} />
        <path fill={`url(#${id}t)`} d={SILHOUETTE} />
        <path fill="#5B21B6" fillOpacity="0.22" d="M6 55Q24 50 36 56Q46 64 47 98L34 98Q26 62 6 55Z" />
        <path fill="#C2185B" fillOpacity="0.18" d="M94 55Q76 50 64 56Q54 64 53 98L66 98Q74 62 94 55Z" />
        <path fill="#fff" fillOpacity="0.16" d="M27.5 42.5Q40 50 44 70Q46 84 47 98L44 98Q41 70 27.5 42.5Z" />
        <path fill="#fff" fillOpacity="0.14" d="M72.5 42.5Q60 50 56 70Q54 84 53 98L56 98Q59 70 72.5 42.5Z" />
      </g>
    </svg>
  )
}

/** Mark + wordmark: "Growth" in ink, "Pilot" in the same gradient as the star. */
export function Logo({ to = '/', className, mark = true }: { to?: string; className?: string; mark?: boolean }) {
  return (
    <Link to={to} className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-lg', className)} aria-label="Growth Pilot home">
      {mark && <LogoMark className="h-8 w-8 sm:h-9 sm:w-9" />}
      <span className="whitespace-nowrap font-display text-[21px] font-bold leading-none tracking-[-0.05em] text-fg sm:text-[23px]">
        Growth<span className="logo-word ml-[0.16em]">Pilot</span>
      </span>
    </Link>
  )
}

/** Sun/moon switch. Light until the owner picks dark. */
export function ThemeToggle({ className }: { className?: string }) {
  const { mode, setTheme } = useTheme()
  const dark = mode === 'dark'
  return (
    <button
      type="button"
      onClick={(e) => {
        const b = e.currentTarget.getBoundingClientRect()
        setTheme(dark ? 'light' : 'dark', { x: b.left + b.width / 2, y: b.top + b.height / 2 })
      }}
      className={cn(
        'relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-line bg-surface text-fg shadow-card transition-colors hover:bg-surface-2',
        className,
      )}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <Sun className={cn('absolute h-[18px] w-[18px] transition-all duration-500', dark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100')} />
      <Moon className={cn('absolute h-[18px] w-[18px] transition-all duration-500', dark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0')} />
    </button>
  )
}

export async function changeLanguage(code: Lang, loggedIn: boolean) {
  await i18n.changeLanguage(code)
  if (loggedIn) api.patch('me', { language: code }).catch(() => undefined)
}

/** Compact segmented control on wide screens, a sheet picker on phones. */
export function LanguageSwitcher({ loggedIn = false, compact = false }: { loggedIn?: boolean; compact?: boolean }) {
  const { lang, t } = useT()
  const [open, setOpen] = useState(false)
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0]

  return (
    <>
      {!compact && (
        <div className="hidden items-center rounded-full border border-line bg-surface p-1 shadow-card sm:flex" role="radiogroup" aria-label={t('lang.label')}>
          {LANGS.map((l) => (
            <button
              key={l.code}
              role="radio"
              aria-checked={lang === l.code}
              onClick={() => changeLanguage(l.code, loggedIn)}
              className={cn(
                'h-9 rounded-full px-3.5 text-sm font-semibold transition-colors',
                lang === l.code ? 'bg-primary text-white shadow-primary' : 'text-muted hover:text-fg',
              )}
            >
              {l.native}
            </button>
          ))}
        </div>
      )}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          className={cn(
            'inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm font-semibold text-fg shadow-card hover:bg-surface-2',
            !compact && 'sm:hidden',
          )}
          aria-label={t('lang.label')}
        >
          <Globe className="h-4 w-4 text-primary" />
          {current.native}
          <ChevronDown className="h-3.5 w-3.5 text-muted max-sm:hidden" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
          <Popover.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] border border-line bg-surface px-5 pt-3 pb-safe shadow-pop animate-fade-up sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-80 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:pt-5">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <Popover.Title className="mb-3 text-lg font-bold text-fg">{t('lang.label')}</Popover.Title>
            <div className="space-y-2 pb-5">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  onClick={() => {
                    changeLanguage(l.code, loggedIn)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex h-14 w-full items-center justify-between rounded-2xl border-2 px-4 text-left',
                    lang === l.code ? 'border-primary bg-primary-soft' : 'border-line hover:bg-surface-2',
                  )}
                >
                  <span>
                    <span className="block text-base font-bold text-fg">{l.native}</span>
                    <span className="block text-xs text-muted">{l.english}</span>
                  </span>
                  {lang === l.code && <Check className="h-5 w-5 text-primary" />}
                </button>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
