import { AnimatePresence, motion, useInView } from 'motion/react'
import { ArrowRight, ArrowUpRight, Check, Menu, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LanguageSwitcher, Logo, LogoMark, ThemeToggle } from '@/components/brand'
import { GrowthBackdrop } from '@/components/growth-backdrop'
import { AiTeam, CustomerJourney, FeatureGrid, ProductTour } from '@/components/landing-tour'
import { EASE } from '@/components/layout'
import { Reveal, Stagger, StaggerItem } from '@/components/motion'
import { ButtonLink, buttonStyles } from '@/components/ui/button'
import { AccentText, SectionLabel } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useMe, useSite } from '@/lib/queries'
import type { Tr } from '@/lib/types'
import { cn, jumpTo } from '@/lib/utils'
import {
  ChatCircleDots as PChat, Coffee as PCoffee, Diamond as PDiamond, Dress as PDress, FacebookLogo as PFacebook, InstagramLogo as PInstagram, Scissors as PScissors, Sparkle as PSparkle, Storefront as PStorefront, TShirt as PTShirt, WhatsappLogo as PWhatsapp, Camera as PCamera,
} from '@phosphor-icons/react'

/* v2 landing, explained the way designs.ai and AiSensy explain theirs: the hero's line-to-ad demo, a product tour with a
   screen for each part (components/landing-tour.tsx), the four steps, the AI team, the customer's journey from the ad to a
   counted sale, everything included, plans and FAQ. Ads run on the owner's own Meta ad account, with their approval. */

function useCta() {
  const { data: me } = useMe()
  if (me?.interview_completed) return { to: '/app', loggedIn: true }
  if (me) return { to: '/describe', loggedIn: true }
  // Guests start by describing their business; the phone number comes after they see their first ad.
  return { to: '/describe', loggedIn: false }
}

const TYPES = [
  { icon: PDress, color: 'var(--a-social)' },
  { icon: PCoffee, color: 'var(--a-offers)' },
  { icon: PScissors, color: 'var(--a-ai)' },
  { icon: PCamera, color: 'var(--a-online)' },
  { icon: PStorefront, color: 'var(--a-followup)' },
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
  const links = [['#tour', 'lp.nav.tour'], ['#how', 'lp.nav.how'], ['#team', 'lp.nav.team'], ['#plans', 'site.nav.plans'], ['#faq', 'landing.navFaq']]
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
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-line bg-surface text-fg lg:hidden"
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

const AUDIENCE = [
  { icon: PStorefront, color: 'var(--a-social)' },
  { icon: PDress, color: 'var(--a-repeat)' },
  { icon: PScissors, color: 'var(--a-ai)' },
  { icon: PDiamond, color: 'var(--a-offers)' },
  { icon: PTShirt, color: 'var(--a-online)' },
]

/** Glass badge: "AI marketing for" and a chip that cycles through business types. */
function OpenFor() {
  const { t, tl } = useT()
  const names = tl<string[]>('lp.audience')
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % names.length), 2400)
    return () => clearInterval(id)
  }, [names.length])
  const { icon: Icon, color } = AUDIENCE[i % AUDIENCE.length]
  return (
    <span className="badge-glass relative inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-[22px] py-1.5 pl-3.5 pr-1.5 text-[14px] font-medium text-muted">
      <span className="logo-live shrink-0" aria-hidden><LogoMark animated className="h-5 w-5" /></span>
      <span>{t('lp.badge')}</span>
      <motion.span layout transition={{ layout: { duration: 0.45, ease: EASE } }}
        className="relative inline-flex h-8 items-center overflow-hidden rounded-full border border-line bg-surface px-3 shadow-card" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={i} initial={{ y: '120%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-120%', opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }} className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-fg">
            <Icon weight="fill" className="h-4 w-4 shrink-0" style={{ color }} aria-hidden />{names[i]}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </span>
  )
}

