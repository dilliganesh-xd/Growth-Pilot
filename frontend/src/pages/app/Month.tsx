import { ChartLineUp as PChartLineUp, Lightbulb as PLightbulb, Lock as PLock } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Check, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Input, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { queryClient, useCampaign, useReview } from '@/lib/queries'
import type { CampaignData, CampaignGoal, ReviewData } from '@/lib/types'
import { cn, inr } from '@/lib/utils'
import { GoalPicker, useDateRange } from '@/components/campaign'

function Change({ now, before }: { now: number | null | undefined; before: number | null | undefined }) {
  const { t } = useT()
  if (now == null || before == null) return null
  if (before === 0) return now > 0 ? <span className="text-xs font-semibold text-success">{t('month.new')}</span> : null
  const pct = Math.round(((now - before) / before) * 100)
  const up = pct >= 0
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-semibold', up ? 'text-success' : 'text-danger')}>
      {up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
      {t('month.vsLast', { pct: `${up ? '+' : ''}${pct}%` })}
    </span>
  )
}

function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 font-display text-[28px] font-extrabold leading-none text-fg">{value}</p>
      <div className="mt-1.5 min-h-4">{children}</div>
    </Card>
  )
}

/** Enquiries and sales for each of the 4 weeks, as plain bars. */
function WeekBars({ weeks }: { weeks: ReviewData['weeks'] }) {
  const { t } = useT()
  const max = Math.max(1, ...weeks.map((w) => w.numbers?.enquiries ?? 0))
  return (
    <div>
      <div className="flex h-36 items-end gap-3" role="img" aria-label={t('month.barsLabel')}>
        {weeks.map((w) => {
          const e = w.numbers?.enquiries ?? 0
          const s = w.numbers?.sales ?? 0
          return (
            <div key={w.number} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs font-semibold text-fg">{w.numbers ? e : '–'}</span>
              <div className="relative w-full max-w-14 rounded-t-xl bg-primary/25" style={{ height: `${(e / max) * 100}%`, minHeight: w.numbers ? 6 : 2 }}>
                <div className="absolute inset-x-0 bottom-0 rounded-t-xl bg-success" style={{ height: e ? `${(Math.min(s, e) / e) * 100}%` : 0 }} />
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-3">
        {weeks.map((w) => <span key={w.number} className="flex-1 text-center text-xs text-muted">{t('campaign.weekN', { n: w.number })}</span>)}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary/25" /> {t('week.enquiries')}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-success" /> {t('week.sales')}</span>
      </div>
    </div>
  )
}

/** Improve: what these 4 weeks did, in 10 seconds, then plan the next 4. */
export default function Month() {
  const { t } = useT()
  const errText = useErrorText()
  const navigate = useNavigate()
  const range = useDateRange()
  const camp = useCampaign()
  const { data, isLoading, isError, error, refetch } = useReview()
  const [orders, setOrders] = useState('')

  useEffect(() => {
    if (data) setOrders(data.orders_inr != null ? String(data.orders_inr) : '')
  }, [data?.orders_inr]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<ReviewData>('campaign/review', body),
    onSuccess: (r) => {
      queryClient.setQueryData(['review'], r)
      queryClient.invalidateQueries({ queryKey: ['campaign'] })
      queryClient.invalidateQueries({ queryKey: ['home'] })
    },
    onError: (e) => toast.error(errText(e)),
  })
  const next = useMutation({
    mutationFn: (goal: CampaignGoal) => api.post<CampaignData>('campaign/next', { goal }),
    onSuccess: async () => {
      if (data && !data.campaign.reviewed) await api.post('campaign/review', { reviewed: true }).catch(() => undefined)
      ;['campaign', 'review', 'home'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }))
      toast.success(t('month.nextPlanned'))
      navigate('/app/campaign')
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading || camp.isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-28" /><Skeleton className="h-60" /></div>
  if (camp.data && !camp.data.available) {
    return (
      <div>
        <PageHeader title={t('month.title')} />
        <Card className="p-6 text-center">
          <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-bold">{t('campaign.needGrowth')}</h2>
          <ButtonLink to="/plans" size="lg" className="mt-5">{t('home.unlockCta')}</ButtonLink>
        </Card>
      </div>
    )
  }
  if (error instanceof ApiError && error.code === 'no_campaign') {
    return (
      <div>
        <PageHeader title={t('month.title')} sub={t('month.sub')} />
        <Card className="p-6 text-center">
          <IconTile icon={PChartLineUp} tone="accent" size="xl" className="mx-auto" />
          <p className="mt-4 font-bold">{t('month.noCampaign')}</p>
          <ButtonLink to="/app/campaign" size="lg" className="mt-5">{t('campaign.planCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        </Card>
      </div>
    )
  }
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const c = data.campaign
  const ins = data.insight
  const insightText = t(`month.insight.${ins.key}`, ins as unknown as Record<string, unknown>)
  const hasNumbers = data.weeks.some((w) => w.numbers)

  return (
    <div className="space-y-5">
      <PageHeader title={t('month.title')} sub={`${t(`campaign.goals.${c.goal}.t`)} · ${range(c.start, c.end)}`} />

      <Card className="flex items-start gap-3 border-accent/30 bg-gradient-to-br from-accent-soft via-surface to-surface p-5">
        <IconTile icon={PLightbulb} tone="accent" size="md" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-accent">{t('month.insightLabel')}</p>
          <p className="mt-1 font-semibold leading-snug text-fg">{insightText}</p>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Stat label={t('month.tasks')} value={`${c.done_count}/${c.total}`}>
          <span className="text-xs text-muted">{t('month.tasksSub')}</span>
        </Stat>
        <Stat label={t('week.enquiries')} value={data.totals ? String(data.totals.enquiries) : '–'}>
          <Change now={data.totals?.enquiries} before={data.prev_totals?.enquiries} />
        </Stat>
        <Stat label={t('week.sales')} value={data.totals ? String(data.totals.sales) : '–'}>
          <Change now={data.totals?.sales} before={data.prev_totals?.sales} />
        </Stat>
        <Stat label={t('home.scoreCard')} value={data.score ? String(data.score.now) : '–'}>
          {data.score && data.score.now !== data.score.before && (
            <span className={cn('text-xs font-semibold', data.score.now > data.score.before ? 'text-success' : 'text-danger')}>
              {t('month.points', { n: `${data.score.now > data.score.before ? '+' : ''}${data.score.now - data.score.before}` })}
            </span>
          )}
        </Stat>
      </div>

      <Card className="p-5">
        <h2 className="font-bold">{t('month.orders')}</h2>
        <p className="text-sm text-muted">{t('month.ordersSub')}</p>
        <div className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted">₹</span>
            <Input inputMode="numeric" value={orders} onChange={(e) => setOrders(e.target.value.replace(/\D/g, '').slice(0, 9))} className="pl-8" aria-label={t('month.orders')} placeholder="0" />
          </div>
          <Button onClick={() => save.mutate({ orders_inr: orders })} disabled={save.isPending || orders === String(data.orders_inr ?? '')}>{t('common.save', { defaultValue: 'Save' })}</Button>
        </div>
        {data.orders_inr != null && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg">
            {inr(data.orders_inr)} <Change now={data.orders_inr} before={data.prev_orders_inr} />
          </p>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="font-bold">{t('month.weeksTitle')}</h2>
        <div className="mt-4"><WeekBars weeks={data.weeks} /></div>
        {!hasNumbers && <p className="mt-3 text-sm text-muted">{t('month.noNumbers')}</p>}
        <ButtonLink to="/app/checkin" variant="soft" size="sm" className="mt-3">{t('campaign.open.numbers')}</ButtonLink>
      </Card>

      <Card className="p-5">
        <h2 className="font-bold">{t('month.postsTitle')}</h2>
        <p className="text-sm text-muted">{t('month.postsSub')}</p>
        {data.posts.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-sm text-muted">{t('month.noPosts')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.posts.map((p) => (
              <li key={p.id} className={cn('flex items-start gap-3 rounded-2xl border p-3', p.worked ? 'border-success/40 bg-success-soft/40' : 'border-line')}>
                <div className="min-w-0 flex-1">
                  {p.label && <p className="text-xs font-bold uppercase tracking-wide text-muted">{p.label}</p>}
                  <p className="line-clamp-2 text-sm text-fg">{p.text}</p>
                </div>
                <button type="button" aria-pressed={p.worked} disabled={save.isPending} onClick={() => save.mutate({ worked: { [p.id]: !p.worked } })}
                  className={cn('inline-flex h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold', p.worked ? 'border-success bg-success text-white' : 'border-line text-fg hover:border-success/50')}>
                  {p.worked && <Check className="h-3.5 w-3.5" strokeWidth={3} />} {t('month.worked')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5 sm:p-6">
        {data.next ? (
          <>
            <h2 className="text-lg font-bold">{t('month.nextReadyTitle')}</h2>
            <p className="mt-1 text-muted">{t('campaign.nextReady', { range: range(data.next.start, data.next.end) })}</p>
            <ButtonLink to="/app/campaign" variant="soft" className="mt-4">{t('campaign.back')}</ButtonLink>
          </>
        ) : (
          <>
            <h2 className="text-lg font-bold">{t('month.nextTitle')}</h2>
            <p className="mb-4 text-sm text-muted">{t('month.nextSub')}</p>
            <GoalPicker initial={c.goal} busy={next.isPending} cta={t('month.nextCta')} onPick={(g) => next.mutate(g)} />
          </>
        )}
        {!c.reviewed && (
          <Button variant="ghost" block className="mt-2" disabled={save.isPending} onClick={() => save.mutate({ reviewed: true })}>{t('month.markRead')}</Button>
        )}
      </Card>
    </div>
  )
}
