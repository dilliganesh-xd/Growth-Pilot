import { AnimatePresence, motion, useInView } from 'motion/react'
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, FileText, Menu, ShieldCheck, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LanguageSwitcher, Logo, LogoMark, ThemeToggle } from '@/components/brand'
import { GrowthBackdrop } from '@/components/growth-backdrop'
import { EASE } from '@/components/layout'
import { CountUp, Reveal, Stagger, StaggerItem, TiltCard } from '@/components/motion'
import { GrowthChart } from '@/components/charts'
import { AREA_COLOR, AreaDonut, ScoreRing } from '@/components/score'
import { AreaIcon } from '@/components/visual'
import { ButtonLink, buttonStyles } from '@/components/ui/button'
import { AccentText, Badge, Card, SectionLabel, StatTile, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { projectScore } from '@/lib/projection'
import { api } from '@/lib/api'
import { useMe } from '@/lib/queries'
import { AREA_KEYS, type Tr } from '@/lib/types'
import { cn, jumpTo } from '@/lib/utils'
import {
  BookOpenText as PBookOpenText, CalendarCheck as PCalendarCheck, Camera as PCamera, Clock as PClock, Coffee as PCoffee, Diamond as PDiamond, Dress as PDress, HandHeart as PHandHeart,
  Lightning as PLightning, ListChecks as PListChecks, Scissors as PScissors, ShieldCheck as PShieldCheck,
  Sparkle as PSparkle, SquaresFour as PSquaresFour, Storefront as PStorefront, TShirt as PTShirt,
  Translate as PTranslate, TrendUp as PTrendUp, Wallet as PWallet,
} from '@phosphor-icons/react'

function useCta() {
  const { data: me } = useMe()
  if (me?.interview_completed) return { to: '/app', loggedIn: true }
  if (me) return { to: '/interview', loggedIn: true }
  return { to: '/interview', loggedIn: false }
}

const TYPES = [
  { icon: PDress, color: 'var(--a-social)', open: true },
  { icon: PCoffee, color: 'var(--a-offers)', open: false },
  { icon: PScissors, color: 'var(--a-ai)', open: false },
  { icon: PCamera, color: 'var(--a-online)', open: false },
  { icon: PStorefront, color: 'var(--a-followup)', open: false },
]

/* ---------- Nav ---------- */

function FloatingNav({ cta }: { cta: ReturnType<typeof useCta> }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const links = [['#areas', 'ds.navAreas'], ['#how', 'landing.navHow'], ['#report', 'ds.reportName'], ['#faq', 'landing.navFaq']]
  return (
    <header className="fixed inset-x-3 top-3 z-40 sm:inset-x-4 sm:top-4" style={{ marginTop: 'env(safe-area-inset-top)' }}>
      <div
        className={cn(
          'mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full border pl-4 pr-2 transition-[background-color,border-color,box-shadow] duration-300',
          scrolled || open ? 'glass border-line-strong shadow-pop' : 'border-transparent bg-transparent',
        )}
      >
        <Logo />
        <nav className="hidden items-center gap-1 text-[14px] font-medium text-muted lg:flex" aria-label="Sections">
          {links.map(([h, k]) => (
            <a key={h} href={h} onClick={(e) => jumpTo(e, h.slice(1))} className="rounded-full px-3.5 py-1.5 transition-colors hover:bg-surface-2 hover:text-fg">{t(k)}</a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher loggedIn={cta.loggedIn} compact />
          <ThemeToggle className="hidden sm:grid" />
          <ButtonLink to={cta.loggedIn ? cta.to : '/start'} variant="contrast" size="sm" className="hidden h-10 px-4 sm:inline-flex">
            {cta.loggedIn ? t('landing.dashboard') : t('landing.login')}
          </ButtonLink>
          <button
            onClick={() => setOpen((o) => !o)}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg lg:hidden"
            aria-label="Menu" aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="glass mx-auto mt-2 max-w-6xl rounded-3xl border border-line-strong p-2 shadow-pop lg:hidden"
            aria-label="Sections"
          >
            {links.map(([h, k]) => (
              <a key={h} href={h} onClick={(e) => { setOpen(false); jumpTo(e, h.slice(1)) }} className="flex h-12 items-center justify-between rounded-2xl px-4 font-medium text-fg hover:bg-surface-2">
                {t(k)} <ArrowUpRight className="h-4 w-4 text-subtle" />
              </a>
            ))}
            <div className="flex items-center gap-2 p-2">
              <ButtonLink to={cta.loggedIn ? cta.to : '/start'} variant="contrast" block>{cta.loggedIn ? t('landing.dashboard') : t('landing.login')}</ButtonLink>
              <ThemeToggle className="shrink-0" />
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

/* ---------- Hero ---------- */

/** Who the coach is for right now, one icon and colour each (all fashion: the open category). */
const AUDIENCE = [
  { icon: PStorefront, color: 'var(--a-social)' },
  { icon: PDress, color: 'var(--a-repeat)' },
  { icon: PScissors, color: 'var(--a-ai)' },
  { icon: PDiamond, color: 'var(--a-offers)' },
  { icon: PTShirt, color: 'var(--a-online)' },
]

/** Glass badge: live dot, "AI Growth Coach for", and a chip that cycles through audiences, resizing to fit each name. */
function OpenFor() {
  const { t, tl } = useT()
  const names = tl<string[]>('ds.openFor')
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % names.length), 2400)
    return () => clearInterval(id)
  }, [names.length])
  const [before, after = ''] = t('ds.coachFor').split('%NAME%')
  const { icon: Icon, color } = AUDIENCE[i % AUDIENCE.length]
  return (
    <span className="badge-glass relative inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-[22px] py-1.5 pl-3.5 pr-1.5 text-[14px] font-medium text-muted">
      <span className="logo-live shrink-0" aria-hidden>
        <LogoMark animated className="h-5 w-5" />
      </span>
      {before.trim() && <span>{before.trim()}</span>}
      <motion.span
        layout
        transition={{ layout: { duration: 0.45, ease: EASE } }}
        className="relative inline-flex h-8 items-center overflow-hidden rounded-full border border-line bg-surface px-3 shadow-card"
        aria-live="polite"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={i}
            initial={{ y: '120%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '-120%', opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-fg"
          >
            <Icon weight="fill" className="h-4 w-4 shrink-0" style={{ color }} aria-hidden />
            {names[i]}
          </motion.span>
        </AnimatePresence>
      </motion.span>
      {after.trim() && <span>{after.trim()}</span>}
    </span>
  )
}

/** "Free · 5 minutes · No card needed" as ticked items. */
function TrustLine({ className }: { className?: string }) {
  const { t } = useT()
  return (
    <ul className={cn('flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[14px] font-medium text-muted', className)}>
      {t('landing.ctaNote').split('·').map((x) => x.trim()).filter(Boolean).map((x) => (
        <li key={x} className="flex items-center gap-1.5">
          <Check className="h-4 w-4 text-success" strokeWidth={2.4} aria-hidden /> {x}
        </li>
      ))}
    </ul>
  )
}

function Hero({ cta }: { cta: ReturnType<typeof useCta> }) {
  const { t, tl } = useT()
  return (
    <section className="relative flex min-h-[100svh] flex-col overflow-hidden">
      <GrowthBackdrop />
      <div className="relative z-[1] mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-6 pt-24 text-center sm:pt-28">
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
          className="inline-flex max-w-[calc(100%-24px)]"
        >
          <OpenFor />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.08, ease: EASE }}
          className="mx-auto mt-6 max-w-4xl text-[2.45rem] leading-[1.04] text-balance sm:mt-7 sm:text-[3.9rem] lg:text-[4.6rem]"
        >
          {t('landing.heroBefore')}
          <br />
          {t('landing.heroMiddle')} <span className="accent-word whitespace-nowrap pb-2 pr-1">{tl<string[]>('landing.heroWords')[0]}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.18, ease: EASE }}
          className="mx-auto mt-5 max-w-xl text-[16.5px] leading-relaxed text-muted sm:text-lg"
        >
          {t('landing.heroAfter')}<span className="hidden sm:inline"> {t('landing.previewBody')}</span>
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.28, ease: EASE }}
          className="mt-8 flex w-[calc(100%-24px)] max-w-sm flex-col items-center gap-2 p-1.5 sm:w-auto sm:max-w-none sm:flex-row"
        >
          <ButtonLink to={cta.to} size="xl" className="group w-full sm:w-auto">
            {t('landing.cta')} <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </ButtonLink>
          <a href="#how" onClick={(e) => jumpTo(e, 'how')} className={cn(buttonStyles({ variant: 'glass', size: 'xl' }), 'hidden sm:inline-flex')}>
            {t('ds.seeHow')}
          </a>
        </motion.div>
        <TrustLine className="mt-5" />
      </div>
      <HeroMarquee />
    </section>
  )
}

