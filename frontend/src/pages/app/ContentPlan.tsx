import { Gift as PGift, ImageSquare as PImage, PencilSimpleLine as PPencil, Plus as PPlus } from '@phosphor-icons/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, MessageCircle, Trash2, Undo2, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, Skeleton, Textarea } from '@/components/ui/primitives'
import { PlanTaskRow, type WeekItem } from '@/components/week-plan'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient } from '@/lib/queries'
import type { ContentItem, Tr } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'

interface CalDay { date: string; weekday: number; plan: WeekItem[]; posts: ContentItem[]; festivals: { id: number; date: string; name: Tr }[] }
interface CalWeek { start: string; end: string; today: string; this_week: string; plan_soon: boolean; days: CalDay[]; unscheduled: ContentItem[] }

/** 'YYYY-MM-DD' as a local date (no time-zone shift). */
const toDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shift = (s: string, days: number) => {
  const d = toDate(s)
  d.setDate(d.getDate() + days)
  return iso(d)
}

function useDateFmt() {
  const { lang } = useT()
  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN`
  return (s: string, opts: Intl.DateTimeFormatOptions) => toDate(s).toLocaleDateString(locale, opts)
}

const refresh = () => queryClient.invalidateQueries({ queryKey: ['content'] })

/** One saved post or message: copy, share, mark posted, put it on the chosen day or take it off, delete. */
function PostCard({ item, day }: { item: ContentItem; day?: { date: string; label: string } }) {
  const { t } = useT()
  const errText = useErrorText()
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const update = useMutation({
    mutationFn: (body: Partial<ContentItem>) => api.patch<ContentItem>(`content/${item.id}`, body),
    onSuccess: (_d, body) => {
      refresh()
      if (body.planned_for && day) toast.success(t('cal.moved', { day: day.label }))
    },
    onError: (e) => toast.error(errText(e)),
  })
  const remove = useMutation({ mutationFn: () => api.del(`content/${item.id}`), onSuccess: refresh })
  const long = item.text.length > 180
  const btn = 'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold text-fg hover:bg-surface-2'

  return (
    <Card className={cn('p-4', item.done && 'opacity-70')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand">{t(`studio.kinds.${item.kind}.t`, { defaultValue: item.kind })}</Badge>
        {item.label && <Badge tone="muted">{item.label}</Badge>}
        {item.done && <Badge tone="leaf"><Check className="h-3 w-3" />{t('cal.posted')}</Badge>}
      </div>
      <p className={cn('mt-3 whitespace-pre-line text-[15px] text-fg', !open && long && 'line-clamp-4')}>{item.text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 cursor-pointer text-sm font-semibold text-primary">{open ? t('common.showLess') : t('common.showMore')}</button>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {day && !item.planned_for ? (
          <button type="button" onClick={() => update.mutate({ planned_for: day.date })} className={cn(btn, 'border-primary/40 bg-primary-soft/50 text-primary')}>
            <CalendarDays className="h-4 w-4" /> {t('cal.putOn', { day: day.label })}
          </button>
        ) : (
          <>
            <button type="button" onClick={async () => {
              if (await copyText(item.text)) {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }
            }} className={btn}>
              {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('common.copy')}
            </button>
            <button type="button" onClick={() => shareOnWhatsApp(item.text)} className={btn}>
              <MessageCircle className="h-4 w-4 text-[#1F9D55]" /> {t('common.whatsapp')}
            </button>
            <button type="button" onClick={() => update.mutate({ done: !item.done })} className={btn}>
              {item.done ? <Undo2 className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-success" />} {item.done ? t('common.cancel') : t('cal.markPosted')}
            </button>
          </>
        )}
        <span className="ml-auto flex gap-1">
          {item.planned_for && !item.done && (
            <button type="button" onClick={() => update.mutate({ planned_for: null })} aria-label={t('cal.removeDay')} title={t('cal.removeDay')}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
              <X className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => remove.mutate()} aria-label={t('studio.remove')} title={t('studio.remove')}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger">
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      </div>
    </Card>
  )
}

/** Write a post or message straight onto a day, or open a studio to make one. */
function AddToDay({ date, label }: { date: string; label: string }) {
  const { t } = useT()
  const errText = useErrorText()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const add = useMutation({
    mutationFn: () => api.post('content', { kind: 'posts', source: 'calendar', planned_for: date, items: [{ text }] }),
    onSuccess: () => {
      setText('')
      setOpen(false)
      refresh()
      toast.success(t('cal.added', { day: label }))
    },
    onError: (e) => toast.error(errText(e)),
  })
  if (!open) {
    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong px-3 text-sm font-semibold text-fg hover:border-primary hover:text-primary">
          <PPlus weight="bold" className="h-4 w-4" /> {t('cal.addNote')}
        </button>
        <Link to="/app/studio/posters?from=calendar" className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface-2 px-3 text-sm font-semibold text-fg hover:bg-surface-3">
          <PImage weight="fill" className="h-4 w-4 text-[#D6336C]" /> {t('cal.makePoster')}
        </Link>
        <Link to="/app/studio?kind=posts" className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-surface-2 px-3 text-sm font-semibold text-fg hover:bg-surface-3">
          <PPencil weight="fill" className="h-4 w-4 text-primary" /> {t('cal.writeAi')}
        </Link>
      </div>
    )
  }
  return (
    <div className="space-y-2 rounded-2xl bg-surface-2 p-3">
      <label htmlFor="cal-add" className="text-sm font-semibold text-fg">{t('cal.addTitle', { day: label })}</label>
      <Textarea id="cal-add" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('cal.addPh')} autoFocus />
      <div className="flex gap-2">
        <Button size="sm" disabled={!text.trim()} loading={add.isPending} onClick={() => add.mutate()}>{t('cal.add')}</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
      </div>
    </div>
  )
}

/**
 * Content calendar: the week Monday to Sunday. Each day shows the weekly plan's tasks, festivals and the posts the
 * owner scheduled; saved posts with no day can be put on the chosen day. A reminder goes out that morning.
 */
export default function ContentPlan() {
  const { t, pick } = useT()
  const fmt = useDateFmt()
  const [params, setParams] = useSearchParams()
  const start = params.get('week') ?? undefined
  const q = useQuery({
    queryKey: ['content', 'calendar', start ?? 'now'],
    queryFn: () => api.get<CalWeek>(start ? `calendar?start=${start}` : 'calendar'),
    placeholderData: (prev) => prev,
  })
  const data = q.data
  const [picked, setPicked] = useState<string | null>(params.get('date'))
  if (q.isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-20" /><Skeleton className="h-64" /></div>
  if (q.isError || !data) return <ErrorState onRetry={() => q.refetch()} />

  const inWeek = (s: string | null) => !!s && s >= data.start && s <= data.end
  const selected = inWeek(picked) ? picked! : inWeek(data.today) ? data.today : data.start
  const day = data.days.find((d) => d.date === selected)!
  const isThisWeek = data.start === data.this_week
  const upcoming = selected >= data.today
  const dayLabel = fmt(selected, { weekday: 'short', day: 'numeric', month: 'short' })
  const goWeek = (s: string) => {
    setPicked(null)
    setParams(s === data.this_week ? {} : { week: s }, { replace: true })
  }
  const range = `${fmt(data.start, { day: 'numeric', month: 'short' })} – ${fmt(data.end, { day: 'numeric', month: 'short' })}`
  const empty = !day.plan.length && !day.posts.length && !day.festivals.length

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title={t('cal.title')} sub={t('cal.sub')} />

      <Card className="p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => goWeek(shift(data.start, -7))} aria-label={t('cal.prevWeek')}
            className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-fg hover:bg-surface-2"><ChevronLeft className="h-5 w-5" /></button>
          <div className="text-center">
            <p className="font-bold text-fg">{range}</p>
            {!isThisWeek && (
              <button type="button" onClick={() => goWeek(data.this_week)} className="cursor-pointer text-[13px] font-semibold text-primary hover:underline">{t('cal.thisWeek')}</button>
            )}
          </div>
          <button type="button" onClick={() => goWeek(shift(data.start, 7))} aria-label={t('cal.nextWeek')}
            className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-fg hover:bg-surface-2"><ChevronRight className="h-5 w-5" /></button>
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-1">
          {data.days.map((d) => {
            const on = d.date === selected
            const today = d.date === data.today
            return (
              <li key={d.date}>
                <button type="button" onClick={() => setPicked(d.date)} aria-pressed={on}
                  aria-label={fmt(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}
                  className={cn('flex w-full cursor-pointer flex-col items-center gap-1 rounded-2xl py-2 transition-colors',
                    on ? 'bg-primary text-white' : today ? 'bg-primary-soft text-primary' : 'text-fg hover:bg-surface-2')}>
                  <span className={cn('text-[11px] font-semibold uppercase', on ? 'text-white/80' : 'text-muted')}>{fmt(d.date, { weekday: 'short' })}</span>
                  <span className="text-[17px] font-bold leading-none">{toDate(d.date).getDate()}</span>
                  <span className="flex h-1.5 items-center gap-0.5" aria-hidden>
                    {d.festivals.length > 0 && <span className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-white' : 'bg-[#E5735C]')} />}
                    {d.plan.length > 0 && <span className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-white' : 'bg-primary')} />}
                    {d.posts.length > 0 && <span className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-white' : 'bg-success')} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <p className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[12px] text-muted">
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#E5735C]" />{t('cal.legendFestival')}</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-primary" />{t('cal.legendPlan')}</span>
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-success" />{t('cal.legendPost')}</span>
        </p>
      </Card>

      <section className="space-y-3" aria-live="polite">
        <h2 className="text-[20px] font-bold text-fg">
          {fmt(selected, { weekday: 'long', day: 'numeric', month: 'long' })}
          {selected === data.today && <span className="ml-2 align-middle text-[13px] font-semibold text-primary">{t('cal.today')}</span>}
        </h2>

        {day.festivals.map((f) => (
          <Link key={f.id} to={`/app/studio/pack?festival=${f.id}`} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-[#E5735C]/10 p-3.5 hover:bg-[#E5735C]/15">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E5735C] text-white"><PGift weight="fill" className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-fg">{pick(f.name)}</span>
              <span className="block text-[13px] text-muted">{t('cal.festivalCta')}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-subtle" />
          </Link>
        ))}

        {day.plan.length > 0 && (
          <div className="space-y-2">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('cal.fromPlan')}</p>
            {day.plan.map((it) => <PlanTaskRow key={it.key} it={it} readOnly={!isThisWeek} />)}
          </div>
        )}
        {data.plan_soon && <p className="rounded-2xl bg-surface-2 p-3 text-[13.5px] text-muted">{t('cal.planSoon')}</p>}

        {day.posts.length > 0 && (
          <div className="space-y-2">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('cal.scheduled')}</p>
            {day.posts.map((p) => <PostCard key={p.id} item={p} />)}
          </div>
        )}

        {empty && !data.plan_soon && <p className="text-[14px] text-muted">{t('cal.nothing')}</p>}
        {upcoming && <AddToDay key={selected} date={selected} label={dayLabel} />}
      </section>

      {data.unscheduled.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-[18px] font-bold text-fg">{t('cal.unscheduledTitle')}</h2>
          <p className="text-[13.5px] text-muted">{upcoming ? t('cal.unscheduledSub', { day: dayLabel }) : t('cal.unscheduledPast')}</p>
          {data.unscheduled.map((p) => <PostCard key={p.id} item={p} day={upcoming ? { date: selected, label: dayLabel } : undefined} />)}
        </section>
      )}

      {data.unscheduled.length === 0 && data.days.every((d) => !d.posts.length) && (
        <Card className="p-5 text-center">
          <p className="text-muted">{t('cal.emptyAll')}</p>
          <ButtonLink to="/app/studio" className="mt-4">{t('studio.create')}</ButtonLink>
        </Card>
      )}
    </div>
  )
}