function TrustLine({ className }: { className?: string }) {
  const { t } = useT()
  return (
    <ul className={cn('flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[14px] font-medium text-muted', className)}>
      {t('landing.ctaNote').split('·').map((x) => x.trim()).filter(Boolean).map((x) => (
        <li key={x} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-success" strokeWidth={2.4} aria-hidden /> {x}</li>
      ))}
    </ul>
  )
}

/** The hero's live picture: a line being typed, then the ad it becomes. Loops gently; still for reduced motion. */
function OneLineDemo() {
  const { t, tl } = useT()
  const lines = tl<string[]>('lp.demoLines')
  const ads = tl<{ h: string; p: string; shop: string }[]>('lp.demoAds')
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: '-40px' })
  const [k, setK] = useState(0)
  const [typed, setTyped] = useState(0)
  const line = lines[k % lines.length]
  const ad = ads[k % ads.length]
  const done = typed >= line.length
  useEffect(() => {
    if (!inView) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setTyped(line.length)
      return
    }
    const id = done
      ? setTimeout(() => { setTyped(0); setK((n) => n + 1) }, 3600)
      : setTimeout(() => setTyped((n) => n + 1), 38)
    return () => clearTimeout(id)
  }, [inView, typed, done, line.length])

  return (
    <div ref={ref} className="relative mx-auto grid w-full max-w-4xl gap-4 text-left md:grid-cols-[1fr_1.05fr] md:items-center">
      <div className="rounded-[26px] border border-line bg-surface p-5 shadow-pop">
        <p className="text-[13px] font-semibold text-muted">{t('lp.demoLabel')}</p>
        <p className="mt-2 min-h-[3.4em] font-display text-[22px] font-semibold leading-snug text-fg">
          {line.slice(0, typed)}<span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse bg-primary" aria-hidden />
        </p>
        <div className="mt-4 flex justify-end">
          <span className={cn('inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors duration-300', done ? 'bg-primary text-white' : 'bg-surface-2 text-muted')}>
            <PSparkle weight="fill" className="h-4 w-4" />{t('lp.demoButton')}
          </span>
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={k} initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={done ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0.35, y: 8, scale: 0.98 }}
          exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.45, ease: EASE }}
          className="overflow-hidden rounded-[26px] border border-line bg-white text-[#1c1e21] shadow-pop">
          <div className="flex items-center gap-2.5 px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-tr from-[#F9CE34] via-[#EE2A7B] to-[#6228D7] p-[2px]">
              <span className="grid h-full w-full place-items-center rounded-full bg-[#e4e6eb] text-sm font-bold">{ad.shop.slice(0, 1)}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{ad.shop.toLowerCase().replace(/\s+/g, '')}</p>
              <p className="text-[12px] text-[#65676b]">{t('v2.ad.sponsored')}</p>
            </div>
            <PInstagram weight="fill" className="h-5 w-5 text-[#DD2A7B]" />
          </div>
          <div className="relative grid aspect-[16/10] place-items-center overflow-hidden bg-gradient-to-br from-[#5B3FD6] via-[#8B5CF6] to-[#E8457A] px-6 text-center">
            <PSparkle weight="fill" className="absolute right-4 top-4 h-6 w-6 text-white/70" aria-hidden />
            <p className="font-display text-[26px] font-extrabold leading-tight text-white text-balance">{ad.h}</p>
          </div>
          <div className="flex items-center gap-3 bg-[#f0f2f5] px-4 py-3">
            <p className="min-w-0 flex-1 truncate text-[14px] font-semibold">{ad.h}</p>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#25D366] px-3 py-2 text-[13px] font-semibold text-white">
              <PWhatsapp weight="fill" className="h-4 w-4" />{t('v2.ad.sendMessage')}
            </span>
          </div>
          <p className="px-4 py-3 text-[14px] leading-snug"><span className="font-semibold">{ad.shop.toLowerCase().replace(/\s+/g, '')}</span> {ad.p}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/**
 * The headline's second line, in the same ink as the first: only "WhatsApp" (and its logo) takes WhatsApp green,
 * so there is one accent colour. The logo sits on the text baseline like a letter.
 */
