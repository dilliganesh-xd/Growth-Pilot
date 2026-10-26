import {
  CalendarStar as PCalendarStar, HeartStraight as PHeartStraight, Images as PImages, Lock as PLock, MapPin as PMapPin,
  Package as PPackage, Scissors as PScissors, UsersThree as PUsersThree,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Check, ChevronRight } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { TaskAction } from '@/components/campaign'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge, Card, IconTile, Progress, Skeleton, type AppIcon } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useCheckout } from '@/lib/checkout'
import { queryClient, usePack, usePacks } from '@/lib/queries'
import type { PackRow, PackTaskRow } from '@/lib/types'
import { cn, inr } from '@/lib/utils'

export const PACK_ICONS: Record<string, AppIcon> = {
  calendar: PCalendarStar, images: PImages, map: PMapPin, rings: PHeartStraight, users: PUsersThree, scissors: PScissors,
}
const COLORS: Record<string, string> = {
  calendar: 'var(--a-offers)', images: 'var(--a-social)', map: 'var(--a-online)', rings: 'var(--pink)', users: 'var(--a-repeat)', scissors: 'var(--accent)',
}

function StateBadge({ p }: { p: PackRow }) {
  const { t } = useT()
  if (p.state === 'included') return <Badge tone="leaf">{t('packs.included')}</Badge>
  if (p.state === 'owned') return <Badge tone="leaf">{t('packs.owned')}</Badge>
  if (p.state === 'soon') return <Badge tone="muted">{t('common.soon')}</Badge>
  return <span className="font-display text-lg font-extrabold text-fg">{p.price_inr != null ? inr(p.price_inr) : ''}</span>
}

/** Business Packs: ready task sets, bought once (or included in the plan). */
export default function Packs() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = usePacks()
  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  return (
    <div className="space-y-4">
      <PageHeader title={t('packs.title')} sub={t('packs.sub')} />
      {data.packs.map((p) => (
        <Link key={p.code} to={p.state === 'soon' ? '#' : `/app/packs/${p.code}`} aria-disabled={p.state === 'soon'}
          className={cn('group block', p.state === 'soon' && 'pointer-events-none opacity-60')}>
          <Card className="flex items-start gap-4 p-5 transition-shadow group-hover:shadow-pop">
            <IconTile icon={PACK_ICONS[p.icon] ?? PPackage} color={COLORS[p.icon]} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-bold leading-snug text-fg">{pick(p.name)}</h2>
                <StateBadge p={p} />
              </div>
              <p className="mt-1 text-sm text-muted">{pick(p.summary)}</p>
              {p.state !== 'soon' && <p className="mt-2 text-xs font-semibold text-subtle">{t('packs.steps', { n: p.tasks_count })}</p>}
            </div>
            {p.state !== 'soon' && <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted" />}
          </Card>
        </Link>
      ))}
      <p className="text-center text-sm text-muted">{t('packs.proNote')}</p>
    </div>
  )
}

function PackTask({ code, task, unlocked, onToggle, busy }: { code: string; task: PackTaskRow; unlocked: boolean; onToggle: () => void; busy: boolean }) {
  const { pick } = useT()
  return (
    <Card className={cn('p-4', task.done && 'bg-success-soft/40')}>
      <div className="flex items-start gap-3">
        {unlocked ? (
          <button type="button" role="checkbox" aria-checked={!!task.done} aria-label={pick(task.title)} disabled={busy} onClick={onToggle}
            className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2', task.done ? 'border-success bg-success text-white' : 'border-line-strong hover:border-primary')}>
            {task.done && <Check className="h-4 w-4" strokeWidth={3} />}
          </button>
        ) : <PLock className="mt-1 h-5 w-5 shrink-0 text-subtle" />}
        <div className="min-w-0 flex-1">
          <p className={cn('font-bold', task.done ? 'text-success line-through decoration-2' : 'text-fg')}>{pick(task.title)}</p>
          {task.why && <p className="mt-0.5 text-sm text-muted">{pick(task.why)}</p>}
          {unlocked && <TaskAction item={task} params={`pack=${code}&ptask=${task.id}`} source={`pack:${code}`} />}
        </div>
      </div>
    </Card>
  )
}

export function PackDetail() {
  const { t, pick } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { code = '' } = useParams()
  const { data, isLoading, isError, refetch } = usePack(code)
  const checkout = useCheckout(() => {
    toast.success(t('packs.bought'))
    queryClient.invalidateQueries({ queryKey: ['pack', code] })
  })
  const toggle = useMutation({
    mutationFn: (task: PackTaskRow) => api.post<PackRow>(`packs/${code}/done`, { task: task.id, done: !task.done }),
    onSuccess: (p) => {
      queryClient.setQueryData(['pack', code], p)
      queryClient.invalidateQueries({ queryKey: ['packs'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-40" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const unlocked = data.state === 'included' || data.state === 'owned'
  const tasks = data.tasks ?? []
  return (
    <div className="space-y-4 pb-6">
      <button type="button" onClick={() => nav('/app/packs')} className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
        <ArrowLeft className="h-4 w-4" /> {t('packs.title')}
      </button>
      <Card className="p-5">
        <div className="flex items-start gap-4">
          <IconTile icon={PACK_ICONS[data.icon] ?? PPackage} color={COLORS[data.icon]} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold leading-tight">{pick(data.name)}</h1>
            <p className="mt-1 text-muted">{pick(data.summary)}</p>
          </div>
        </div>
        {unlocked ? (
          <>
            <div className="mt-4 flex items-center justify-between text-sm font-semibold">
              <span>{t('packs.progress', { n: data.done_count ?? 0, total: tasks.length })}</span>
              <StateBadge p={data} />
            </div>
            <Progress value={((data.done_count ?? 0) / Math.max(1, tasks.length)) * 100} tone="leaf" className="mt-2" />
          </>
        ) : data.state === 'buy' && data.price_inr != null && (
          <Button size="lg" block className="mt-5" loading={checkout.busy} onClick={() => checkout.buy(data.code, pick(data.name), t('packs.oneTime'))}>
            {t('packs.buy', { price: inr(data.price_inr) })}
          </Button>
        )}
      </Card>
      {!unlocked && <p className="text-sm font-semibold text-muted">{t('packs.inside', { n: tasks.length })}</p>}
      <ol className="space-y-2.5">
        {tasks.map((task) => (
          <li key={task.id}><PackTask code={data.code} task={task} unlocked={unlocked} busy={toggle.isPending} onToggle={() => toggle.mutate(task)} /></li>
        ))}
      </ol>
      {checkout.sheet}
    </div>
  )
}
