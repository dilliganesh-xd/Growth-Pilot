import {
  CalendarBlank as PCal, CaretLeft as PLeft, CaretRight as PRight, Cards as PCards, CheckCircle as PCheck, FilmStrip as PReel,
  Image as PPoster, Megaphone as PAd, Sparkle as PSparkle, Star as PStar,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Check, Copy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { isAllowanceError, OutOfAllowance, refreshUsage } from '@/components/allowance'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { usePhotoImages } from '@/components/product-photos'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, Input, Skeleton, type Tone } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useBrandAssets } from '@/lib/brand'
import { renderCarousel } from '@/lib/carousel'
import { isoDay } from '@/lib/leads'
import { sharePosters } from '@/lib/poster'
import { useProductPhoto } from '@/lib/product-photo'
import { queryClient, useBusiness, useCalendar, useMe, usePhotos } from '@/lib/queries'
import type { AdData, CalendarItemData, CalendarMonthData, CalKind } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'

export const KIND: Record<CalKind, { icon: typeof PPoster; color: string; tone: Tone }> = {
  poster: { icon: PPoster, color: '#D6336C', tone: 'rose' },
  carousel: { icon: PCards, color: '#7C3AED', tone: 'accent' },
  reel: { icon: PReel, color: '#0E9384', tone: 'leaf' },
  ad: { icon: PAd, color: '#0866FF', tone: 'info' },
}
const KINDS: CalKind[] = ['poster', 'carousel', 'reel', 'ad']
const LOCALE = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' } as const

function refreshCalendar() {
  queryClient.invalidateQueries({ queryKey: ['calendar'] })
}

