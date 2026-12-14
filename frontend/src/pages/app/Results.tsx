import {
  ArrowDown as PDown, ArrowRight as PArrow, ArrowUp as PUp, CaretLeft as PLeft, CaretRight as PRight, ChatCircleDots as PChat,
  CurrencyInr as PRupee, Lightbulb as PIdea, Megaphone as PMegaphone, ShoppingBag as PBag, Storefront as PShop, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorState } from '@/components/layout'
import { Badge, Card, IconTile, Skeleton, type AppIcon, type Tone } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { isoDay } from '@/lib/leads'
import { useWeek } from '@/lib/queries'
import type { WeekAdRow, WeekTotals, WeekResults } from '@/lib/types'
import { cn } from '@/lib/utils'

const LOCALE = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' } as const
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
const adsOn = (n: WeekTotals) => n.spent > 0 || n.chats > 0

function shiftDay(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return isoDay(d)
}

function lastMonday() {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7)
  return isoDay(d)
}

/** "18 – 24 Nov" in the owner's language. */
function useRange(w: Pick<WeekResults, 'week_start' | 'week_end'>) {
  const { lang } = useT()
  const f = new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short' })
  if (!w.week_start) return ''
  return `${f.format(new Date(`${w.week_start}T00:00:00`))} – ${f.format(new Date(`${w.week_end}T00:00:00`))}`
}

/** Up or down against the week before. `goodUp` false for money spent, where up is neither good nor bad. */
function Change({ now, before, goodUp = true }: { now: number; before: number; goodUp?: boolean }) {
  const { t } = useT()
  if (!before || now === before) return null
  const pct = Math.round(((now - before) / before) * 100)
  const up = pct > 0
  const tone = !goodUp ? 'text-muted' : up ? 'text-success' : 'text-danger'
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-[12px] font-bold', tone)} title={t('v2.results.vsLast')}>
      {up ? <PUp weight="bold" className="h-3 w-3" /> : <PDown weight="bold" className="h-3 w-3" />}{Math.abs(pct)}%
    </span>
  )
}

function Step({ icon, tone, value, label, sub, change, last }: { icon: AppIcon; tone: Tone; value: string; label: string; sub?: string; change?: React.ReactNode; last?: boolean }) {
  return (
    <div className="relative min-w-0 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <IconTile icon={icon} tone={tone} size="sm" />
        {change}
      </div>
      <p className="mt-3 truncate font-display text-[26px] font-bold leading-none text-fg sm:text-[28px]">{value}</p>
      <p className="mt-1 text-[13px] font-semibold text-muted">{label}</p>
      {sub && <p className="mt-1.5 text-[12px] leading-snug text-subtle">{sub}</p>}
      {!last && (
        <span className="absolute -right-[13px] top-1/2 z-10 hidden h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-muted lg:grid" aria-hidden>
          <PArrow weight="bold" className="h-3 w-3" />
        </span>
      )}
    </div>
  )
}

/** Money in → WhatsApp chats → people who bought → sales: the week as one line of four numbers. */
function Story({ n, p }: { n: WeekTotals; p: WeekTotals }) {
  const { t } = useT()
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Step icon={PRupee} tone="sun" value={rupees(n.spent)} label={t('v2.results.spent')} change={<Change now={n.spent} before={p.spent} goodUp={false} />}
        sub={n.cost_per_chat ? t('v2.results.perChat', { v: rupees(n.cost_per_chat) }) : undefined} />
      {/* With ads: WhatsApp chats from Meta (leads may be the same people, so they are not added on top). Without: new leads. */}
      {adsOn(n) ? (
        <Step icon={PChat} tone="leaf" value={String(n.chats)} label={t('v2.results.chats')} change={<Change now={n.chats} before={p.chats} />}
          sub={n.enquiries ? t('v2.results.leadsAdded', { n: n.enquiries }) : undefined} />
      ) : (
        <Step icon={PChat} tone="leaf" value={String(n.enquiries)} label={t('v2.results.newLeads')} change={<Change now={n.enquiries} before={p.enquiries} />} />
      )}
      <Step icon={PBag} tone="brand" value={String(n.bought)} label={t('v2.results.bought')} change={<Change now={n.bought} before={p.bought} />}
        sub={n.cost_per_customer ? t('v2.results.perCustomer', { v: rupees(n.cost_per_customer) }) : undefined} />
      <Step icon={PShop} tone="leaf" value={rupees(n.sales)} label={t('v2.results.sales')} change={<Change now={n.sales} before={p.sales} />} last
        sub={n.return_per_rupee ? t('v2.results.back', { v: n.return_per_rupee }) : n.value_missing ? t('v2.results.valueMissing', { n: n.value_missing }) : undefined} />
    </div>
  )
}