function WhatsAppLine({ text, oneLine }: { text: string; oneLine: boolean }) {
  const i = text.indexOf('WhatsApp')
  const before = i >= 0 ? text.slice(0, i) : text
  const after = i >= 0 ? text.slice(i + 'WhatsApp'.length) : ''
  const dot = after.trim() === '.'
  return (
    <span className={cn('mt-1 block text-balance', oneLine && 'lg:whitespace-nowrap')}>
      {before}
      {i >= 0 && (
        <span className="whitespace-nowrap text-[#1DAA61]">
          <PWhatsapp weight="fill" className="mr-[0.08em] inline-block h-[0.82em] w-[0.82em] align-[-0.1em] text-[#25D366]" aria-hidden />WhatsApp{dot && '.'}
        </span>
      )}
      {!dot && after}
    </span>
  )
}

function Hero({ cta }: { cta: ReturnType<typeof useCta> }) {
  const { t, lang } = useT()
  // English fits on exactly two lines; Tamil and Hindi words are longer, so they wrap and run a little smaller.
  const en = lang === 'en'
  return (
    <section className="relative overflow-hidden">
      <GrowthBackdrop />
      <div className="relative z-[1] mx-auto flex w-full max-w-5xl flex-col items-center px-4 pb-14 pt-24 text-center sm:pt-28">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="inline-flex max-w-[calc(100%-24px)]">
          <OpenFor />
        </motion.div>
        {/* Two lines: the promise, then "WhatsApp" in its own green with its logo. */}
        <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.08, ease: EASE }}
          className={cn('mx-auto mt-6 w-full max-w-5xl text-center leading-[1.1] tracking-[-0.035em] text-fg sm:mt-7',
            en ? 'text-[2.25rem] sm:text-[2.9rem] lg:text-[3.5rem]' : 'text-[2rem] leading-[1.2] sm:text-[2.6rem] lg:text-[3.1rem]')}>
          <span className={cn('block text-balance', en && 'lg:whitespace-nowrap')}>{t('lp.heroA')}</span>
          <WhatsAppLine text={t('lp.heroB')} oneLine={en} />
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.18, ease: EASE }}
          className="mx-auto mt-5 max-w-2xl text-[16.5px] leading-relaxed text-muted sm:text-lg">
          {t('lp.heroSub')}
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.28, ease: EASE }}
          className="mt-8 flex w-[calc(100%-24px)] max-w-sm flex-col items-center gap-2 p-1.5 sm:w-auto sm:max-w-none sm:flex-row">
          <ButtonLink to={cta.to} size="xl" className="group w-full sm:w-auto">
            {t('landing.cta')} <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </ButtonLink>
          <a href="#tour" onClick={(e) => jumpTo(e, 'tour')} className={cn(buttonStyles({ variant: 'glass', size: 'xl' }), 'hidden sm:inline-flex')}>{t('ds.seeHow')}</a>
        </motion.div>
        <TrustLine className="mt-5" />
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.4, ease: EASE }} className="mt-12 w-full">
          <OneLineDemo />
        </motion.div>
      </div>
      <HeroMarquee />
    </section>
  )
}