/** Business types scrolling along the bottom of the hero, where reference sites put their logo row. */
function HeroMarquee() {
  const { t, tl } = useT()
  const names = tl<string[]>('landing.types')
  const row = TYPES.map((x, i) => ({ ...x, name: names[i] }))
  return (
    <div className="relative z-[1] pb-7 sm:pb-10" aria-label={t('landing.typesTitle')}>
      <p className="mb-4 text-center text-[12px] font-semibold uppercase tracking-[0.16em] text-subtle">{t('ds.builtFor')}</p>
      <div className="relative overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
        {/* A logo row: one icon style (duotone line, brand colour, same size), the name, a small spark between. */}
        <ul className="flex w-max animate-marquee items-center hover:[animation-play-state:paused]">
          {[...row, ...row, ...row, ...row].map(({ icon: Icon, name }, i) => (
            <li key={i} aria-hidden={i >= row.length || undefined} className="flex shrink-0 items-center">
              <span className="flex items-center gap-2.5 px-7 sm:px-9">
                <Icon weight="duotone" className="h-7 w-7 shrink-0 text-primary" aria-hidden />
                <span className="whitespace-nowrap text-[16px] font-semibold tracking-[-0.01em] text-fg/80 sm:text-[17px]">{name}</span>
              </span>
              <PSparkle weight="fill" className="h-3 w-3 shrink-0 text-[var(--logo-b)] opacity-70" aria-hidden />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** The product, right under the hero: the score card owners get with today's action and report chips floating around it. */
function Showcase() {
  const { t } = useT()
  return (
    <section id="showcase" className="relative scroll-mt-24 px-4 py-16 sm:py-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-full bg-[radial-gradient(60%_50%_at_50%_40%,var(--bg-glow-2),transparent_70%)]" aria-hidden />
      <Reveal className="relative mx-auto mb-10 max-w-2xl text-center">
        <p className="label-mono text-primary">{t('landing.showLabel')}</p>
        <h2 className="mt-3 text-[2rem] leading-[1.05] tracking-[-0.035em] text-balance sm:text-[2.8rem]"><AccentText text={t('landing.showTitle')} n={2} /></h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">{t('landing.showSub')}</p>
      </Reveal>
      <Reveal className="relative mx-auto w-full max-w-xl">
        <ScorePreview />
        <ProjectionCard />
        <motion.div
          initial={{ opacity: 0, x: 30, y: 10 }} whileInView={{ opacity: 1, x: 0, y: 0 }} viewport={{ once: true }} transition={{ delay: 1.1, duration: 0.8, ease: EASE }}
          className="relative z-10 ml-auto mt-3 max-w-[270px] sm:absolute sm:-bottom-10 sm:-right-24 sm:mt-0 lg:-right-60 lg:bottom-6"
        >
          <div className="badge-glass flex items-start gap-3 rounded-2xl p-3.5 text-left shadow-pop [animation-delay:1.4s] animate-float">
            <IconTile icon={PSparkle} tone="leaf" size="sm" />
            <div>
              <p className="label-mono text-success">{t('home.todayLabel')}</p>
              <p className="mt-1 text-[13.5px] font-medium leading-snug text-fg">{t('landing.previewTip')}</p>
            </div>
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, x: -24, scale: 0.9 }} whileInView={{ opacity: 1, x: 0, scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.5, duration: 0.7, ease: EASE }}
          className="absolute -top-5 left-0 z-10 sm:-left-16 lg:-left-44 lg:top-10"
        >
          <div className="badge-glass flex animate-float items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-semibold text-fg shadow-card">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-soft"><FileText className="h-3.5 w-3.5 text-accent" /></span>
            {t('ds.reportReady')}
            <Check className="h-3.5 w-3.5 text-success" strokeWidth={2.6} />
          </div>
        </motion.div>
      </Reveal>
    </section>
  )
}

const SAMPLE = { online_presence: 40, social_media: 50, customer_followup: 35, offers_promotions: 55, repeat_business: 65, ai_usage: 15 } as const
const SAMPLE_PROJECTION = projectScore(SAMPLE, ['customer_followup', 'online_presence', 'social_media'])

/** Where the sample shop could be in 4 weeks: the same projection the real report shows. */
function ProjectionCard() {
  const { t, tl } = useT()
  const pts = SAMPLE_PROJECTION
  const labels = tl<string[]>('ds.projLabels')
  return (
    <div className="badge-glass relative mt-4 overflow-hidden rounded-[28px] p-5 shadow-pop sm:p-6">
      <div className="absolute -right-20 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="label-mono text-primary">{t('ds.projTitle')}</p>
          <p className="mt-1 text-[13.5px] text-muted">{t('ds.projSub')}</p>
        </div>
        <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-1 font-display text-sm font-semibold text-success tabular">
          {pts[0]} → {pts[pts.length - 1]}
        </span>
      </div>
      <GrowthChart
        className="relative mt-3"
        fan
        points={pts.map((v, i) => ({ value: v, tag: i === pts.length - 1 ? `${labels[labels.length - 1]}: ${v}` : undefined }))}
        xLabels={labels}
        bubble={{ value: t('ds.projBubble', { n: pts[pts.length - 1] - pts[0] }), label: t('ds.projLabels.0') + ' ' + pts[0] }}
      />
      <p className="relative mt-2 text-[12px] text-subtle">{t('ds.projNote')}</p>
    </div>
  )
}

/** Sample Growth Score card: score counts up, area bars fill one by one, border light travels, card tilts to the pointer. */
function ScorePreview() {
  const { t } = useT()
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  return (
    <div ref={ref} className="relative">
      <div className="absolute -inset-8 rounded-[44px] bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
      <TiltCard className="relative rounded-[29px]">
        <div className="border-spin rounded-[29px] p-px shadow-pop">
          <div className="relative overflow-hidden rounded-[28px] bg-surface/90 p-5 text-left backdrop-blur-xl sm:p-6">
            <span className="absolute right-4 top-4 rounded-full border border-line-strong bg-surface px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">{t('landing.sampleTag')}</span>
            <div className="flex items-center gap-5">
              <ScoreRing value={inView ? 43 : 0} size={108} stroke={10} label={t('results.outOf')} />
              <div className="min-w-0">
                <p className="label-mono text-subtle">{t('results.scoreTitle')}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-white"><PStorefront weight="fill" className="h-4 w-4" /></span>
                  <p className="truncate font-display text-xl font-semibold text-fg">{t('landing.sampleName')}</p>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex rounded-full bg-info-soft px-2.5 py-0.5 text-xs font-semibold text-info">{t('scoreLabel.getting_traction')}</span>
                </div>
              </div>
            </div>
            <div className="my-5 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent" />
            <ul className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2">
              {AREA_KEYS.map((k, i) => (
                <motion.li
                  key={k}
                  className="flex items-center gap-3"
                  initial={{ opacity: 0, y: 8 }}
                  animate={inView ? { opacity: 1, y: 0 } : undefined}
                  transition={{ delay: 0.3 + i * 0.08, duration: 0.5, ease: EASE }}
                >
                  <AreaIcon area={k} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-[13px]">
                      <span className="truncate font-medium text-fg">{t(`areas.${k}`)}</span>
                      <CountUp to={inView ? SAMPLE[k] : 0} delay={0.4 + i * 0.08} className="font-semibold tabular text-fg" />
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${AREA_COLOR[k]} 55%, transparent), ${AREA_COLOR[k]})` }}
                        initial={{ width: 0 }}
                        animate={inView ? { width: `${SAMPLE[k]}%` } : undefined}
                        transition={{ delay: 0.4 + i * 0.08, duration: 1.1, ease: EASE }}
                      />
                    </div>
                  </div>
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      </TiltCard>
    </div>
  )
}

const TIMELINE_ICONS = [PClock, PStorefront, PLightning, PTrendUp, PCalendarCheck]

/** What an owner gets, and when: concrete things done, not promised sales numbers. */
function GrowthTimeline() {
  const { t, tl } = useT()
  const steps = tl<{ when: string; t: string; b: string }[]>('landing.timeline')
  const from = SAMPLE_PROJECTION[0]
  const to = SAMPLE_PROJECTION[SAMPLE_PROJECTION.length - 1]
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <SectionHead label={t('landing.timelineLabel')} title={t('landing.timelineTitle')} sub={t('landing.timelineSub')} accentWords={2} />
      <Stagger className="relative mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" gap={0.08}>
        {steps.map((s, i) => {
          const Icon = TIMELINE_ICONS[i]
          return (
            <StaggerItem key={s.when}>
              <div className={cn('relative flex h-full flex-col rounded-card border bg-surface p-5', i === 2 ? 'border-primary/40 shadow-pop' : 'border-line')}>
                <span className={cn('self-start rounded-full px-3 py-1 text-xs font-bold', i === 2 ? 'bg-primary text-white' : 'bg-primary-soft text-primary')}>{s.when}</span>
                <IconTile icon={Icon} tone={i === 2 ? 'brand' : 'leaf'} size="md" className="mt-4" />
                <h3 className="mt-3 text-lg leading-snug">{s.t}</h3>
                <p className="mt-1.5 text-[14.5px] text-muted">{s.b.replace('{{from}}', String(from)).replace('{{to}}', String(to))}</p>
              </div>
            </StaggerItem>
          )
        })}
      </Stagger>
      <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-subtle">{t('landing.timelineNote')}</p>
    </section>
  )
}

interface StoryRow {
  name: string; business: string; city: string; photo: string; quote: Tr
  result_label: Tr; result_before: string; result_after: string; result_period: Tr
}

function Avatar({ s, size }: { s: StoryRow; size: string }) {
  return s.photo
    ? <img src={s.photo} alt={s.name} loading="lazy" className={cn('shrink-0 rounded-full object-cover', size)} />
    : <span className={cn('grid shrink-0 place-items-center rounded-full bg-brand font-display font-bold text-white', size)}>{s.name.charAt(0)}</span>
}

/** Real owners and the founder, added in the admin with consent. Nothing shows until they exist. */
function RealVoices() {
  const { t, pick } = useT()
  const { data } = useQuery({ queryKey: ['stories'], queryFn: () => api.get<{ founder: StoryRow | null; stories: StoryRow[] }>('stories'), staleTime: 5 * 60_000 })
  if (!data || (!data.founder && !data.stories.length)) return null
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      {data.stories.length > 0 && (
        <>
          <SectionHead label={t('landing.storiesLabel')} title={t('landing.storiesTitle')} sub={t('landing.storiesSub')} accentWords={2} />
          <Stagger className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3" gap={0.08}>
            {data.stories.map((s) => (
              <StaggerItem key={s.name}>
                <figure className="flex h-full flex-col rounded-card border border-line bg-surface p-6 shadow-card">
                  {s.result_after && (
                    <div className="rounded-2xl bg-success-soft p-4">
                      <p className="font-display text-3xl font-extrabold text-success">
                        {s.result_before && <span className="text-xl text-success/70">{s.result_before} → </span>}{s.result_after}
                      </p>
                      <p className="text-sm font-semibold text-fg">{pick(s.result_label)}</p>
                      {pick(s.result_period) && <p className="text-xs text-muted">{pick(s.result_period)}</p>}
                    </div>
                  )}
                  <blockquote className="mt-4 flex-1 text-[15.5px] leading-relaxed text-fg">“{pick(s.quote)}”</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <Avatar s={s} size="h-11 w-11 text-base" />
                    <div className="min-w-0">
                      <p className="font-bold text-fg">{s.name}</p>
                      <p className="truncate text-sm text-muted">{[s.business, s.city].filter(Boolean).join(' · ')}</p>
                    </div>
                  </figcaption>
                </figure>
              </StaggerItem>
            ))}
          </Stagger>
        </>
      )}
      {data.founder && (
        <Reveal className={cn('mx-auto max-w-3xl', data.stories.length > 0 && 'mt-16')}>
          <figure className="relative overflow-hidden rounded-[32px] border border-line bg-surface p-7 text-center shadow-pop sm:p-10">
            <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
            <p className="label-mono relative text-primary">{t('landing.founderLabel')}</p>
            <blockquote className="relative mt-4 font-display text-[1.35rem] leading-snug text-fg text-balance sm:text-2xl">“{pick(data.founder.quote)}”</blockquote>
            <figcaption className="relative mt-6 flex items-center justify-center gap-3">
              <Avatar s={data.founder} size="h-12 w-12 text-lg" />
              <div className="text-left">
                <p className="font-bold text-fg">{data.founder.name}</p>
                <p className="text-sm text-muted">{data.founder.business}</p>
              </div>
            </figcaption>
          </figure>
        </Reveal>
      )}
    </section>
  )
}

const STAT_ICONS = [PClock, PSquaresFour, PTranslate, PWallet]
const STAT_COLORS = ['var(--a-online)', 'var(--a-ai)', 'var(--a-social)', 'var(--a-followup)']

/** Four facts in a ruled strip: number counts up, unit set small, a growth line draws underneath. */
function StatStrip() {
  const { tl } = useT()
  return (
    <section className="relative z-[1] border-y border-line bg-surface/50 backdrop-blur-sm">
      <div className="mx-auto grid max-w-6xl grid-cols-2 lg:grid-cols-4">
        {tl<{ v: string; l: string }[]>('ds.stats').map((st, i) => {
          const m = st.v.match(/^(\D*?)(\d+)\s*(.*)$/)
          const Icon = STAT_ICONS[i]
          return (
            <Reveal
              key={st.l}
              delay={i * 0.06}
              className={cn('group px-5 py-7 transition-colors duration-300 hover:bg-surface/70 sm:px-8 sm:py-9', i % 2 === 1 && 'border-l border-line', i >= 2 && 'border-t border-line lg:border-t-0', i === 2 && 'lg:border-l')}
            >
              <IconTile icon={Icon} color={STAT_COLORS[i]} size="md" className="mb-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
              <p className="flex items-baseline font-display text-[38px] font-semibold leading-none tracking-[-0.04em] text-fg tabular sm:text-[46px]">
                {m ? (
                  <>
                    {m[1]}<CountUp to={Number(m[2])} delay={i * 0.08} />
                    {m[3] && <span className="ml-1.5 text-[0.45em] font-medium tracking-normal text-muted">{m[3]}</span>}
                  </>
                ) : st.v}
              </p>
              <motion.div
                className="mt-4 h-[3px] rounded-full bg-brand"
                initial={{ width: 0 }}
                whileInView={{ width: 56 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.1, duration: 0.9, ease: EASE }}
              />
              <p className="mt-3 text-[14px] text-muted">{st.l}</p>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}

function ReportPreview() {
  const { t } = useT()
  const sample = { online_presence: 40, social_media: 50, customer_followup: 35, offers_promotions: 55, repeat_business: 65, ai_usage: 20 } as const
  return (
    <div className="relative">
      <div className="absolute -inset-10 rounded-[48px] bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
      <Card className="relative overflow-hidden p-5 shadow-pop sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="label-mono text-subtle">{t('ds.reportName')} · GR-0042</p>
            <h3 className="mt-1 text-xl">Priya Boutique</h3>
          </div>
          <Badge tone="leaf"><BadgeCheck className="h-3.5 w-3.5" /> {t('ds.reportComplete')}</Badge>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <StatTile tone="brand" icon={<PTrendUp weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.statScore')} value="43" />
          <StatTile tone="accent" icon={<PClock weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.statTime')} value="5m" />
          <StatTile tone="leaf" icon={<PListChecks weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.statActions')} value="3" />
        </div>
        <div className="mt-4 rounded-tile border border-line bg-surface-2 p-4">
          <p className="text-sm font-semibold text-fg">{t('ds.areaOverview')}</p>
          <div className="mt-3 grid grid-cols-3 gap-y-4 sm:grid-cols-6">
            {AREA_KEYS.map((k, i) => (
              <div key={k} className="flex flex-col items-center gap-1.5">
                <AreaDonut area={k} value={sample[k]} size={50} delay={i * 90} />
                <span className="line-clamp-1 text-center text-[11px] font-medium text-muted">{t(`areas.${k}`)}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}

function Faq() {
  const { tl } = useT()
  const items = tl<{ q: string; a: string }[]>('landing.faq')
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((it, i) => (
        <details key={it.q} className="group [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-18 cursor-pointer list-none items-center gap-5 py-5 text-left">
            <span className="label-mono w-6 shrink-0 text-subtle">{String(i + 1).padStart(2, '0')}</span>
            <span className="flex-1 text-[17px] font-semibold text-fg sm:text-lg">{it.q}</span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line transition-transform duration-300 group-open:rotate-45">
              <span className="text-xl leading-none text-muted">+</span>
            </span>
          </summary>
          <p className="pb-6 pl-11 pr-14 text-muted">{it.a}</p>
        </details>
      ))}
    </div>
  )
}

function SectionHead({ n, label, title, sub, accentWords = 1, className, align = 'center' }: {
  n?: number; label: string; title: string; sub?: string; accentWords?: number; className?: string; align?: 'center' | 'left'
}) {
  return (
    <Reveal className={cn(align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl', className)}>
      <SectionLabel n={n}>{label}</SectionLabel>
      <h2 className="mt-4 text-[2.2rem] leading-[1.04] tracking-[-0.04em] text-balance sm:text-[3.4rem]"><AccentText text={title} n={accentWords} /></h2>
      {sub && <p className={cn('mt-5 text-lg text-muted text-pretty', align === 'center' && 'mx-auto max-w-xl')}>{sub}</p>}
    </Reveal>
  )
}

export default function Landing() {
  const { t, tl } = useT()
  const cta = useCta()
  const how = tl<{ t: string; b: string }[]>('landing.how')
  const why = tl<{ t: string; b: string }[]>('landing.why')
  const howIcons = [PBookOpenText, PLightning, PCalendarCheck, PTrendUp]
  const whyIcons = [PStorefront, PShieldCheck, PTranslate, PHandHeart]

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-bg">
      <FloatingNav cta={cta} />
      <Hero cta={cta} />
      <RealVoices />
      <StatStrip />

      {/* 01 — Six areas, one 3D object each */}
      <section id="areas" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:py-32">
        <SectionHead n={1} label={t('ds.areasEyebrow')} title={t('ds.areasTitle')} sub={t('ds.areasSub')} accentWords={2} />
        <Stagger className="mt-14 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {AREA_KEYS.map((k, i) => (
            <StaggerItem key={k}>
              <div className="group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface p-4 shadow-card transition-[border-color,box-shadow] duration-300 hover:border-line-strong hover:shadow-pop sm:p-6 dark:bg-surface/70 dark:shadow-none">
                <div className="absolute -right-12 -top-12 hidden h-44 w-44 rounded-full opacity-20 blur-3xl transition-opacity duration-500 group-hover:opacity-45 dark:block" style={{ background: AREA_COLOR[k] }} aria-hidden />
                <div className="relative flex items-start justify-between">
                  <AreaIcon area={k} size="lg" />
                  <span className="font-display text-2xl font-medium text-subtle tabular sm:text-3xl">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="relative mt-8 text-[17px] leading-tight sm:mt-12 sm:text-[22px]">{t(`areas.${k}`)}</h3>
                <p className="relative mt-1.5 text-[13px] text-muted sm:text-[15px]">{t(`ds.areaInfo.${k}`)}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* 02 — How it works */}
      <section id="how" className="relative scroll-mt-24 overflow-hidden border-y border-line bg-surface/40 py-20 sm:py-32">
        <div className="mx-auto max-w-6xl px-4">
          <SectionHead n={2} label={t('landing.navHow')} title={t('landing.howTitle')} accentWords={2} />
          <Stagger className="mt-14 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4" gap={0.1}>
            {how.map((s, i) => {
              const Icon = howIcons[i]
              return (
                <StaggerItem key={s.t}>
                  <div className="relative flex h-full min-h-64 flex-col rounded-card border border-line bg-surface p-6 sm:p-7">
                    <IconTile icon={Icon} variant="ink" size="lg" />
                    <h3 className="mt-6 text-[22px]">{s.t}</h3>
                    <p className="mt-2 text-muted">{s.b}</p>
                    <span className="mt-auto self-end pt-6 font-display text-5xl font-medium leading-none tracking-[-0.04em] text-line-strong tabular">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                </StaggerItem>
              )
            })}
          </Stagger>
        </div>
      </section>

      {/* The sample report, then what an owner gets and when */}
      <Showcase />
      <GrowthTimeline />

      {/* 03 — The report */}
      <section id="report" className="mx-auto grid max-w-6xl scroll-mt-24 items-center gap-14 px-4 py-20 sm:py-32 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <SectionHead n={3} label={t('ds.reportName')} title={t('ds.reportShow')} accentWords={3} align="left" />
          <Reveal delay={0.1} className="mt-6 space-y-3">
            <p className="text-lg text-muted">{t('landing.previewBody')}</p>
            <div className="flex items-start gap-3 rounded-tile border border-warning/30 bg-warning-soft p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div>
                <p className="font-semibold text-fg">{t('results.avoidTitle')}</p>
                <p className="mt-0.5 text-sm text-muted">{t('results.avoidBody')}</p>
              </div>
            </div>
            <ButtonLink to={cta.to} variant="contrast" size="lg" className="mt-3">{t('landing.finalCta')} <ArrowRight className="h-4 w-4" /></ButtonLink>
          </Reveal>
        </div>
        <Reveal delay={0.1}><ReportPreview /></Reveal>
      </section>

      {/* 04 — Why */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:pb-32">
        <SectionHead n={4} label={t('brand.tagline')} title={t('landing.whyTitle')} accentWords={2} />
        <Stagger className="mt-14 grid gap-3 sm:grid-cols-2 sm:gap-4">
          {why.map((w, i) => {
            const Icon = whyIcons[i]
            return (
              <StaggerItem key={w.t}>
                <div className="flex h-full gap-5 rounded-card border border-line bg-surface p-6 sm:p-7">
                  <IconTile icon={Icon} tone="brand" size="lg" />
                  <div>
                    <h3 className="text-lg sm:text-xl">{w.t}</h3>
                    <p className="mt-1.5 text-muted">{w.b}</p>
                  </div>
                </div>
              </StaggerItem>
            )
          })}
        </Stagger>
      </section>

      {/* Price: always dark, like a spotlight */}
      <section className="px-3 sm:px-4">
        <Reveal className="grain relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[#07060c] px-6 py-16 text-center text-white sm:px-12 sm:py-20">
          <div className="absolute -bottom-32 left-1/2 h-80 w-[80%] -translate-x-1/2 rounded-full bg-[#6d4bff]/55 blur-[100px]" aria-hidden />
          <div className="absolute -bottom-20 right-[10%] h-56 w-56 rounded-full bg-[#ff7a3d]/40 blur-[90px]" aria-hidden />
          <p className="label-mono relative text-white/55">[ {t('landing.priceFrom')} ₹149 ]</p>
          <h2 className="relative mx-auto mt-4 max-w-2xl text-[2.2rem] leading-[1.04] tracking-[-0.04em] text-white sm:text-[3.4rem]"><AccentText text={t('landing.priceTitle')} n={2} /></h2>
          <p className="relative mx-auto mt-5 max-w-xl text-lg text-white/70">{t('landing.priceBody')}</p>
          <ButtonLink to={cta.to} size="xl" className="relative mt-9 bg-white text-[#07060c] shadow-[0_18px_40px_-14px_rgb(255_255_255/0.45)] hover:bg-white/90">
            {t('landing.priceCta')} <ArrowRight className="h-5 w-5" />
          </ButtonLink>
        </Reveal>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-20 sm:py-32">
        <SectionHead n={5} label={t('landing.navFaq')} title={t('landing.faqTitle')} className="mb-12" />
        <Reveal><Faq /></Reveal>
      </section>

      <section className="aurora relative overflow-hidden px-4 pb-10 pt-16 text-center">
        <Reveal className="relative z-[1]">
          <h2 className="mx-auto max-w-3xl text-[2.2rem] leading-[1.04] tracking-[-0.04em] text-balance sm:text-[3.6rem]"><AccentText text={t('landing.finalTitle')} n={2} /></h2>
          <ButtonLink to={cta.to} variant="contrast" size="xl" className="mt-9">
            {t('landing.finalCta')} <ArrowRight className="h-5 w-5" />
          </ButtonLink>
          <TrustLine className="mt-5" />
        </Reveal>
        {/* Giant wordmark, fading into the page */}
        <p
          aria-hidden
          className="pointer-events-none relative z-[1] mt-[calc(4rem-0.18em)] select-none pt-[0.18em] font-display text-[23vw] font-bold leading-[0.8] tracking-[-0.06em] text-transparent [background-clip:text] [-webkit-background-clip:text] bg-[linear-gradient(to_bottom,var(--line-strong),transparent_85%)] lg:text-[17rem]"
        >
          InGage
        </p>
      </section>

      <footer className="border-t border-line px-4 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-muted sm:flex-row">
          <Logo />
          <p className="label-mono text-subtle">{t('landing.footerMade')}</p>
          <div className="flex gap-5 font-medium">
            <Link to="/terms" className="hover:text-fg">{t('landing.footerTerms')}</Link>
            <Link to="/privacy" className="hover:text-fg">{t('landing.footerPrivacy')}</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
