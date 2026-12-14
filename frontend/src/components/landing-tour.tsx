/*
 * Landing sections that show how Growth Pilot works, the way designs.ai and AiSensy explain their products:
 *   ProductTour      tabs with a real-looking screen for each part (Meta ads, posters, carousels, reels, calendar, leads, results)
 *   AiTeam           the four jobs the AI does for the owner
 *   CustomerJourney  the customer's side: sees the ad -> WhatsApp -> lead -> bought -> counted in results
 *   FeatureGrid      everything that is included
 * Numbers inside the screens are examples and are labelled so.
 */
import {
  CalendarDots as PCalendar, Cards as PCards, ChartLineUp as PChart, ChatCircleDots as PChat, CheckCircle as PCheck,
  FilmStrip as PReel, Globe as PGlobe, Image as PPoster, InstagramLogo as PInstagram, LinkSimple as PLink, MagicWand as PWand,
  Megaphone as PMegaphone, MetaLogo as PMeta, PaintBrush as PBrush, Robot as PRobot, ShieldCheck as PShield, Translate as PTranslate,
  Users as PUsers, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EASE } from '@/components/layout'
import { Reveal, Stagger, StaggerItem } from '@/components/motion'
import { ButtonLink } from '@/components/ui/button'
import { AccentText, IconTile, SectionLabel, type AppIcon } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

export function Head({ n, label, title, sub, accentWords = 1, className }: { n?: number; label?: string; title: string; sub?: string; accentWords?: number; className?: string }) {
  return (
    <Reveal className={cn('mx-auto max-w-3xl text-center', className)}>
      {label && <SectionLabel n={n}>{label}</SectionLabel>}
      <h2 className={cn(label && 'mt-4', 'text-[2.2rem] leading-[1.04] tracking-[-0.04em] text-balance sm:text-[3.2rem]')}><AccentText text={title} n={accentWords} /></h2>
      {sub && <p className="mx-auto mt-5 max-w-xl text-lg text-muted text-pretty">{sub}</p>}
    </Reveal>
  )
}

function Example() {
  const { t } = useT()
  return <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-subtle">{t('lp.sample')}</span>
}

/** A framed app screen for the tour. */
function Screen({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-[26px] border border-line bg-surface shadow-pop', className)}>
      <div className="flex items-center gap-2 border-b border-line bg-surface-2/60 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>{['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />)}</span>
        <p className="min-w-0 flex-1 truncate text-center text-[12px] font-semibold text-muted">{title}</p>
        <Example />
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  )
}

/* ---------- The screens ---------- */

function AdsScreen() {
  const { t, tl } = useT()
  const ad = tl<{ h: string; p: string; shop: string }[]>('lp.demoAds')[2]
  const handle = ad.shop.toLowerCase().replace(/\s+/g, '')
  return (
    <Screen title={t('lp.tour.items.ads.screen')}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="overflow-hidden rounded-2xl border border-line bg-white text-[#1c1e21]">
          <div className="flex items-center gap-2 px-3 py-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-tr from-[#F9CE34] via-[#EE2A7B] to-[#6228D7] text-[11px] font-bold text-white">{ad.shop[0]}</span>
            <p className="flex-1 truncate text-[13px] font-semibold">{handle}</p>
            <PInstagram weight="fill" className="h-4 w-4 text-[#DD2A7B]" />
          </div>
          <div className="grid aspect-[4/5] max-h-56 w-full place-items-center bg-gradient-to-br from-[#7A1020] via-[#9b1b30] to-[#E2B13C] px-4 text-center font-display text-xl font-extrabold leading-tight text-white">{ad.h}</div>
          <div className="flex items-center justify-between gap-2 bg-[#f0f2f5] px-3 py-2">
            <p className="truncate text-[12px] font-semibold">{ad.h}</p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#25D366] px-2 py-1 text-[11px] font-bold text-white"><PWhatsapp weight="fill" className="h-3 w-3" />{t('v2.ad.sendMessage')}</span>
          </div>
        </div>
        <div className="space-y-2.5 text-sm">
          <div className="rounded-2xl border border-line p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted"><PMeta weight="bold" className="h-4 w-4 text-[#0866FF]" />{t('lp.tour.ui.metaConnected')}</p>
            <p className="mt-1 font-bold text-fg">₹300 × 7 = ₹2,100</p>
            <p className="text-xs text-muted">{t('lp.tour.ui.limitLeft')}</p>
          </div>
          <div className="rounded-2xl border border-line p-3">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" />{t('lp.tour.ui.running')}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-center">
              {[['₹1,240', t('lp.tour.ui.spent')], ['31', t('lp.tour.ui.chats')]].map(([v, l]) => (
                <div key={l} className="rounded-xl bg-surface-2 p-2"><dd className="font-display text-lg font-bold text-fg">{v}</dd><dt className="text-[11px] text-muted">{l}</dt></div>
              ))}
            </dl>
          </div>
          <span className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-primary text-sm font-bold text-white"><PMegaphone weight="fill" className="h-4 w-4" />{t('lp.tour.ui.launch')}</span>
        </div>
      </div>
    </Screen>
  )
}