function NextSteps({ steps }: { steps: WeekResults['next_steps'] }) {
  const { t } = useT()
  if (!steps.length) return null
  return (
    <Card className="border-primary/25 bg-primary-soft/35 p-5">
      <div className="flex items-center gap-2">
        <PIdea weight="fill" className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-extrabold text-fg">{t('v2.results.nextTitle')}</h2>
      </div>
      <ol className="mt-3 space-y-2.5">
        {steps.map((s, i) => (
          <li key={s.code}>
            <Link to={s.to} className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-colors hover:border-primary/40">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-snug text-fg">{t(`v2.results.steps.${s.code}.title`, s.params)}</span>
                <span className="mt-0.5 block text-sm leading-snug text-muted">{t(`v2.results.steps.${s.code}.sub`, s.params)}</span>
              </span>
              <span className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-primary sm:inline-flex">
                {t(`v2.results.steps.${s.code}.cta`)}<PArrow weight="bold" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
              <PRight weight="bold" className="h-4 w-4 shrink-0 text-muted sm:hidden" />
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function Sources({ w }: { w: WeekResults }) {
  const { t } = useT()
  const rows = Object.entries(w.sources) as [string, number][]
  const max = Math.max(1, ...rows.map(([, v]) => v))
  const n = w.numbers
  return (
    <Card className="p-5">
      <h2 className="text-lg font-extrabold text-fg">{t('v2.results.sourcesTitle')}</h2>
      {rows.length ? (
        <ul className="mt-3 space-y-2.5">
          {rows.map(([k, v]) => (
            <li key={k} className="grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-3 text-sm">
              <span className="truncate font-semibold text-fg">{t(`v2.leads.sources.${k}`)}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${(v / max) * 100}%` }} /></span>
              <span className="w-6 text-right font-bold tabular text-fg">{v}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">{t('v2.results.noEnquiries')}</p>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
        <div><dt className="text-muted">{t('v2.results.clicks')}</dt><dd className="mt-1 text-base font-bold text-fg">{n.clicks}</dd></div>
        <div><dt className="text-muted">{t('v2.results.posts')}</dt><dd className="mt-1 text-base font-bold text-fg">{t('v2.results.postsDays', { n: n.posts_days })}</dd></div>
      </dl>
    </Card>
  )
}

function AdRow({ ad }: { ad: WeekAdRow }) {
  const { t } = useT()
  const tone: Tone = ad.status === 'launched' ? 'leaf' : ad.status === 'paused' ? 'sun' : 'muted'
  return (
    <li>
      <Link to={`/app/ads/${ad.id}`} className="flex cursor-pointer items-center gap-3 py-3 transition-opacity hover:opacity-80">
        <IconTile icon={PMegaphone} tone="brand" size="sm" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block font-semibold leading-snug text-fg">{ad.headline}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            <Badge tone={tone}>{t(`v2.results.adStatus.${ad.status}`)}</Badge>
            {ad.needs_numbers ? <span className="font-semibold text-warning">{t('v2.results.needsNumbers')}</span>
              : <span className="tabular">{t('v2.results.adLine', { spent: rupees(ad.spent), chats: ad.chats })}{ad.cost_per_chat ? ` · ${t('v2.results.perChat', { v: rupees(ad.cost_per_chat) })}` : ''}</span>}
          </span>
        </span>
        {ad.bought > 0 && <span className="shrink-0 text-right text-sm font-bold text-success">{t('v2.results.adBought', { n: ad.bought })}</span>}
        <PRight weight="bold" className="h-4 w-4 shrink-0 text-muted" />
      </Link>
    </li>
  )
}

/** The summary as plain text, for the owner to send on WhatsApp (to a partner, or to keep). */
function useShareText(w: WeekResults | undefined, range: string) {
  const { t } = useT()
  if (!w) return ''
  const n = w.numbers
  const lines = [
    t('v2.results.shareHead', { range }),
    `${t('v2.results.spent')}: ${rupees(n.spent)}`,
    ...(adsOn(n) ? [`${t('v2.results.chats')}: ${n.chats}`] : []),
    `${t('v2.results.newLeads')}: ${n.enquiries}`,
    `${t('v2.results.bought')}: ${n.bought}`,
    `${t('v2.results.sales')}: ${rupees(n.sales)}`,
  ]
  if (w.next_steps[0]) lines.push('', `${t('v2.results.nextTitle')}: ${t(`v2.results.steps.${w.next_steps[0].code}.title`, w.next_steps[0].params)}`)
  return lines.join('\n')
}

/** Weekly results: what the owner's money and time brought this week, against last week, and what to do next. */
export default function Results() {
  const { t } = useT()
  const [params, setParams] = useSearchParams()
  const asked = params.get('week')
  const start = asked === 'last' ? lastMonday() : asked ?? ''
  const { data: w, isLoading, isError, refetch } = useWeek(start)
  const range = useRange(w ?? { week_start: '', week_end: '' })
  const share = useShareText(w, w ? range : '')
  const go = (iso: string | null) => setParams(iso ? { week: iso } : {}, { replace: true })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-36" /><Skeleton className="h-64" /></div>
  if (isError || !w) return <ErrorState onRetry={() => refetch()} />

  const label = w.is_current ? t('v2.results.thisWeek') : w.week_start === lastMonday() ? t('v2.results.lastWeek') : t('v2.results.week')
  return (
    <div className="space-y-5 pb-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] leading-tight tracking-[-0.03em]">{t('v2.results.title')}</h1>
          <p className="mt-1 text-muted">{t('v2.results.sub')}</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-card">
          <button type="button" disabled={!w.has_prev} onClick={() => go(shiftDay(w.week_start, -7))} aria-label={t('v2.results.prev')}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-fg transition-colors hover:bg-surface-2 disabled:cursor-default disabled:opacity-30"><PLeft weight="bold" className="h-4 w-4" /></button>
          <div className="min-w-[8.5rem] px-1 text-center leading-tight">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-subtle">{label}</p>
            <p className="text-sm font-bold tabular text-fg">{range}</p>
          </div>
          <button type="button" disabled={!w.has_next} onClick={() => go(shiftDay(w.week_start, 7) >= shiftDay(lastMonday(), 7) ? null : shiftDay(w.week_start, 7))} aria-label={t('v2.results.next')}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-fg transition-colors hover:bg-surface-2 disabled:cursor-default disabled:opacity-30"><PRight weight="bold" className="h-4 w-4" /></button>
        </div>
      </div>

      {w.empty && (
        <p className="rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-3 text-sm text-muted">
          {w.is_current ? t('v2.results.emptyNow') : t('v2.results.emptyPast')}
        </p>
      )}
      <Story n={w.numbers} p={w.previous} />
      <NextSteps steps={w.next_steps} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-fg">{t('v2.results.adsTitle')}</h2>
            <Link to="/app/ads" className="cursor-pointer text-sm font-semibold text-primary hover:underline">{t('v2.results.allAds')}</Link>
          </div>
          {w.ads.length ? <ul className="mt-1 divide-y divide-line">{w.ads.map((a) => <AdRow key={a.id} ad={a} />)}</ul>
            : <p className="mt-2 text-sm text-muted">{t('v2.results.noAds')}</p>}
        </Card>
        <Sources w={w} />
      </div>

      <div className="flex flex-col items-center gap-3 pt-1 text-center">
        <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener"
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#1F9D55] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#178347]">
          <PWhatsapp weight="fill" className="h-5 w-5" />{t('v2.results.share')}
        </a>
        <p className="max-w-lg text-[13px] leading-relaxed text-subtle">{t('v2.results.note')}</p>
      </div>
    </div>
  )
}
