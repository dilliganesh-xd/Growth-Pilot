import { ChartLineUp as PChartLineUp, Lock as PLock, Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Check, ChevronDown, Copy, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Generator, useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useCampaign } from '@/lib/queries'
import type { AiKind, CampaignData, CampaignGoal, CampaignItem, CampaignRow } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'
import { FestivalAlert, GOALS, GoalPicker, useDateRange } from '@/components/campaign'

const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']

function refresh(data: CampaignData) {
  queryClient.setQueryData(['campaign'], data)
  queryClient.invalidateQueries({ queryKey: ['home'] })
  queryClient.invalidateQueries({ queryKey: ['review'] })
}

function TaskAction({ item }: { item: CampaignItem }) {
  const { t, pick } = useT()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const topic = item.topic ? pick(item.topic) : ''
  if (item.done && item.tool !== 'message') return null
  if (item.tool === 'posters') {
    return <ButtonLink size="sm" className="mt-3" to={`/app/studio/posters?task=${item.key}${topic ? `&product=${encodeURIComponent(topic)}` : ''}`}>{t('campaign.open.posters')} <ArrowRight className="h-4 w-4" /></ButtonLink>
  }
  if (item.tool === 'pack') {
    return <ButtonLink size="sm" className="mt-3" to={`/app/studio/pack?task=${item.key}&festival=${item.festival}`}>{t('campaign.open.pack')} <ArrowRight className="h-4 w-4" /></ButtonLink>
  }
  if (item.tool === 'numbers') return <ButtonLink size="sm" variant="soft" className="mt-3" to="/app/checkin">{t('campaign.open.numbers')}</ButtonLink>
  if (item.tool === 'review') return <ButtonLink size="sm" variant="soft" className="mt-3" to="/app/month">{t('campaign.open.review')}</ButtonLink>
  if (item.tool === 'message' && item.message) {
    const text = pick(item.message)
    return (
      <div className="mt-3 rounded-2xl bg-surface-2 p-3">
        <p className="whitespace-pre-line text-sm leading-relaxed text-fg">{text}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={async () => { if (await copyText(text)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } }}>
            {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('studio.copy')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => shareOnWhatsApp(text)}><MessageCircle className="h-4 w-4 text-[#1F9D55]" /> {t('studio.shareWa')}</Button>
        </div>
        <p className="mt-2 text-xs text-muted">{t('campaign.messageHint')}</p>
      </div>
    )
  }
  const kind = item.ai_kind as AiKind | ''
  if (!kind) return null
  return (
    <>
      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 inline-flex h-9 items-center gap-1.5 text-sm font-semibold text-primary">
        <PSparkle weight="fill" className="h-4 w-4" /> {t('campaign.useAi')}
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="mt-3 border-t border-line pt-4">
          <Generator kind={kind} source={`campaign:${item.action}`} placeholder={t(`studio.kinds.${kind}.p`)} optional={OPTIONAL_TOPIC.includes(kind)} initialTopic={topic} />
        </div>
      )}
    </>
  )
}

