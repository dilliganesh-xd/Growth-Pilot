import { Confetti as PConfetti } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Check, ChevronRight, Clock, Lock } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Progress, Skeleton, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll, useChallenge } from '@/lib/queries'
import type { ChallengeState, DayStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Lock as PLock, Sun as PSun } from '@phosphor-icons/react'

export function StatusIcon({ status, day }: { status: DayStatus; day: number }) {
  if (status === 'done') return <span className="grid h-11 w-11 place-items-center rounded-full bg-success text-white"><Check className="h-5 w-5" strokeWidth={3} /></span>
  if (status === 'open') return <span className="grid h-11 w-11 place-items-center rounded-full bg-primary text-base font-bold text-white ring-4 ring-primary-soft">{day}</span>
  if (status === 'tomorrow') return <IconTile icon={PSun} tone="sun" size="md" />
  return <span className="grid h-11 w-11 place-items-center rounded-full bg-surface-2 text-subtle"><Lock className="h-[18px] w-[18px]" /></span>
}

export default function Challenge() {
  const { t, pick } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data, isLoading, isError, refetch } = useChallenge()

  const start = useMutation({
    mutationFn: () => api.post<ChallengeState>('challenge/start'),
    onSuccess: async () => {
      await refreshAll()
      nav('/app/challenge/1')
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  return (
    <div>
      <PageHeader title={t('challenge.title')} sub={t('challenge.sub')} />

      {!data.unlocked ? (
        <Card className="p-6 text-center">
          <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-bold">{t('home.lockedTitle')}</h2>
          <p className="mt-1 text-muted">{t('home.lockedBody')}</p>
          <ButtonLink to="/plans" size="lg" className="mt-5">{t('home.unlockCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        </Card>
      ) : !data.started ? (
        <Card className="p-6">
          <p className="text-muted">{t('results.challengeBody')}</p>
          <Button size="lg" variant="success" className="mt-5" loading={start.isPending} onClick={() => start.mutate()}>
            {t('challenge.start')} <ArrowRight className="h-5 w-5" />
          </Button>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="text-fg">{t('challenge.daysDone', { n: data.done_count, total: data.total })}</span>
            <span className="text-success">{Math.round((data.done_count / data.total) * 100)}%</span>
          </div>
          <Progress value={(data.done_count / data.total) * 100} tone="leaf" className="mt-2" />
        </Card>
      )}

      {data.completed && (
        <Card className="mt-4 border-success/30 bg-success-soft p-6 text-center">
          <IconTile icon={PConfetti} tone="leaf" size="xl" className="mx-auto" />
          <h2 className="mt-3 text-xl font-extrabold">{t('challenge.allDoneTitle')}</h2>
          <p className="mt-1 text-muted">{t('challenge.allDoneBody')}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <ButtonLink to="/app/plan">{t('plan.link')} <ArrowRight className="h-4 w-4" /></ButtonLink>
            <ButtonLink to="/app/content" variant="secondary">{t('me.contentLink')}</ButtonLink>
            {data.paywall_due && <ButtonLink to="/plans">{t('home.paywallCta')}</ButtonLink>}
          </div>
        </Card>
      )}

      <ol className="relative mt-5 space-y-3">
        <span className="absolute bottom-6 left-[42px] top-6 w-0.5 bg-line" aria-hidden />
        {data.days.map((d) => {
          const clickable = data.started && (d.status === 'open' || d.status === 'done' || d.status === 'tomorrow')
          const inner = (
            <Card className={cn('relative flex items-center gap-4 p-4 transition-shadow', clickable && 'hover:shadow-pop', d.status === 'open' && 'border-primary/30 ring-2 ring-primary-soft')}>
              <StatusIcon status={d.status} day={d.day} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('common.day', { n: d.day })} · {t(`challenge.status.${d.status}`)}</p>
                <p className={cn('font-bold', d.status === 'locked' ? 'text-muted' : 'text-fg')}>{pick(d.title)}</p>
              </div>
              <span className="hidden items-center gap-1 text-sm text-muted sm:flex"><Clock className="h-4 w-4" />{t('common.min', { n: d.minutes })}</span>
              {clickable && <ChevronRight className="h-5 w-5 text-muted" />}
            </Card>
          )
          return <li key={d.day}>{clickable ? <Link to={`/app/challenge/${d.day}`}>{inner}</Link> : inner}</li>
        })}
      </ol>
    </div>
  )
}
