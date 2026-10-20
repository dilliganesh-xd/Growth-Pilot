import * as Popover from '@radix-ui/react-dialog'
import { Check, ChevronDown, Globe } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LANGS, useT } from '@/i18n'
import { api } from '@/lib/api'
import type { Lang } from '@/lib/types'
import { cn } from '@/lib/utils'
import i18n from '@/i18n'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('h-8 w-8', className)} aria-hidden>
      <rect width="40" height="40" rx="11" fill="#23408E" />
      <path d="M10 27.5 17 20.5l4.5 4.5L30 15.5" fill="none" stroke="#C8E39A" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 15.5h6v6" fill="none" stroke="#C8E39A" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ to = '/', className, mark = true }: { to?: string; className?: string; mark?: boolean }) {
  return (
    <Link to={to} className={cn('inline-flex shrink-0 items-center gap-2 rounded-lg', className)} aria-label="InGage AI home">
      {mark && <LogoMark className="h-7 w-7 sm:h-8 sm:w-8" />}
      <span className="whitespace-nowrap text-[18px] font-extrabold tracking-tight text-ink sm:text-[21px]">
        In<span className="text-leaf-600">Gage</span> <span className="text-brand-600">AI</span>
      </span>
    </Link>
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
        <div className="hidden items-center rounded-full border border-line bg-white p-1 shadow-card sm:flex" role="radiogroup" aria-label={t('lang.label')}>
          {LANGS.map((l) => (
            <button
              key={l.code}
              role="radio"
              aria-checked={lang === l.code}
              onClick={() => changeLanguage(l.code, loggedIn)}
              className={cn(
                'h-9 rounded-full px-3.5 text-sm font-semibold transition-colors',
                lang === l.code ? 'bg-brand-600 text-white' : 'text-body hover:bg-brand-50',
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
            'inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink shadow-card hover:bg-canvas',
            !compact && 'sm:hidden',
          )}
          aria-label={t('lang.label')}
        >
          <Globe className="h-4 w-4 text-brand-600" />
          {current.native}
          <ChevronDown className="h-3.5 w-3.5 text-muted" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Overlay className="fixed inset-0 z-50 bg-ink/30" />
          <Popover.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-white px-5 pt-3 pb-safe shadow-pop animate-fade-up sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-80 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:pt-5">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <Popover.Title className="mb-3 text-lg font-bold text-ink">{t('lang.label')}</Popover.Title>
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
                    lang === l.code ? 'border-brand-600 bg-brand-50' : 'border-line hover:bg-canvas',
                  )}
                >
                  <span>
                    <span className="block text-base font-bold text-ink">{l.native}</span>
                    <span className="block text-xs text-muted">{l.english}</span>
                  </span>
                  {lang === l.code && <Check className="h-5 w-5 text-brand-600" />}
                </button>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