const POSTERS = [
  ['#16163F', '#F5B83D'], ['#9E2A5B', '#FFE3EC'], ['#145C3B', '#FFE08A'],
] as const

function PostersScreen() {
  const { t, tl } = useT()
  const heads = tl<string[]>('lp.tour.ui.posterHeads')
  return (
    <Screen title={t('lp.tour.items.posters.screen')}>
      <div className="grid grid-cols-3 gap-3">
        {POSTERS.map(([bg, accent], i) => (
          <div key={bg} className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-2xl p-3 text-white shadow-card" style={{ background: bg }}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-[10px] font-bold" style={{ color: bg }}>MS</span>
            <span className="absolute right-[-18%] top-[18%] h-[52%] w-[70%] rounded-full opacity-90" style={{ background: accent }} aria-hidden />
            <div className="relative">
              <p className="font-display text-[15px] font-extrabold leading-tight sm:text-lg">{heads[i]}</p>
              <span className="mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: accent, color: bg }}>{t('lp.tour.ui.chatWhatsapp')}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><PBrush weight="fill" className="h-4 w-4 text-primary" />{t('lp.tour.ui.brandNote')}</p>
    </Screen>
  )
}

function CarouselScreen() {
  const { t, tl } = useT()
  const slides = tl<string[]>('lp.tour.ui.slides')
  return (
    <Screen title={t('lp.tour.items.carousels.screen')}>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {slides.map((s, i) => {
          const last = i === slides.length - 1
          return (
            <div key={s} className={cn('relative flex aspect-[4/5] w-36 shrink-0 snap-start flex-col justify-between rounded-2xl p-3 sm:w-40', last ? 'bg-[#F5B83D] text-[#16163F]' : i % 2 ? 'bg-[#23235C] text-white' : 'bg-[#16163F] text-white')}>
              <span className={cn('self-end rounded-full px-2 py-0.5 text-[10px] font-bold', last ? 'bg-[#16163F] text-[#F5B83D]' : 'bg-[#F5B83D] text-[#16163F]')}>{i + 1}/{slides.length}</span>
              {i > 0 && !last && <p className="font-display text-3xl font-extrabold text-[#F5B83D]">{String(i).padStart(2, '0')}</p>}
              <p className="font-display text-[15px] font-extrabold leading-tight">{s}</p>
              {last ? <span className="inline-flex items-center gap-1 self-start rounded-full bg-[#1F9D55] px-2 py-1 text-[10px] font-bold text-white"><PWhatsapp weight="fill" className="h-3 w-3" />WhatsApp</span>
                : <span className="text-[10px] font-bold opacity-70">{t('mcal.swipe')} →</span>}
            </div>
          )
        })}
      </div>
    </Screen>
  )
}

function ReelScreen() {
  const { t, tl } = useT()
  const heads = tl<string[]>('lp.tour.ui.posterHeads')
  return (
    <Screen title={t('lp.tour.items.reels.screen')}>
      <div className="flex items-center justify-center gap-5">
        <div className="relative aspect-[9/16] w-40 overflow-hidden rounded-[22px] border-4 border-[#111] bg-gradient-to-b from-[#7A1020] to-[#E2B13C] shadow-pop sm:w-44">
          <div className="absolute inset-x-3 top-3 flex gap-1" aria-hidden>{[1, 0.6, 0.2].map((o, i) => <span key={i} className="h-1 flex-1 rounded-full bg-white" style={{ opacity: o }} />)}</div>
          <motion.div className="absolute inset-x-3 bottom-16" animate={{ y: [6, 0, 6] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
            <p className="font-display text-lg font-extrabold leading-tight text-white drop-shadow">{heads[0]}</p>
          </motion.div>
          <span className="absolute inset-x-3 bottom-4 flex items-center justify-center gap-1 rounded-full bg-[#25D366] py-1.5 text-[11px] font-bold text-white"><PWhatsapp weight="fill" className="h-3.5 w-3.5" />{t('v2.ad.sendMessage')}</span>
        </div>
        <ul className="hidden max-w-[11rem] space-y-2 text-sm sm:block">
          {tl<string[]>('lp.tour.ui.reelSteps').map((s, i) => (
            <li key={s} className="flex gap-2"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span><span className="text-fg">{s}</span></li>
          ))}
        </ul>
      </div>
    </Screen>
  )
}

const CAL_COLORS = { p: '#D6336C', c: '#7C3AED', r: '#0E9384', a: '#0866FF' } as const
const CAL_WEEK: (keyof typeof CAL_COLORS | '')[][] = [['r'], [], ['c'], [], ['p'], [], ['p']]
// Ads as the calendar suggests them: a best seller in week 1, and one starting a week before the festival.
const CAL_ADS: Record<string, true> = { '0-0': true, '1-4': true }

function CalendarScreen() {
  const { t, tl } = useT()
  const days = tl<string[]>('lp.tour.ui.weekdays')
  const names = { p: t('mcal.kinds.poster'), c: t('mcal.kinds.carousel'), r: t('mcal.kinds.reel'), a: t('mcal.kinds.ad') }
  return (
    <Screen title={t('lp.tour.items.calendar.screen')}>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {days.map((d) => <p key={d} className="text-[11px] font-semibold uppercase text-muted">{d}</p>)}
        {[0, 1, 2].flatMap((w) => CAL_WEEK.map((kinds, i) => (
          <div key={`${w}-${i}`} className="flex min-h-[64px] flex-col gap-1 rounded-xl border border-line p-1">
            <span className="text-left text-[10px] font-bold text-muted">{w * 7 + i + 1}</span>
            {[...(w === 2 && i === 4 ? ['p', 'r'] as const : kinds), ...(CAL_ADS[`${w}-${i}`] ? ['a'] as const : [])].map((k) => k && (
              <span key={k} title={names[k]} className="block h-2 rounded-full sm:h-auto sm:truncate sm:rounded-md sm:px-1 sm:py-0.5 sm:text-[9.5px] sm:font-bold sm:text-white" style={{ background: CAL_COLORS[k] }}>
                <span className="hidden sm:inline">{names[k]}</span>
              </span>
            ))}
            {w === 2 && i === 4 && <span className="truncate text-[9.5px] font-bold text-warning">{t('lp.tour.ui.festival')}</span>}
          </div>
        )))}
      </div>
      {/* On phones the days show coloured bars: this is what each colour means. */}
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 sm:hidden">
        {(Object.keys(CAL_COLORS) as (keyof typeof CAL_COLORS)[]).map((k) => (
          <li key={k} className="flex items-center gap-1.5 text-[12px] font-semibold text-fg"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CAL_COLORS[k] }} />{names[k]}</li>
        ))}
      </ul>
    </Screen>
  )
}

function LeadsScreen() {
  const { t, tl } = useT()
  const rows = tl<{ n: string; q: string; s: string; st: string }[]>('lp.leadRows')
  const tones = ['bg-primary-soft text-primary', 'bg-warning-soft text-warning', 'bg-success-soft text-success']
  return (
    <Screen title={t('lp.tour.items.leads.screen')}>
      <ul className="divide-y divide-line">
        {rows.map((r, i) => (
          <li key={r.n} className="flex items-center gap-3 py-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary">{r.n.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2"><span className="truncate font-semibold text-fg">{r.n}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', tones[i % tones.length])}>{r.st}</span></span>
              <span className="block truncate text-sm text-muted">{r.q}</span>
              <span className="block text-xs text-subtle">{r.s}</span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#25D366] text-white" aria-hidden><PWhatsapp weight="fill" className="h-5 w-5" /></span>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

function ResultsScreen() {
  const { t } = useT()
  const cells = [['₹2,100', t('v2.results.spent')], ['64', t('v2.results.chats')], ['9', t('v2.results.bought')], ['₹13,500', t('v2.results.sales')]]
  return (
    <Screen title={t('lp.tour.items.results.screen')}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cells.map(([v, l], i) => (
          <div key={l} className="relative rounded-2xl border border-line p-3">
            <p className="font-display text-xl font-bold text-fg">{v}</p>
            <p className="text-xs font-semibold text-muted">{l}</p>
            {i < 3 && <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full border border-line bg-surface p-0.5 text-muted sm:block" aria-hidden />}
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-2xl border border-primary/25 bg-primary-soft/40 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{t('v2.results.nextTitle')}</p>
        <p className="mt-0.5 text-sm font-semibold text-fg">{t('lp.tour.ui.nextStep')}</p>
      </div>
    </Screen>
  )
}

const TOUR: { key: string; icon: AppIcon; color: string; screen: () => ReactNode }[] = [
  { key: 'ads', icon: PMegaphone, color: '#0866FF', screen: AdsScreen },
  { key: 'posters', icon: PPoster, color: '#D6336C', screen: PostersScreen },
  { key: 'carousels', icon: PCards, color: '#7C3AED', screen: CarouselScreen },
  { key: 'reels', icon: PReel, color: '#0E9384', screen: ReelScreen },
  { key: 'calendar', icon: PCalendar, color: '#E07A1F', screen: CalendarScreen },
  { key: 'leads', icon: PUsers, color: '#1F9D55', screen: LeadsScreen },
  { key: 'results', icon: PChart, color: '#5B3FD6', screen: ResultsScreen },
]

/** designs.ai-style: one tab per part of the product, each with its screen. Moves on by itself until touched. */
export function ProductTour({ cta }: { cta: string }) {
  const { t, tl } = useT()
  const [i, setI] = useState(0)
  const [auto, setAuto] = useState(true)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!auto || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = setTimeout(() => setI((n) => (n + 1) % TOUR.length), 7000)
    return () => clearTimeout(id)
  }, [i, auto])
  const pick = (n: number) => {
    setAuto(false)
    setI(n)
  }
  // On phones the tabs scroll sideways: keep the one showing in view (without moving the page).
  useEffect(() => {
    const strip = ref.current
    const tab = strip?.querySelectorAll<HTMLElement>('[role=tab]')[i]
    if (strip && tab && strip.scrollWidth > strip.clientWidth) {
      strip.scrollTo({ left: tab.offsetLeft - strip.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' })
    }
  }, [i])
  const item = TOUR[i]
  const Shot = item.screen
  const points = tl<string[]>(`lp.tour.items.${item.key}.points`)
  return (
    <section id="tour" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:py-28">
      <Head n={1} label={t('lp.nav.tour')} title={t('lp.tour.title')} sub={t('lp.tour.sub')} accentWords={2} />
      <Reveal className="mt-10">
        <div ref={ref} role="tablist" aria-label={t('lp.nav.tour')} onTouchStart={() => setAuto(false)} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              const n = (i + (e.key === 'ArrowRight' ? 1 : TOUR.length - 1)) % TOUR.length
              pick(n)
              ;(ref.current?.querySelectorAll('[role=tab]')[n] as HTMLElement | undefined)?.focus()
            }
          }}>
          {TOUR.map(({ key, icon: Icon, color }, n) => (
            <button key={key} type="button" role="tab" id={`tour-tab-${key}`} aria-selected={n === i} aria-controls="tour-panel" tabIndex={n === i ? 0 : -1}
              onClick={() => pick(n)}
              className={cn('relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-full border px-4 text-sm font-semibold transition-colors duration-200',
                n === i ? 'border-transparent bg-contrast text-contrast-fg' : 'border-line bg-surface text-fg hover:border-line-strong')}>
              <Icon weight="fill" className="h-4 w-4" style={{ color: n === i ? undefined : color }} />{t(`lp.tour.tabs.${key}`)}
              {n === i && auto && <motion.span key={`bar-${i}`} className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-[#25D366]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 7, ease: 'linear' }} aria-hidden />}
            </button>
          ))}
        </div>
      </Reveal>
      <div id="tour-panel" role="tabpanel" aria-labelledby={`tour-tab-${item.key}`} className="mt-8"
        onMouseEnter={() => setAuto(false)} onFocus={() => setAuto(false)} onTouchStart={() => setAuto(false)}>
        <AnimatePresence mode="wait">
          <motion.div key={item.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: EASE }}
            className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
            <div>
              <IconTile icon={item.icon} color={item.color} size="lg" />
              <h3 className="mt-4 text-[1.75rem] font-extrabold leading-tight tracking-[-0.03em] text-fg sm:text-[2.1rem]">{t(`lp.tour.items.${item.key}.t`)}</h3>
              <p className="mt-2 text-[17px] text-muted text-pretty">{t(`lp.tour.items.${item.key}.b`)}</p>
              <ul className="mt-5 space-y-2.5">
                {points.map((p) => <li key={p} className="flex gap-2.5 text-[15.5px] text-fg"><Check className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={2.6} />{p}</li>)}
              </ul>
              <ButtonLink to={cta} size="lg" className="group mt-7">{t('landing.cta')} <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" /></ButtonLink>
            </div>
            <Shot />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}

/* ---------- Your AI marketing team ---------- */

const TEAM: { icon: AppIcon; color: string }[] = [
  { icon: PMegaphone, color: '#0866FF' }, { icon: PWand, color: '#D6336C' }, { icon: PCalendar, color: '#E07A1F' }, { icon: PRobot, color: '#5B3FD6' },
]

/** AiSensy-style "Meet your AI team": the four jobs the AI does, and what the owner still decides. */
export function AiTeam() {
  const { t, tl } = useT()
  const team = tl<{ t: string; tag: string; b: string; does: string[] }[]>('lp.team.members')
  return (
    <section id="team" className="scroll-mt-24 border-y border-line bg-surface/40 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <Head n={3} label={t('lp.nav.team')} title={t('lp.team.title')} sub={t('lp.team.sub')} accentWords={2} />
        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" gap={0.08}>
          {team.map((m, i) => (
            <StaggerItem key={m.t}>
              <div className="flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <IconTile icon={TEAM[i].icon} color={TEAM[i].color} />
                  <span className="rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: TEAM[i].color, background: `${TEAM[i].color}14` }}>{m.tag}</span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-fg">{m.t}</h3>
                <p className="mt-1 text-[15px] text-muted">{m.b}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {m.does.map((d) => <li key={d} className="rounded-full border border-line px-2.5 py-1 text-[12px] font-semibold text-fg">{d}</li>)}
                </ul>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
        <Reveal className="mt-6">
          <p className="mx-auto flex max-w-3xl items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-[15px] text-fg">
            <PShield weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-success" />{t('lp.team.you')}
          </p>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------- The customer's journey ---------- */

function JourneyVisual({ i }: { i: number }) {
  const { t, tl } = useT()
  const chat = tl<string[]>('lp.chat')
  const box = 'h-36 overflow-hidden rounded-2xl border border-line bg-surface p-3 shadow-card'
  if (i === 0) {
    return (
      <div className={cn(box, 'flex flex-col bg-white p-0 text-[#1c1e21]')}>
        <div className="flex items-center gap-1.5 px-2.5 py-1.5"><PInstagram weight="fill" className="h-3.5 w-3.5 text-[#DD2A7B]" /><span className="text-[11px] font-semibold">meenasilks</span></div>
        <div className="grid flex-1 place-items-center bg-gradient-to-br from-[#7A1020] to-[#E2B13C] px-2 text-center font-display text-sm font-extrabold text-white">{tl<string[]>('lp.tour.ui.posterHeads')[0]}</div>
        <span className="m-2 flex items-center justify-center gap-1 rounded-md bg-[#25D366] py-1 text-[10px] font-bold text-white"><PWhatsapp weight="fill" className="h-3 w-3" />{t('v2.ad.sendMessage')}</span>
      </div>
    )
  }
  if (i === 1) {
    return (
      <div className={cn(box, 'space-y-1.5 bg-[#efeae2] dark:bg-surface-2')}>
        <p className="w-max max-w-[90%] rounded-lg rounded-tl-sm bg-white px-2 py-1 text-[11.5px] text-[#111] shadow-sm">{chat[0]}</p>
        <p className="ml-auto w-max max-w-[90%] rounded-lg rounded-tr-sm bg-[#d9fdd3] px-2 py-1 text-[11.5px] text-[#111] shadow-sm">{chat[1]}</p>
        <p className="w-max max-w-[90%] rounded-lg rounded-tl-sm bg-white px-2 py-1 text-[11.5px] text-[#111] shadow-sm">{chat[2]}</p>
      </div>
    )
  }
  if (i === 2) {
    const r = tl<{ n: string; q: string; s: string; st: string }[]>('lp.leadRows')[0]
    return (
      <div className={box}>
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{t('v2.leads.title')}</p>
        <p className="mt-2 font-semibold text-fg">{r.n} <span className="ml-1 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">{r.st}</span></p>
        <p className="truncate text-xs text-muted">{r.q}</p>
        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">{t('lp.journey.remind')}</p>
      </div>
    )
  }
  if (i === 3) {
    return (
      <div className={cn(box, 'grid place-items-center text-center')}>
        <div>
          <PCheck weight="fill" className="mx-auto h-9 w-9 text-success" />
          <p className="mt-1 font-display text-2xl font-extrabold text-fg">₹2,400</p>
          <p className="text-xs font-semibold text-success">{t('lp.journey.bought')}</p>
        </div>
      </div>
    )
  }
  return (
    <div className={box}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{t('v2.results.homeTitle')}</p>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {[['₹1,200', t('v2.results.spent')], ['34', t('v2.results.chats')], ['3', t('v2.results.bought')], ['₹13,500', t('v2.results.sales')]].map(([v, l]) => (
          <div key={l} className="rounded-lg bg-surface-2 px-2 py-1"><p className="text-sm font-bold text-fg">{v}</p><p className="truncate text-[10px] text-muted">{l}</p></div>
        ))}
      </div>
    </div>
  )
}

/** AiSensy-style "From first tap to repeat order": what the customer sees, and what lands with the owner. */
export function CustomerJourney() {
  const { t, tl } = useT()
  const steps = tl<{ t: string; b: string }[]>('lp.journey.steps')
  return (
    <section id="journey" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:py-28">
      <Head n={4} label={t('lp.nav.journey')} title={t('lp.journey.title')} sub={t('lp.journey.sub')} accentWords={2} />
      <div className="mt-4 flex justify-center"><Example /></div>
      <Stagger className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5" gap={0.08}>
        {steps.map((s, i) => (
          <StaggerItem key={s.t}>
            <div className="flex h-full flex-col">
              <JourneyVisual i={i} />
              <p className="mt-4 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.1em] text-primary">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-contrast text-[12px] text-contrast-fg">{i + 1}</span>{i < 2 ? t('lp.journey.customer') : t('lp.journey.owner')}
              </p>
              <h3 className="mt-2 text-[17px] font-extrabold leading-snug text-fg">{s.t}</h3>
              <p className="mt-1 text-[14.5px] text-muted">{s.b}</p>
            </div>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}

/* ---------- Everything included ---------- */

const FEATURES: { key: string; icon: AppIcon; color: string }[] = [
  { key: 'meta', icon: PMeta, color: '#0866FF' }, { key: 'creatives', icon: PPoster, color: '#D6336C' },
  { key: 'carousels', icon: PCards, color: '#7C3AED' }, { key: 'reels', icon: PReel, color: '#0E9384' },
  { key: 'calendar', icon: PCalendar, color: '#E07A1F' }, { key: 'ready', icon: PChat, color: '#1F9D55' },
  { key: 'leads', icon: PUsers, color: '#2563EB' }, { key: 'page', icon: PGlobe, color: '#0EA5E9' },
  { key: 'links', icon: PLink, color: '#14B8A6' }, { key: 'results', icon: PChart, color: '#5B3FD6' },
  { key: 'assistant', icon: PWand, color: '#8B5CF6' }, { key: 'languages', icon: PTranslate, color: '#DB2777' },
]

export function FeatureGrid() {
  const { t } = useT()
  return (
    <section id="features" className="scroll-mt-24 border-y border-line bg-surface/40 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4">
        <Head n={5} label={t('lp.nav.features')} title={t('lp.features.title')} sub={t('lp.features.sub')} accentWords={2} />
        <Stagger className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" gap={0.04}>
          {FEATURES.map(({ key, icon, color }) => (
            <StaggerItem key={key}>
              <div className="flex h-full gap-3.5 rounded-2xl border border-line bg-surface p-4 transition-shadow duration-200 hover:shadow-card">
                <IconTile icon={icon} color={color} />
                <div className="min-w-0">
                  <h3 className="font-bold text-fg">{t(`lp.features.items.${key}.t`)}</h3>
                  <p className="mt-0.5 text-[14.5px] text-muted">{t(`lp.features.items.${key}.b`)}</p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