function HeroMarquee() {
  const { t, tl } = useT()
  const names = tl<string[]>('lp.audience')
  const row = names.map((name, i) => ({ ...TYPES[i % TYPES.length], name }))
  return (
    <div className="relative z-[1] pb-7 sm:pb-10" aria-label={t('ds.builtFor')}>
      <p className="mb-4 text-center text-[12px] font-semibold uppercase tracking-[0.16em] text-subtle">{t('ds.builtFor')}</p>
      <div className="relative overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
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

/* ---------- Shared ---------- */

function SectionHead({ n, label, title, sub, accentWords = 1, className, align = 'center' }: {
  n?: number; label?: string; title: string; sub?: string; accentWords?: number; className?: string; align?: 'center' | 'left'
}) {
  return (
    <Reveal className={cn(align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl', className)}>
      {label && <SectionLabel n={n}>{label}</SectionLabel>}
      <h2 className={cn(label && 'mt-4', 'text-[2.2rem] leading-[1.04] tracking-[-0.04em] text-balance sm:text-[3.4rem]')}><AccentText text={title} n={accentWords} /></h2>
      {sub && <p className={cn('mt-5 text-lg text-muted text-pretty', align === 'center' && 'mx-auto max-w-xl')}>{sub}</p>}
    </Reveal>
  )
}

/* ---------- How it works: one line -> WhatsApp lead ---------- */

function StepVisual({ i }: { i: number }) {
  const { t, tl } = useT()
  const chat = tl<string[]>('lp.chat')
  if (i === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <p className="text-xs font-semibold text-muted">{t('lp.demoLabel')}</p>
        <p className="mt-1 font-semibold text-fg">{tl<string[]>('lp.demoLines')[0]}</p>
        <span className="mt-3 ml-auto flex w-max items-center gap-1 rounded-full bg-contrast px-3 py-1.5 text-xs font-bold text-contrast-fg"><PSparkle weight="fill" className="h-3.5 w-3.5" />{t('lp.demoButton')}</span>
      </div>
    )
  }
  if (i === 1) {
    const ad = tl<{ h: string }[]>('lp.demoAds')[0]
    return (
      <div className="flex overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="grid w-2/5 place-items-center bg-gradient-to-br from-[#5B3FD6] to-[#E8457A] p-3 text-center font-display text-sm font-extrabold leading-tight text-white">{ad.h}</div>
        <div className="flex-1 space-y-2 p-3">
          <span className="block h-2.5 w-4/5 rounded-full bg-surface-2" /><span className="block h-2.5 w-3/5 rounded-full bg-surface-2" />
          <span className="inline-flex items-center gap-1 rounded-md bg-[#25D366] px-2 py-1 text-[11px] font-bold text-white"><PWhatsapp weight="fill" className="h-3 w-3" />{t('v2.ad.sendMessage')}</span>
        </div>
      </div>
    )
  }
  if (i === 2) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="grid grid-cols-8 gap-1.5" aria-hidden>
          {Array.from({ length: 24 }, (_, n) => <span key={n} className={cn('aspect-square rounded-full', [1, 4, 7, 10, 11, 13, 17, 20, 22].includes(n) ? 'bg-success' : 'bg-surface-2')} />)}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-fg"><PInstagram weight="fill" className="h-3.5 w-3.5 text-[#DD2A7B]" />Instagram</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-fg"><PFacebook weight="fill" className="h-3.5 w-3.5 text-[#1877F2]" />Facebook</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-contrast px-2.5 py-1 text-contrast-fg"><span className="h-1.5 w-1.5 rounded-full bg-success" />{t('lp.live')}</span>
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-[#efeae2] p-4 shadow-card dark:bg-surface-2">
      <p className="w-max max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-1.5 text-[13px] text-[#111] shadow-sm">{chat[0]}</p>
      <p className="ml-auto w-max max-w-[85%] rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-1.5 text-[13px] text-[#111] shadow-sm">{chat[1]}</p>
      <p className="w-max max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-1.5 text-[13px] text-[#111] shadow-sm">{chat[2]}</p>
    </div>
  )
}

function HowItWorks() {
  const { t, tl } = useT()
  const steps = tl<{ t: string; b: string }[]>('lp.steps')
  return (
    <section id="how" className="relative scroll-mt-24 border-y border-line bg-surface/40 py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-4">
        <SectionHead n={2} label={t('lp.nav.how')} title={t('lp.howTitle')} sub={t('lp.howSub')} accentWords={3} />
        <ol className="relative mt-14 space-y-6">
          <span aria-hidden className="absolute bottom-10 left-[27px] top-10 w-1 rounded-full bg-gradient-to-b from-primary via-[#8B5CF6] to-[#25D366] sm:left-[31px]" />
          {steps.map((s, i) => (
            <Reveal key={s.t} delay={i * 0.06}>
              <li className="relative grid gap-4 sm:grid-cols-[1fr_minmax(0,300px)] sm:items-center sm:gap-8">
                <div className="flex items-start gap-4">
                  <span className={cn('relative z-[1] grid h-14 w-14 shrink-0 place-items-center rounded-full font-display text-2xl font-extrabold ring-[6px] ring-bg sm:h-16 sm:w-16',
                    i === 3 ? 'bg-[#25D366] text-white' : 'bg-contrast text-contrast-fg')}>
                    {i === 3 ? <PChat weight="fill" className="h-7 w-7" /> : i + 1}
                  </span>
                  <div className="pt-1.5">
                    <h3 className="text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-fg sm:text-[26px]">{s.t}</h3>
                    <p className="mt-1 text-[16px] text-muted">{s.b}</p>
                  </div>
                </div>
                <div className="pl-[72px] sm:pl-0"><StepVisual i={i} /></div>
              </li>
            </Reveal>
          ))}
        </ol>
        <Reveal className="mt-10">
          <p className="mx-auto max-w-2xl rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted">{t('lp.honest')}</p>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------- Plans, voices, FAQ ---------- */

function PlansSection({ cta }: { cta: ReturnType<typeof useCta> }) {
  const { t, pick, pickList } = useT()
  const { data } = useSite()
  return (
    <section id="plans" className="scroll-mt-24 px-3 py-16 sm:px-4 sm:py-20">
      <Reveal className="grain relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[#07060c] px-5 py-14 text-white sm:px-12 sm:py-20">
        <div className="absolute -bottom-32 left-1/2 h-80 w-[80%] -translate-x-1/2 rounded-full bg-[#6d4bff]/55 blur-[100px]" aria-hidden />
        <div className="relative text-center">
          <p className="label-mono text-white/55">[ {t('site.nav.plans')} ]</p>
          <h2 className="mx-auto mt-4 max-w-2xl text-[2.1rem] leading-[1.05] tracking-[-0.04em] text-white sm:text-[3.2rem]"><AccentText text={t('site.plansTitle', { n: data?.trial_days ?? 7 })} n={2} /></h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">{t('site.plansSub')}</p>
        </div>
        <div className="relative mt-10 grid gap-4 lg:grid-cols-3">
          <div className="rounded-3xl bg-gradient-to-br from-[#1F9D55] to-[#0E9384] p-6 text-left">
            <p className="font-display text-6xl font-extrabold leading-none">{data?.trial_days ?? 7}</p>
            <p className="mt-1 font-display text-2xl font-extrabold uppercase">{t('site.daysFree')}</p>
            <p className="mt-3 text-white/85">{t('site.trialBody')}</p>
            <ButtonLink to={cta.to} size="lg" className="mt-5 bg-white text-[#0b3d2a] hover:bg-white/90">{t('landing.cta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
          </div>
          {(data?.plans ?? []).map((p) => (
            <div key={p.code} className="rounded-3xl border border-white/15 bg-white/[0.06] p-6 text-left">
              <div className="flex items-start justify-between gap-2">
                <p className="text-lg font-bold">{pick(p.name)}</p>
                {p.badge && <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">{pick(p.badge)}</span>}
              </div>
              <p className="mt-2 font-display text-4xl font-extrabold">
                ₹{p.price_inr.toLocaleString('en-IN')}<span className="text-base font-semibold text-white/60">{p.billing === 'monthly' ? t('plans.perMonthShort') : p.billing === 'yearly' ? t('plans.perYearShort') : ''}</span>
              </p>
              <ul className="mt-4 space-y-2">
                {pickList(p.features).slice(0, 6).map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-white/80"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#7CF0B4]" />{f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="relative mt-6 text-center text-sm text-white/60">{t('lp.adSpendNote')}</p>
      </Reveal>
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

/** Real owners, added in the admin with consent. Nothing shows until they exist. */
function RealVoices() {
  const { t, pick } = useT()
  const { data } = useQuery({ queryKey: ['stories'], queryFn: () => api.get<{ founder: StoryRow | null; stories: StoryRow[] }>('stories'), staleTime: 5 * 60_000 })
  if (!data || !data.stories.length) return null
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <SectionHead label={t('landing.storiesLabel')} title={t('landing.storiesTitle')} sub={t('landing.storiesSub')} accentWords={2} />
      <Stagger className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3" gap={0.08}>
        {data.stories.map((s) => (
          <StaggerItem key={s.name}>
            <figure className="flex h-full flex-col rounded-card border border-line bg-surface p-6 shadow-card">
              {s.result_after && (
                <div className="rounded-2xl bg-success-soft p-4">
                  <p className="font-display text-3xl font-extrabold text-success">{s.result_before && <span className="text-xl text-success/70">{s.result_before} → </span>}{s.result_after}</p>
                  <p className="text-sm font-semibold text-fg">{pick(s.result_label)}</p>
                </div>
              )}
              <blockquote className="mt-4 flex-1 text-[15.5px] leading-relaxed text-fg">“{pick(s.quote)}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <Avatar s={s} size="h-11 w-11 text-base" />
                <div className="min-w-0"><p className="font-bold text-fg">{s.name}</p><p className="truncate text-sm text-muted">{[s.business, s.city].filter(Boolean).join(' · ')}</p></div>
              </figcaption>
            </figure>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}

function Faq() {
  const { tl } = useT()
  const items = tl<{ q: string; a: string }[]>('lp.faq')
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((it, i) => (
        <details key={it.q} className="group [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-18 cursor-pointer list-none items-center gap-5 py-5 text-left">
            <span className="label-mono w-6 shrink-0 text-subtle">{String(i + 1).padStart(2, '0')}</span>
            <span className="flex-1 text-[17px] font-semibold text-fg sm:text-lg">{it.q}</span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line transition-transform duration-300 group-open:rotate-45"><span className="text-xl leading-none text-muted">+</span></span>
          </summary>
          <p className="pb-6 pl-11 pr-14 text-muted">{it.a}</p>
        </details>
      ))}
    </div>
  )
}

function Contact() {
  const { t } = useT()
  const { data } = useSite()
  const s = data?.support
  if (!s?.whatsapp && !s?.email) return null
  return (
    <Reveal className="mt-10 flex flex-wrap items-center justify-center gap-3">
      <p className="w-full text-center font-bold text-fg">{t('site.contactTitle')}</p>
      {s.whatsapp && <a href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: 'whatsapp' })}>WhatsApp</a>}
      {s.email && <a href={`mailto:${s.email}`} className={buttonStyles({ variant: 'secondary' })}>{s.email}</a>}
    </Reveal>
  )
}

export default function Landing() {
  const { t } = useT()
  const cta = useCta()
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-bg">
      <FloatingNav cta={cta} />
      <Hero cta={cta} />
      <ProductTour cta={cta.to} />
      <HowItWorks />
      <AiTeam />
      <CustomerJourney />
      <FeatureGrid />
      <PlansSection cta={cta} />
      <RealVoices />
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-20 sm:py-28">
        <SectionHead n={6} label={t('site.faqLabel')} title={t('landing.faqTitle')} className="mb-12" />
        <Reveal><Faq /></Reveal>
        <Contact />
      </section>
      <section className="aurora relative overflow-hidden px-4 pb-10 pt-16 text-center">
        <Reveal className="relative z-[1]">
          <p className="label-mono text-muted">{t('lp.slogan')}</p>
          <h2 className="mx-auto mt-3 max-w-3xl text-[2.2rem] leading-[1.04] tracking-[-0.04em] text-balance sm:text-[3.6rem]"><AccentText text={t('lp.finalTitle')} n={2} /></h2>
          <ButtonLink to={cta.to} variant="contrast" size="xl" className="mt-9">{t('site.register')} <ArrowRight className="h-5 w-5" /></ButtonLink>
          <TrustLine className="mt-5" />
        </Reveal>
        <p aria-hidden className="pointer-events-none relative z-[1] mt-[calc(4rem-0.18em)] select-none pt-[0.18em] font-display text-[23vw] font-bold leading-[0.8] tracking-[-0.06em] text-transparent [background-clip:text] [-webkit-background-clip:text] bg-[linear-gradient(to_bottom,var(--line-strong),transparent_85%)] lg:text-[17rem]">
          Growth Pilot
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