function shiftMonth(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00`)
  d.setMonth(d.getMonth() + n, 1)
  return isoDay(d)
}

function KindIcon({ kind, className }: { kind: CalKind; className?: string }) {
  const { icon: Icon, color } = KIND[kind]
  return <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white', className)} style={{ background: color }}><Icon weight="fill" className="h-4 w-4" /></span>
}

/** How often to post, then Plan my month (or Plan again). */
function PlanCard({ data, again, onDone }: { data: CalendarMonthData; again?: boolean; onDone?: () => void }) {
  const { t, lang } = useT()
  const errText = useErrorText()
  const [perWeek, setPerWeek] = useState(data.per_week || 4)
  const monthName = new Date(`${data.month}T00:00:00`).toLocaleDateString(LOCALE[lang], { month: 'long' })
  const plan = useMutation({
    mutationFn: () => api.post<{ added: number }>('calendar/plan', { month: data.month, per_week: perWeek }),
    onSuccess: () => {
      refreshCalendar()
      toast.success(t('mcal.plannedToast'))
      onDone?.()
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <div className="space-y-4">
      {!again && <p className="text-muted">{t('mcal.planSub', { month: monthName })}</p>}
      <div>
        <p className="text-sm font-semibold text-fg">{t('mcal.perWeek')}</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup">
          {[3, 4, 5, 7].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={perWeek === n} onClick={() => setPerWeek(n)}
              className={cn('h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors', perWeek === n ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>
              {n === 7 ? t('mcal.daily') : t('mcal.perWeekN', { n })}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{t(`mcal.mix.${perWeek}`)}</p>
      </div>
      <Button size="lg" block loading={plan.isPending} onClick={() => plan.mutate()}>
        <PSparkle weight="fill" className="h-5 w-5" />{again ? t('mcal.planAgain') : t('mcal.planBtn')}
      </Button>
      {again && <p className="text-center text-xs text-muted">{t('mcal.planAgainSub')}</p>}
    </div>
  )
}

/** A carousel: draw the slides on the phone, then share them all at once. */
function CarouselMaker({ item, onMade }: { item: CalendarItemData; onMade: () => void }) {
  const { t } = useT()
  const { data: biz } = useBusiness()
  const { palette, logo, contact } = useBrandAssets()
  const { data: saved } = usePhotos()
  const imgs = usePhotoImages(saved?.photos)
  const { img: kitPhoto } = useProductPhoto()
  const [slides, setSlides] = useState<{ blobs: Blob[]; urls: string[] } | null>(null)
  const make = useMutation({
    mutationFn: () => renderCarousel({
      slides: item.words.slides ?? [], product: item.product, shop: biz?.fields.shop_name ?? '', phone: contact.phone,
      palette, logo, photo: imgs[0] ?? kitPhoto, swipe: t('mcal.swipe'), whatsapp: t('mcal.whatsappUs'),
    }),
    onSuccess: (blobs) => {
      setSlides({ blobs, urls: blobs.map((b) => URL.createObjectURL(b)) })
      onMade()
    },
    onError: () => toast.error(t('common.errorBody')),
  })
  if (!slides) {
    return (
      <Button size="lg" block loading={make.isPending} onClick={() => make.mutate()}>
        {make.isPending ? t('mcal.making') : <><KindIcon kind="carousel" className="h-6 w-6" />{t('mcal.make.carousel')}</>}
      </Button>
    )
  }
  return (
    <div className="space-y-3">
      <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
        {slides.urls.map((u, i) => <img key={u} src={u} alt={`${i + 1}/${slides.urls.length}`} className="h-56 w-auto shrink-0 snap-start rounded-xl border border-line" />)}
      </div>
      <Button size="lg" block onClick={() => sharePosters(slides.blobs, item.words.caption ?? '', 'carousel')}>{t('mcal.shareAll')}</Button>
    </div>
  )
}

/** One item: its words, the button that makes it, and posted / move / skip. */
function ItemSheet({ item, onClose }: { item: CalendarItemData | null; onClose: () => void }) {
  const { t, lang } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const [copied, setCopied] = useState(false)
  const patch = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch<CalendarItemData>(`calendar/items/${item!.id}`, body),
    onSuccess: () => refreshCalendar(),
    onError: (e) => toast.error(errText(e)),
  })
  const write = useMutation({
    mutationFn: () => api.post<CalendarItemData>(`calendar/items/${item!.id}/write`),
    onSuccess: () => { refreshCalendar(); refreshUsage() },
  })
  const makeAd = useMutation({
    mutationFn: () => api.post<{ ad: AdData }>(`calendar/items/${item!.id}/ad`),
    onSuccess: (r) => { refreshCalendar(); refreshUsage(); nav(`/app/ads/${r.ad.id}`) },
  })
  if (!item) return <Sheet open={false} onOpenChange={onClose} title=""><span /></Sheet>
  const day = new Date(`${item.date}T00:00:00`).toLocaleDateString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long' })
  const w = item.words
  const done = item.status === 'posted'
  const makeLink = item.kind === 'poster'
    ? `/app/studio/posters?${new URLSearchParams({ product: item.product, back: '/app/calendar' })}`
    : `/app/studio/video?${new URLSearchParams({ product: item.product, headline: w.headline ?? '', cta: w.cta ?? '', caption: w.caption ?? '' })}`
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={item.title} description={`${t(`mcal.kinds.${item.kind}`)} · ${day}`}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <KindIcon kind={item.kind} />
          {item.product && <Badge tone="muted">{item.product}</Badge>}
          {item.festival && <Badge tone="sun">{item.festival}</Badge>}
          <Badge tone={item.status === 'posted' ? 'leaf' : item.status === 'skipped' ? 'muted' : 'brand'}>{t(`mcal.status.${item.status}`)}</Badge>
        </div>

        {item.kind === 'ad' ? (
          <>
            <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm font-semibold text-fg">
              {t('mcal.adBudget', { daily: (item.daily_budget ?? 0).toLocaleString('en-IN'), days: item.days, total: (item.total_budget ?? 0).toLocaleString('en-IN') })}
            </p>
            <p className="text-sm text-muted">{t('mcal.adNote')}</p>
            {isAllowanceError(makeAd.error) ? <OutOfAllowance kind="ad" /> : makeAd.isError && <p className="text-sm text-danger">{errText(makeAd.error)}</p>}
            {item.ad
              ? <ButtonLink to={`/app/ads/${item.ad.id}`} size="lg" block>{t('mcal.openAd')}</ButtonLink>
              : <Button size="lg" block loading={makeAd.isPending} onClick={() => makeAd.mutate()}><KindIcon kind="ad" className="h-6 w-6" />{t('mcal.make.ad')}</Button>}
          </>
        ) : (
          <>
            {item.kind === 'carousel' && w.slides ? (
              <ol className="space-y-1.5 rounded-xl bg-surface-2 p-3 text-sm text-fg">
                {w.slides.map((s, i) => <li key={i} className="flex gap-2"><span className="w-5 shrink-0 font-bold text-muted tabular">{i + 1}</span>{s}</li>)}
              </ol>
            ) : w.headline && (
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('mcal.headline')}</p><p className="font-bold text-fg">{w.headline}</p></div>
            )}
            {w.caption && (
              <div className="rounded-xl border border-line p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('mcal.caption')}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-fg">{w.caption}</p>
                <button type="button" onClick={async () => { if (await copyText(w.caption!)) { setCopied(true); setTimeout(() => setCopied(false), 1500) } }}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? t('common.copied') : t('mcal.copyCaption')}</button>
              </div>
            )}
            {w.tip && <p className="flex gap-2 text-sm text-muted"><PStar weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />{w.tip}</p>}
            {item.kind === 'carousel'
              ? <CarouselMaker item={item} onMade={() => item.status === 'planned' && patch.mutate({ status: 'made' })} />
              : <ButtonLink to={makeLink} size="lg" block onClick={() => item.status === 'planned' && patch.mutate({ status: 'made' })}>
                  <KindIcon kind={item.kind} className="h-6 w-6" />{t(`mcal.make.${item.kind}`)}</ButtonLink>}
            <div className="flex flex-wrap gap-2">
              <Button variant={done ? 'secondary' : 'success'} onClick={() => patch.mutate({ status: done ? 'planned' : 'posted' })}>
                <PCheck weight="fill" className="h-4 w-4" />{done ? t('mcal.undo') : t('mcal.markPosted')}</Button>
              <Button variant="ghost" loading={write.isPending} onClick={() => write.mutate()}><PSparkle weight="fill" className="h-4 w-4" />{t('mcal.writeAgain')}</Button>
            </div>
            {isAllowanceError(write.error) ? <OutOfAllowance kind="creative" /> : write.isError && <p className="text-sm text-danger">{errText(write.error)}</p>}
          </>
        )}

        <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
          <label className="grid gap-1 text-sm font-semibold text-fg" htmlFor="cal-move">{t('mcal.moveTo')}
            <Input id="cal-move" type="date" min={isoDay(new Date())} defaultValue={item.date} className="w-44"
              onChange={(e) => e.target.value && e.target.value !== item.date && patch.mutate({ date: e.target.value }, { onSuccess: () => toast.success(t('mcal.moved')) })} />
          </label>
          {item.status !== 'skipped'
            ? <Button variant="ghost" onClick={() => patch.mutate({ status: 'skipped' }, { onSuccess: onClose })}>{t('mcal.skip')}</Button>
            : <Button variant="ghost" onClick={() => patch.mutate({ status: 'planned' })}>{t('mcal.undo')}</Button>}
        </div>
      </div>
    </Sheet>
  )
}

function Pill({ item, onOpen }: { item: CalendarItemData; onOpen: () => void }) {
  const { t } = useT()
  return (
    <button type="button" onClick={onOpen} title={`${t(`mcal.kinds.${item.kind}`)}: ${item.title}`}
      className={cn('flex w-full cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-left text-[11.5px] font-semibold leading-tight text-white transition-opacity hover:opacity-90',
        item.status === 'skipped' && 'opacity-40 line-through', item.status === 'posted' && 'ring-2 ring-success ring-offset-1 ring-offset-surface')}
      style={{ background: KIND[item.kind].color }}>
      {item.status === 'posted' ? <PCheck weight="fill" className="h-3 w-3 shrink-0" /> : null}
      <span className="truncate">{t(`mcal.kinds.${item.kind}`)}</span>
    </button>
  )
}

/** The month as a grid (Monday first) on wide screens. */
function MonthGrid({ data, onOpen }: { data: CalendarMonthData; onOpen: (id: number) => void }) {
  const { lang } = useT()
  const first = new Date(`${data.month}T00:00:00`)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOCALE[lang], { weekday: 'short' }))
  const byDay = useMemo(() => {
    const m: Record<string, CalendarItemData[]> = {}
    for (const it of data.items) (m[it.date] ??= []).push(it)
    return m
  }, [data.items])
  const fest = Object.fromEntries(data.festivals.map((f) => [f.date, f.name]))
  return (
    <Card className="hidden overflow-hidden p-0 md:block">
      <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-center text-[12px] font-semibold uppercase tracking-wide text-muted">
        {names.map((n) => <div key={n} className="py-2">{n}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const iso = d ? `${data.month.slice(0, 8)}${String(d).padStart(2, '0')}` : ''
          const past = !!d && iso < data.today
          return (
            <div key={i} className={cn('min-h-[108px] border-b border-r border-line p-1.5 [&:nth-child(7n)]:border-r-0', !d && 'bg-surface-2/40', past && 'bg-surface-2/30')}>
              {d && (
                <>
                  <p className={cn('flex items-center justify-between text-[12px] font-bold', iso === data.today ? 'text-primary' : past ? 'text-subtle' : 'text-fg')}>
                    <span className={cn(iso === data.today && 'grid h-6 w-6 place-items-center rounded-full bg-primary text-white')}>{d}</span>
                  </p>
                  {fest[iso] && <p className="mt-0.5 truncate text-[11px] font-semibold text-warning" title={fest[iso]}>{fest[iso]}</p>}
                  <div className="mt-1 space-y-1">{(byDay[iso] ?? []).map((it) => <Pill key={it.id} item={it} onOpen={() => onOpen(it.id)} />)}</div>
                </>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

/** Day by day on phones (and below the grid's breakpoint). */
function Agenda({ data, onOpen }: { data: CalendarMonthData; onOpen: (id: number) => void }) {
  const { t, lang } = useT()
  const upcoming = data.items.filter((i) => i.date >= data.today)
  const days = [...new Set(upcoming.map((i) => i.date))]
  if (!days.length) return <p className="text-sm text-muted md:hidden">{t('mcal.nothingLeft')}</p>
  return (
    <div className="space-y-3 md:hidden">
      {days.map((d) => (
        <Card key={d} className="p-3">
          <p className={cn('text-sm font-bold', d === data.today ? 'text-primary' : 'text-fg')}>
            {d === data.today ? `${t('mcal.today')} · ` : ''}{new Date(`${d}T00:00:00`).toLocaleDateString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'short' })}
          </p>
          <ul className="mt-2 space-y-2">
            {upcoming.filter((i) => i.date === d).map((it) => (
              <li key={it.id}>
                <button type="button" onClick={() => onOpen(it.id)} className={cn('flex w-full cursor-pointer items-center gap-3 rounded-xl border border-line p-2.5 text-left transition-colors hover:border-primary/40', it.status === 'skipped' && 'opacity-50')}>
                  <KindIcon kind={it.kind} className="h-9 w-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-fg">{it.title}</span>
                    <span className="block truncate text-xs text-muted">{t(`mcal.kinds.${it.kind}`)}{it.product ? ` · ${it.product}` : ''}{it.kind === 'ad' && it.total_budget ? ` · ₹${it.total_budget.toLocaleString('en-IN')}` : ''}</span>
                  </span>
                  {it.status === 'posted' && <PCheck weight="fill" className="h-5 w-5 shrink-0 text-success" />}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}

/** v2 marketing calendar: Growth Pilot plans the month's posters, carousels, reels and ads from the business. */
export default function Calendar() {
  const { t, lang } = useT()
  const { data: me } = useMe()
  const [params, setParams] = useSearchParams()
  const month = params.get('month') ?? ''
  const { data, isLoading, isError, refetch } = useCalendar(month)
  const [again, setAgain] = useState(false)
  const openId = Number(params.get('item')) || null
  const open = (id: number | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('item', String(id))
    else next.delete('item')
    setParams(next, { replace: true })
  }
  const go = (m: string) => setParams({ month: m }, { replace: true })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const item = data.items.find((i) => i.id === openId) ?? null
  const label = new Date(`${data.month}T00:00:00`).toLocaleDateString(LOCALE[lang], { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title={t('mcal.title')} sub={t('mcal.sub')} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-card">
          <button type="button" disabled={!data.has_prev} onClick={() => go(shiftMonth(data.month, -1))} aria-label={t('mcal.prev')}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full hover:bg-surface-2 disabled:cursor-default disabled:opacity-30"><PLeft weight="bold" className="h-4 w-4" /></button>
          <p className="min-w-[9rem] px-1 text-center text-sm font-bold text-fg">{label}</p>
          <button type="button" onClick={() => go(shiftMonth(data.month, 1))} aria-label={t('mcal.next')}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full hover:bg-surface-2"><PRight weight="bold" className="h-4 w-4" /></button>
        </div>
        {data.planned && (
          <div className="flex flex-wrap items-center gap-2">
            {KINDS.map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-fg">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: KIND[k].color }} />{t(`mcal.kinds.${k}`)} · {data.counts[k]}
              </span>
            ))}
            {data.can_plan && me?.has_plan && <Button size="sm" variant="secondary" onClick={() => setAgain(true)}>{t('mcal.planAgain')}</Button>}
          </div>
        )}
      </div>

      {!data.planned && (
        data.can_plan ? (
          <Card className="p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-fg"><PCal weight="fill" className="h-5 w-5 text-primary" />{t('mcal.planTitle', { month: label })}</h2>
            {me?.has_plan ? <div className="mt-3"><PlanCard data={data} /></div>
              : <p className="mt-2 text-sm text-muted">{t('v2.allow.lockedBody')} <Link to="/plans" className="font-semibold text-primary">{t('v2.allow.seePlans')}</Link></p>}
          </Card>
        ) : <p className="text-sm text-muted">{t('mcal.pastMonth')}</p>
      )}

      {data.planned && (
        <>
          <MonthGrid data={data} onOpen={open} />
          <Agenda data={data} onOpen={open} />
          <p className="text-xs text-muted">{t('mcal.note')}</p>
        </>
      )}

      <ItemSheet item={item} onClose={() => open(null)} />
      <Sheet open={again} onOpenChange={setAgain} title={t('mcal.planAgain')} description={t('mcal.planAgainSub')}>
        <PlanCard data={data} again onDone={() => setAgain(false)} />
      </Sheet>
    </div>
  )
}

/** Home: the next thing on the calendar, or a nudge to plan the month. */
export function NextOnCalendar() {
  const { t, lang } = useT()
  const { data } = useCalendar()
  if (!data) return null
  const next = data.items.find((i) => i.date >= data.today && i.status === 'planned')
  if (!next && data.planned) return null
  return (
    <Link to={next ? `/app/calendar?item=${next.id}` : '/app/calendar'} className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-primary/40">
      {next ? <KindIcon kind={next.kind} className="h-10 w-10" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><PCal weight="fill" className="h-5 w-5" /></span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-primary">{t('mcal.nextUp')}</span>
        <span className="block truncate font-bold text-fg">{next ? next.title : t('mcal.nextNone')}</span>
        {next && <span className="block truncate text-sm text-muted">{t(`mcal.kinds.${next.kind}`)} · {next.date === data.today ? t('mcal.today') : new Date(`${next.date}T00:00:00`).toLocaleDateString(LOCALE[lang], { weekday: 'short', day: 'numeric', month: 'short' })}</span>}
      </span>
      <PRight weight="bold" className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}
