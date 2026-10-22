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

/** The AI star (a four-point sparkle with full, rounded rays) in a 64 x 64 box. */
const STAR = 'M32 5Q38.5 25.5 59 32Q38.5 38.5 32 59Q25.5 38.5 5 32Q25.5 25.5 32 5Z'

/**
 * The ingage mark: an AI star with an up arrow cut through it (growth powered by AI).
 * The star uses the brand gradient (lavender to pink to orange, rising bottom-left to top-right),
 * the same one as the accent words, so it adapts to light and dark mode with the theme.
 * `animated`: the star breathes and the arrow keeps rising (used as the live indicator in the hero badge).
 */
export function LogoMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 64 64" className={cn('h-8 w-8', className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0.1" y1="0.9" x2="0.9" y2="0.1">
          <stop offset="0" style={{ stopColor: 'var(--logo-a)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--logo-b)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-c)' }} />
        </linearGradient>
      </defs>
      <path d={STAR} fill={`url(#${id})`} className={animated ? 'logo-star-breathe' : undefined} />
      <path d="M32 45V23M25 30l7-7 7 7" fill="none" stroke="var(--logo-cut)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className={animated ? 'logo-arrow-rise' : undefined} />
    </svg>
  )
}

/** Mark + wordmark: "ingage" in ink, "AI" in the same gradient as the star. */
export function Logo({ to = '/', className, mark = true }: { to?: string; className?: string; mark?: boolean }) {
  return (
    <Link to={to} className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-lg', className)} aria-label="ingage AI home">
      {mark && <LogoMark className="h-7 w-7 sm:h-8 sm:w-8" />}
      <span className="whitespace-nowrap font-display text-[21px] font-bold leading-none tracking-[-0.05em] text-fg sm:text-[23px]">
        ingage<span className="logo-word ml-[0.16em]">AI</span>
      </span>
    </Link>
  )
}

/** Sun/moon switch. Follows the system setting until the owner picks one. */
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
          <ChevronDown className="h-3.5 w-3.5 text-muted" />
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
