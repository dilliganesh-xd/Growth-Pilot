import { CalendarCheck as PCalendarCheck, ChartLineUp as PChartLineUp, Lock as PLock, Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Generator, useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useWeek } from '@/lib/queries'
import type { AiKind, WeekData, WeekItem, WeekNumbers } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']

function Numbers({ n }: { n: WeekNumbers }) {
  const { t } = useT()
  const cells: [string, number | null][] = [['week.enquiries', n.enquiries], ['week.sales', n.sales], ['week.repeat', n.repeat_customers]]
  return (
    <div className="grid grid-cols-3 gap-2">
      {cells.map(([k, v]) => (
        <div key={k} className="rounded-2xl bg-surface-2 p-3 text-center">
          <p className="font-display text-2xl font-extrabold text-fg">{v ?? '–'}</p>
          <p className="text-xs leading-tight text-muted">{t(k)}</p>
        </div>
      ))}
    </div>
  )
}

function ItemCard({ item, onToggle, busy }: { item: WeekItem; onToggle: () => void; busy: boolean }) {
  const { t, pick } = useT()
  const [open, setOpen] = useState(false)
  const kind = item.ai_kind as AiKind | ''
  return (
    <Card className={cn('p-4 transition-colors', item.done && 'bg-success-soft/40')}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={item.done}
          aria-label={pick(item.title)}
          disabled={busy}
          onClick={onToggle}
          className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 transition-colors', item.done ? 'border-success bg-success text-white' : 'border-line-strong hover:border-primary')}
        >
          {item.done && <Check className="h-4 w-4" strokeWidth={3} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className={cn('font-bold', item.done ? 'text-success line-through decoration-2' : 'text-fg')}>{pick(item.title)}</p>
          <p className="mt-0.5 text-sm text-muted">{pick(item.why)}</p>
          {kind && !item.done && (
            <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 inline-flex h-9 items-center gap-1.5 text-sm font-semibold text-primary">
              <PSparkle weight="fill" className="h-4 w-4" /> {t('week.useAi')}
              <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
            </button>
          )}
        </div>
      </div>
      {open && kind && (
        <div className="mt-3 border-t border-line pt-4">
          <Generator kind={kind} source={`week:${item.key}`} placeholder={t(`studio.kinds.${kind}.p`)} optional={OPTIONAL_TOPIC.includes(kind)} initialTopic={item.topic ? pick(item.topic) : ''} />
        </div>
      )}
    </Card>
  )
}

/** Run: this week's plan after the 4-week path. Improve: the owner's numbers shape the next one. */
export default function Week() {
  const { t, lang } = useT()
  const errText = useErrorText()
  const { data, isLoading, isError, refetch } = useWeek()

  const toggle = useMutation({
    mutationFn: (item: WeekItem) => api.post<WeekData>('week/done', { key: item.key, done: !item.done }),
    onSuccess: (w) => {
      queryClient.setQueryData(['week'], w)
      queryClient.invalidateQueries({ queryKey: ['home'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-28" /><Skeleton className="h-72" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  if (!data.available) {
    return (
      <div>
        <PageHeader title={t('week.title')} sub={t('week.sub')} />
        <Card className="p-6 text-center">
          <IconTile icon={data.reason === 'plan' ? PLock : PCalendarCheck} tone="brand" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-bold">{data.reason === 'plan' ? t('week.needGrowth') : t('week.afterPath')}</h2>
          <p className="mt-1 text-muted">{data.reason === 'plan' ? t('week.needGrowthBody') : t('week.afterPathBody')}</p>
          <ButtonLink to={data.reason === 'plan' ? '/plans' : '/app/plan'} size="lg" className="mt-5">
            {data.reason === 'plan' ? t('home.unlockCta') : t('path.back')} <ArrowRight className="h-5 w-5" />
          </ButtonLink>
        </Card>
      </div>
    )
  }

  const range = data.week_end
    ? `${new Date(data.week_start).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'short' })} – ${new Date(data.week_end).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'short' })}`
    : ''
  return (
    <div className="space-y-5">
      <PageHeader title={t('week.title')} sub={`${t('week.sub')} ${range}`} />

      <Card className="p-5">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-fg">{t('week.progress', { n: data.done_count, total: data.total })}</span>
          <span className="text-success">{Math.round((data.done_count / Math.max(1, data.total)) * 100)}%</span>
        </div>
        <Progress value={(data.done_count / Math.max(1, data.total)) * 100} tone="leaf" className="mt-2" />
      </Card>

      <ol className="space-y-3">
        {data.items.map((it) => (
          <li key={it.key}><ItemCard item={it} busy={toggle.isPending} onToggle={() => toggle.mutate(it)} /></li>
        ))}
      </ol>

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={PChartLineUp} tone="accent" size="md" />
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">{t('week.numbersTitle')}</h2>
            <p className="text-sm text-muted">{t('week.numbersSub')}</p>
          </div>
        </div>
        {data.numbers || data.last_numbers ? (
          <div className="mt-4"><Numbers n={(data.numbers ?? data.last_numbers)!} /></div>
        ) : null}
        {!data.numbers && <ButtonLink to="/app/checkin" variant="soft" className="mt-4">{t('week.addNumbers')}</ButtonLink>}
      </Card>
    </div>
  )
}
