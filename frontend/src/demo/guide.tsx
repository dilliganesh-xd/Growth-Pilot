/**
 * Demo build only: a floating guide that walks a visitor through the whole product, start to end, and ticks each
 * step off as they do it. Progress comes from the in-browser demo server (demo/guide). "Fast-forward one week" adds a
 * sample week of results so the leads, results and AI notes have something to show.
 */
import {
  ArrowCounterClockwise as PRestart, ArrowRight as PGo, CaretDown as PDown, CheckCircle as PDone, Circle as PTodo,
  Compass as PCompass, FastForward as PForward,
} from '@phosphor-icons/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { queryClient } from '@/lib/queries'
import { cn } from '@/lib/utils'

interface Guide {
  described: boolean; signed_up: boolean; meta_ready: boolean; launched: boolean; simulated: boolean; marked_bought: boolean
  seen: Record<string, boolean>; planned: boolean; first_ad: number | null; live_ad: number | null
}
interface Step { done: (g: Guide) => boolean; to?: (g: Guide) => string; simulate?: boolean }

/** In order; the words for each step are demo.steps[i] in the language files. */
const STEPS: Step[] = [
  { done: (g) => g.described, to: () => '/describe' },
  { done: (g) => g.signed_up, to: () => '/first-ad' },
  { done: (g) => g.meta_ready, to: () => '/app/meta' },
  { done: (g) => g.launched, to: (g) => (g.first_ad ? `/app/ads/${g.first_ad}` : '/app/ads') },
  { done: (g) => g.simulated, simulate: true },
  { done: (g) => g.marked_bought, to: () => '/app/leads' },
  { done: (g) => !!g.seen.results, to: () => '/app/results' },
  { done: (g) => g.planned, to: () => '/app/calendar' },
  { done: (g) => !!g.seen.studio, to: () => '/app/studio' },
]

const OPEN_KEY = 'gp.demoGuideOpen'
const readOpen = () => {
  try {
    const v = sessionStorage.getItem(OPEN_KEY)
    return v == null ? window.innerWidth >= 640 : v === '1'
  } catch {
    return window.innerWidth >= 640
  }
}

function restart(question: string) {
  if (!window.confirm(question)) return
  try {
    localStorage.clear()
    sessionStorage.clear()
  } catch {
    // nothing stored
  }
  location.replace(`${location.pathname}${location.search}#/`)
  location.reload()
}