function TaskCard({ item, onToggle, busy }: { item: CampaignItem; onToggle: () => void; busy: boolean }) {
  const { pick } = useT()
  const auto = item.tool === 'numbers' || item.tool === 'review'
  return (
    <Card className={cn('p-4 transition-colors', item.done && 'bg-success-soft/40')}>
      <div className="flex items-start gap-3">
        <button type="button" role="checkbox" aria-checked={item.done} aria-label={pick(item.title)} disabled={busy || auto} onClick={onToggle}
          className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 transition-colors', item.done ? 'border-success bg-success text-white' : 'border-line-strong hover:border-primary', auto && !item.done && 'border-dashed')}>
          {item.done && <Check className="h-4 w-4" strokeWidth={3} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className={cn('font-bold', item.done ? 'text-success line-through decoration-2' : 'text-fg')}>{pick(item.title)}</p>
          <p className="mt-0.5 text-sm text-muted">{pick(item.why)}</p>
          <TaskAction item={item} />
        </div>
      </div>
    </Card>
  )
}

function WeekBlock({ week, current, onToggle, busy }: { week: CampaignRow['weeks'][number]; current: boolean; onToggle: (i: CampaignItem) => void; busy: boolean }) {
  const { t } = useT()
  const range = useDateRange()
  const [open, setOpen] = useState(current)
  const done = week.items.filter((i) => i.done).length
  return (
    <section className={cn('rounded-card border p-3 sm:p-4', current ? 'border-primary/40 bg-primary-soft/20' : 'border-line')}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg font-extrabold', done === week.items.length ? 'bg-success text-white' : current ? 'bg-primary text-white' : 'bg-surface-3 text-fg')}>
          {done === week.items.length ? <Check className="h-5 w-5" strokeWidth={3} /> : week.number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-fg">{t(`campaign.themes.${week.number}`)}</span>
            {current && <Badge tone="brand">{t('campaign.thisWeek')}</Badge>}
          </span>
          <span className="block text-sm text-muted">{range(week.start, week.end)} · {t('campaign.weekDone', { n: done, total: week.items.length })}</span>
        </span>
        <ChevronDown className={cn('h-5 w-5 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ol className="mt-3 space-y-2.5">
          {week.items.map((it) => <li key={it.key}><TaskCard item={it} busy={busy} onToggle={() => onToggle(it)} /></li>)}
        </ol>
      )}
    </section>
  )
}

/** Campaign Studio: plan, create, run and review one campaign every 4 weeks. */
export default function Campaign() {
  const { t } = useT()
  const errText = useErrorText()
  const range = useDateRange()
  const { data, isLoading, isError, refetch } = useCampaign()
  const [changing, setChanging] = useState(false)

  const plan = useMutation({
    mutationFn: (goal: CampaignGoal) => api.post<CampaignData>('campaign', { goal }),
    onSuccess: (d) => {
      refresh(d)
      setChanging(false)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const toggle = useMutation({
    mutationFn: (item: CampaignItem) => api.post<CampaignData>('campaign/done', { key: item.key, done: !item.done }),
    onSuccess: refresh,
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-36" /><Skeleton className="h-72" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  if (!data.available) {
    return (
      <div>
        <PageHeader title={t('campaign.title')} sub={t('campaign.sub')} />
        <Card className="p-6 text-center">
          <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-bold">{t('campaign.needGrowth')}</h2>
          <p className="mt-1 text-muted">{t('campaign.needGrowthBody')}</p>
          <ButtonLink to="/plans" size="lg" className="mt-5">{t('home.unlockCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        </Card>
      </div>
    )
  }

  const cur = data.current
  if (!cur || changing) {
    return (
      <div className="space-y-5">
        <PageHeader title={t('campaign.title')} sub={t('campaign.planSub')} />
        {data.festival && <FestivalAlert f={data.festival} />}
        {data.last && !cur && (
          <ButtonLink to="/app/month" variant="secondary" block>{t('campaign.lastReview', { range: range(data.last.start, data.last.end) })}</ButtonLink>
        )}
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold">{t('campaign.goalTitle')}</h2>
          <p className="mb-4 text-sm text-muted">{t('campaign.goalSub')}</p>
          <GoalPicker initial={cur?.goal} busy={plan.isPending} cta={t('campaign.planCta')} onPick={(g) => plan.mutate(g)} />
          {changing && <Button variant="ghost" className="mt-2" block onClick={() => setChanging(false)}>{t('common.cancel', { defaultValue: 'Cancel' })}</Button>}
        </Card>
        <Card className="p-5">
          <h3 className="font-bold">{t('campaign.howTitle')}</h3>
          <ol className="mt-3 grid gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className="rounded-2xl bg-surface-2 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-primary">{t('campaign.weekN', { n })}</p>
                <p className="font-semibold text-fg">{t(`campaign.themes.${n}`)}</p>
                <p className="text-xs text-muted">{t(`campaign.themeBody.${n}`)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted">{t(data.level === 'beginner' ? 'campaign.sizeBeginner' : 'campaign.sizeIntermediate')}</p>
        </Card>
      </div>
    )
  }

  const pct = (cur.done_count / Math.max(1, cur.total)) * 100
  return (
    <div className="space-y-5">
      <PageHeader title={t('campaign.title')} sub={range(cur.start, cur.end)} />

      <Card className="relative overflow-hidden p-5">
        <div className="absolute -right-12 -top-16 h-40 w-40 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-2),transparent)]" aria-hidden />
        <div className="relative flex items-start gap-3">
          <IconTile icon={GOALS.find((g) => g.goal === cur.goal)!.icon} tone={GOALS.find((g) => g.goal === cur.goal)!.tone} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">{t('campaign.goalLabel')}</p>
            <h2 className="text-xl font-extrabold leading-snug">{t(`campaign.goals.${cur.goal}.t`)}</h2>
            {cur.done_count === 0 && <button type="button" className="mt-0.5 text-sm font-semibold text-primary hover:underline" onClick={() => setChanging(true)}>{t('campaign.changeGoal')}</button>}
          </div>
        </div>
        <div className="relative mt-4 flex items-center justify-between text-sm font-semibold">
          <span className="text-fg">{t('campaign.progress', { n: cur.done_count, total: cur.total })}</span>
          <span className="text-success">{Math.round(pct)}%</span>
        </div>
        <Progress value={pct} tone="leaf" className="relative mt-2" />
        {cur.festival && cur.festival.days >= 0 && <FestivalAlert f={cur.festival} className="relative mt-4" />}
      </Card>

      <div className="space-y-3">
        {cur.weeks.map((w) => (
          <WeekBlock key={w.number} week={w} current={w.number === cur.week_now} busy={toggle.isPending} onToggle={(i) => toggle.mutate(i)} />
        ))}
      </div>

      <ButtonLink to="/app/month" variant="secondary" block size="lg"><PChartLineUp weight="fill" className="h-5 w-5 text-accent" /> {t('campaign.openMonth')}</ButtonLink>
      {data.next && <p className="text-center text-sm text-muted">{t('campaign.nextReady', { range: range(data.next.start, data.next.end) })}</p>}
    </div>
  )
}
