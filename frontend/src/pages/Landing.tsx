import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight, BadgeCheck, Cake, ChevronDown, Gem, HeartHandshake, Languages, ListChecks, MessageCircle, Scissors, ShieldCheck,
  ShoppingBag, Sparkles, Store, Target, TrendingUp, Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LanguageSwitcher, Logo } from '@/components/brand'
import { ScoreRing } from '@/components/score'
import { ButtonLink } from '@/components/ui/button'
import { Badge, Card } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useMe } from '@/lib/queries'
import { cn } from '@/lib/utils'

function useCta() {
  const { data: me } = useMe()
  if (me?.interview_completed) return { to: '/app', loggedIn: true }
  if (me) return { to: '/interview', loggedIn: true }
  return { to: '/start', loggedIn: false }
}

function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % words.length), 2200)
    return () => clearInterval(id)
  }, [words.length])
  return (
    <span className="relative inline-grid align-bottom">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={words[i]}
          initial={{ y: '45%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-45%', opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
          className="bg-gradient-to-r from-brand-600 to-leaf-600 bg-clip-text text-transparent"
        >
          {words[i]}.
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

const TYPES = [
  { icon: Gem, key: 'boutique', open: true },
  { icon: Cake, key: 'cafe', open: false },
  { icon: Scissors, key: 'salon', open: false },
  { icon: ShoppingBag, key: 'home', open: false },
  { icon: Store, key: 'retail', open: false },
]

function ProductPreview() {
  const { t } = useT()
  const areas = [
    ['online_presence', 40], ['social_media', 50], ['customer_followup', 40], ['repeat_business', 65],
  ] as const
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-6 -z-10 rounded-[40px] bg-gradient-to-br from-leaf-100/70 via-white to-brand-100/70 blur-2xl" aria-hidden />
      <Card className="p-5 shadow-pop">
        <div className="flex items-center gap-4">
          <ScoreRing value={43} size={104} stroke={10} label={t('results.outOf')} />
          <div>
            <p className="text-sm font-semibold text-muted">{t('results.scoreTitle')}</p>
            <span className="mt-1.5 inline-flex rounded-full bg-leaf-50 px-3 py-1 text-sm font-bold text-leaf-700">{t('scoreLabel.getting_traction')}</span>
          </div>
        </div>
        <ul className="mt-5 space-y-3">
          {areas.map(([k, v]) => (
            <li key={k}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium text-ink">{t(`areas.${k}`)}</span><b className="text-ink">{v}</b></div>
              <div className="h-2 rounded-full bg-brand-50"><div className={cn('h-full rounded-full', v >= 60 ? 'bg-leaf-500' : 'bg-brand-600')} style={{ width: `${v}%` }} /></div>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="relative -mt-4 ml-8 mr-[-8px] flex items-start gap-3 border-leaf-200 p-4 shadow-pop sm:ml-14">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-leaf-50 text-leaf-600"><Target className="h-5 w-5" /></span>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-leaf-600">{t('home.todayLabel')}</p>
          <p className="mt-0.5 text-sm font-medium text-ink">{t('landing.previewTip')}</p>
        </div>
      </Card>
    </div>
  )
}

function Faq() {
  const { tl } = useT()
  const items = tl<{ q: string; a: string }[]>('landing.faq')
  return (
    <div className="divide-y divide-line rounded-card border border-line bg-white shadow-card">
      {items.map((it) => (
        <details key={it.q} className="group px-5 py-1 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-left text-[16px] font-semibold text-ink">
            {it.q}
            <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <p className="pb-4 text-muted">{it.a}</p>
        </details>
      ))}
    </div>
  )
}

export default function Landing() {
  const { t, tl } = useT()
  const cta = useCta()
  const how = tl<{ t: string; b: string }[]>('landing.how')
  const why = tl<{ t: string; b: string }[]>('landing.why')
  const howIcons = [ListChecks, TrendingUp, Zap]
  const whyIcons = [Store, ShieldCheck, Languages, HeartHandshake]

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="bg-brand-800 px-4 py-2.5 text-center text-sm font-semibold text-white">
        <Sparkles className="mr-1.5 inline h-4 w-4 text-leaf-200" aria-hidden />
        {t('landing.banner')}
      </div>

      <header className="sticky top-0 z-30 border-b border-line/60 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Logo />
          <nav className="hidden items-center gap-7 text-[15px] font-semibold text-body lg:flex" aria-label="Sections">
            <a href="#how" className="hover:text-brand-600">{t('landing.navHow')}</a>
            <a href="#types" className="hover:text-brand-600">{t('landing.navTypes')}</a>
            <a href="#faq" className="hover:text-brand-600">{t('landing.navFaq')}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher loggedIn={cta.loggedIn} />
            <ButtonLink to={cta.loggedIn ? cta.to : '/start'} variant="secondary" size="sm" className="h-10 px-4">
              {cta.loggedIn ? t('landing.dashboard') : t('landing.login')}
            </ButtonLink>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-glow">
        <div className="bg-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:pt-16 lg:grid-cols-[1.15fr_1fr] lg:pb-24 lg:pt-20">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-brand-700 shadow-card">
              <span className="h-2 w-2 rounded-full bg-leaf-500" /> {t('brand.tagline')}
            </span>
            <h1 className="mt-6 text-[2.15rem] font-extrabold leading-[1.15] tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
              {t('landing.heroBefore')}
              <br />
              {t('landing.heroMiddle')} <RotatingWord words={tl<string[]>('landing.heroWords')} />
              <br />
              <span className="text-body/90">{t('landing.heroAfter')}</span>
            </h1>
            <div className="mt-8 flex flex-col items-center gap-3 lg:items-start">
              <ButtonLink to={cta.to} size="xl" className="w-full max-w-xs sm:w-auto">
                {t('landing.cta')} <ArrowRight className="h-5 w-5" />
              </ButtonLink>
              <p className="text-sm font-medium text-muted">{t('landing.ctaNote')}</p>
            </div>
            <ul className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-body lg:justify-start">
              {[t('landing.proof1'), t('landing.proof2'), t('landing.proof3')].map((p) => (
                <li key={p} className="flex items-center gap-1.5"><BadgeCheck className="h-4.5 w-4.5 text-leaf-600" />{p}</li>
              ))}
            </ul>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section id="types" className="border-y border-line bg-white py-5">
        <div className="mx-auto max-w-6xl px-4">
          <ul className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 lg:justify-center">
            {TYPES.map(({ icon: Icon, key, open }, i) => (
              <li key={key} className={cn('flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[15px] font-semibold', open ? 'border-leaf-200 bg-leaf-50 text-leaf-700' : 'border-line text-body')}>
                <Icon className="h-4.5 w-4.5" /> {tl<string[]>('landing.types')[i]}
                {!open && <Badge tone="muted">{t('common.soon')}</Badge>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-center text-sm text-muted">{t('landing.typesNote')}</p>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <h2 className="mx-auto max-w-2xl text-center text-3xl font-extrabold text-balance sm:text-4xl">{t('landing.howTitle')}</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {how.map((s, i) => {
            const Icon = howIcons[i]
            return (
              <li key={s.t}>
                <Card className="h-full p-6">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white"><Icon className="h-6 w-6" /></span>
                    <span className="text-sm font-bold text-subtle">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 text-xl font-bold">{s.t}</h3>
                  <p className="mt-2 text-muted">{s.b}</p>
                </Card>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold text-balance sm:text-4xl">{t('landing.previewTitle')}</h2>
            <p className="mt-4 text-lg text-muted">{t('landing.previewBody')}</p>
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-sun-100 bg-sun-50 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sun-700" />
              <div>
                <p className="font-bold text-sun-700">{t('results.avoidTitle')}</p>
                <p className="mt-0.5 text-sm text-sun-700/90">{t('results.avoidBody')}</p>
              </div>
            </div>
          </div>
          <div className="rounded-[32px] bg-canvas p-6 sm:p-10">
            <div className="grid gap-3 sm:grid-cols-2">
              {tl<{ t: string; items: string[] }[]>('results.aiGroups').map((g) => (
                <Card key={g.t} className="p-4">
                  <p className="font-bold text-ink">{g.t}</p>
                  <ul className="mt-2 space-y-1 text-sm text-muted">{g.items.map((i) => <li key={i}>{i}</li>)}</ul>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <h2 className="text-center text-3xl font-extrabold sm:text-4xl">{t('landing.whyTitle')}</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {why.map((w, i) => {
            const Icon = whyIcons[i]
            return (
              <Card key={w.t} className="flex gap-4 p-6">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-leaf-50 text-leaf-600"><Icon className="h-6 w-6" /></span>
                <div>
                  <h3 className="text-lg font-bold">{w.t}</h3>
                  <p className="mt-1 text-muted">{w.b}</p>
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      <section className="px-4">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-brand-700 px-6 py-12 text-center text-white sm:px-12">
          <p className="text-sm font-bold uppercase tracking-widest text-leaf-200">{t('landing.priceFrom')} ₹149</p>
          <h2 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">{t('landing.priceTitle')}</h2>
          <p className="mx-auto mt-3 max-w-xl text-lg text-brand-100">{t('landing.priceBody')}</p>
          <ButtonLink to={cta.to} size="lg" variant="success" className="mt-7">
            {t('landing.priceCta')} <ArrowRight className="h-5 w-5" />
          </ButtonLink>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
        <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-4xl">{t('landing.faqTitle')}</h2>
        <Faq />
      </section>

      <section className="border-t border-line bg-white px-4 py-14 text-center">
        <h2 className="mx-auto max-w-xl text-2xl font-extrabold text-balance sm:text-3xl">{t('landing.finalTitle')}</h2>
        <ButtonLink to={cta.to} size="xl" className="mt-6">
          {t('landing.finalCta')} <ArrowRight className="h-5 w-5" />
        </ButtonLink>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-muted">
          <MessageCircle className="h-4 w-4" /> {t('landing.ctaNote')}
        </p>
      </section>

      <footer className="border-t border-line bg-canvas px-4 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-muted sm:flex-row">
          <Logo />
          <p>{t('landing.footerMade')}</p>
          <div className="flex gap-5 font-semibold">
            <Link to="/terms" className="hover:text-brand-600">{t('landing.footerTerms')}</Link>
            <Link to="/privacy" className="hover:text-brand-600">{t('landing.footerPrivacy')}</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