export default function DemoGuide() {
  const { t } = useT()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const [open, setOpenState] = useState(readOpen)
  const [list, setList] = useState(false)
  const setOpen = (v: boolean) => {
    setOpenState(v)
    try {
      sessionStorage.setItem(OPEN_KEY, v ? '1' : '0')
    } catch {
      // fine
    }
  }
  const { data: g } = useQuery({ queryKey: ['demo-guide'], queryFn: () => api.get<Guide>('demo/guide'), refetchInterval: 2500 })

  // Pages that only need a visit to count.
  useEffect(() => {
    const page = pathname.startsWith('/app/results') ? 'results' : pathname.startsWith('/app/studio') ? 'studio' : ''
    if (page && g && !g.seen[page]) api.post('demo/seen', { page }).then(() => queryClient.invalidateQueries({ queryKey: ['demo-guide'] }))
    else queryClient.invalidateQueries({ queryKey: ['demo-guide'] })
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  const sim = useMutation({
    mutationFn: () => api.post<{ days: number; leads: number; spent: number }>('demo/simulate'),
    onSuccess: (r) => {
      queryClient.invalidateQueries()
      toast.success(t('demo.simDone', { leads: r.leads, spent: r.spent.toLocaleString('en-IN'), days: r.days }))
      nav('/app/leads')
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : t('demo.simFail')),
  })

  // Not on the customer-facing enquiry page or the team's page.
  if (!g || pathname.startsWith('/p/') || pathname.startsWith('/ops')) return null
  const doneCount = STEPS.filter((s) => s.done(g)).length
  const current = STEPS.findIndex((s) => !s.done(g))
  const finished = current === -1
  const inApp = pathname.startsWith('/app')
  const place = cn('fixed right-3 z-40 sm:right-5', inApp ? 'bottom-[92px] lg:bottom-5' : 'bottom-3 sm:bottom-5')

  const step = finished ? null : STEPS[current]
  const words = (i: number) => t(`demo.steps.${i}`, { returnObjects: true }) as unknown as { t: string; b: string; cta: string }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={t('demo.open')}
        className={cn(place, 'flex max-w-[calc(100vw-24px)] cursor-pointer items-center gap-2 rounded-full bg-fg py-2.5 pl-3 pr-4 text-sm font-semibold text-bg shadow-xl transition-opacity hover:opacity-90')}>
        <PCompass weight="fill" className="h-5 w-5 shrink-0" />
        <span className="truncate">{doneCount === 0 ? t('demo.pillStart') : step ? `${current + 1}/${STEPS.length} · ${words(current).t}` : t('demo.pillDone')}</span>
      </button>
    )
  }

  // On a phone the open guide covers the page: fold it away once a step is picked (the pill still shows the step).
  const go = (s: Step) => {
    if (s.simulate) sim.mutate()
    else nav(s.to!(g))
    if (window.innerWidth < 640) setOpen(false)
  }
  const here = !!step?.to && pathname === step.to(g)
  return (
    <aside aria-label="Demo guide" className={cn(place, 'w-[320px] max-w-[calc(100vw-24px)] overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl')}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <PCompass weight="fill" className="h-5 w-5 text-primary" />
        <p className="min-w-0 flex-1 text-sm font-bold text-fg">{t('demo.head', { state: finished ? t('demo.allDone') : t('demo.stepOf', { n: current + 1, total: STEPS.length }) })}</p>
        <button type="button" onClick={() => setList(!list)} aria-expanded={list}
          className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft">{list ? t('demo.hideSteps') : t('demo.allSteps')}</button>
        <button type="button" onClick={() => setOpen(false)} aria-label={t('demo.hide')}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg">
          <PDown weight="bold" className="h-4 w-4" />
        </button>
      </div>
      <div className="h-1 bg-line"><div className="h-full bg-primary transition-all duration-300" style={{ width: `${(doneCount / STEPS.length) * 100}%` }} /></div>

      {step ? (
        <div className="px-4 pt-3">
          <p className="font-bold text-fg">{words(current).t}</p>
          <p className="mt-1 text-sm text-muted">{words(current).b}</p>
          {here ? <p className="mt-2 text-sm font-semibold text-primary">{t('demo.here')}</p> : <button type="button" onClick={() => go(step)} disabled={sim.isPending}
            className="mt-3 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60">
            {sim.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : step.simulate ? <PForward weight="fill" className="h-4 w-4" /> : <PGo weight="bold" className="h-4 w-4" />}
            {words(current).cta}
          </button>}
        </div>
      ) : (
        <div className="px-4 pt-3">
          <p className="font-bold text-fg">{t('demo.doneTitle')}</p>
          <p className="mt-1 text-sm text-muted">{t('demo.doneBody')}</p>
        </div>
      )}

      {list && <ol className="mt-3 max-h-[40vh] space-y-0.5 overflow-y-auto border-t border-line px-2 py-2">
        {STEPS.map((s, i) => {
          const done = s.done(g)
          const reachable = done || i === current || (i < current)
          return (
            <li key={i}>
              <button type="button" disabled={!reachable || (s.simulate && done)} onClick={() => go(s)}
                className={cn('flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm transition-colors',
                  reachable && !(s.simulate && done) ? 'cursor-pointer hover:bg-surface-2' : 'cursor-default',
                  i === current ? 'font-semibold text-fg' : done ? 'text-muted' : 'text-subtle')}>
                {done ? <PDone weight="fill" className="h-4.5 w-4.5 shrink-0 text-success" /> : <PTodo weight={i === current ? 'bold' : 'regular'} className={cn('h-4.5 w-4.5 shrink-0', i === current && 'text-primary')} />}
                <span className="min-w-0 flex-1 truncate">{i + 1}. {words(i).t}</span>
              </button>
            </li>
          )
        })}
      </ol>}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-muted">
        <span>{t('demo.footer')}</span>
        <button type="button" onClick={() => restart(t('demo.restartConfirm'))} className="inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline">
          <PRestart weight="bold" className="h-3.5 w-3.5" />{t('demo.restart')}
        </button>
      </div>
    </aside>
  )
}
