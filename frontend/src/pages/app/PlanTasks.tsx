import { Confetti as PConfetti, Lock as PLock } from '@phosphor-icons/react'
import { ArrowRight, ChevronRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState, PageHeader } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { usePlanTasks } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { StatusIcon } from './Challenge'

/** Weeks 2-4 of the Growth plan: one small task a day, after the 7-day challenge. */
export default function PlanTasks() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = usePlanTasks()

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const allDone = data.total > 0 && data.done_count === data.total

  return (
    <div>
      <PageHeader title={t('plan.title')} sub={t('plan.sub')} />

      {!data.unlocked ? (
        <Card className="p-6 text-center">
          <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-bold">{t('plan.lockedTitle')}</h2>
          <p className="mt-1 text-muted">{t('plan.lockedBody')}</p>
          <ButtonLink to="/plans" size="lg" className="mt-5">{t('home.unlockCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        </Card>
      ) : !data.challenge_completed ? (
        <Card className="p-5">
          <p className="text-muted">{t('plan.afterChallenge')}</p>
          <ButtonLink to="/app/challenge" variant="secondary" className="mt-4">{t('home.seeDays')} <ArrowRight className="h-4 w-4" /></ButtonLink>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="text-fg">{t('plan.tasksDone', { n: data.done_count, total: data.total })}</span>
            <span className="text-success">{Math.round((data.done_count / data.total) * 100)}%</span>
          </div>
          <Progress value={(data.done_count / data.total) * 100} tone="leaf" className="mt-2" />
        </Card>
      )}

      {allDone && (
        <Card className="mt-4 border-success/30 bg-success-soft p-6 text-center">
          <IconTile icon={PConfetti} tone="leaf" size="xl" className="mx-auto" />
          <h2 className="mt-3 text-xl font-extrabold">{t('plan.allDoneTitle')}</h2>
          <p className="mt-1 text-muted">{t('plan.allDoneBody')}</p>
          <ButtonLink to="/app/checkin" className="mt-4">{t('home.checkinCta')}</ButtonLink>
        </Card>
      )}

      {data.weeks.map((w) => (
        <section key={w.number} className="mt-7">
          <p className="label-mono text-primary">{t('plan.weekLabel', { n: w.number })}</p>
          <h2 className="mt-1 text-xl font-extrabold">{pick(w.title)}</h2>
          <p className="mt-0.5 text-sm text-muted">{pick(w.goal)}</p>
          <ol className="relative mt-3 space-y-3">
            <span className="absolute bottom-6 left-[42px] top-6 w-0.5 bg-line" aria-hidden />
            {w.tasks.map((d, i) => {
              const clickable = data.unlocked && (d.status === 'open' || d.status === 'done' || d.status === 'tomorrow')
              const inner = (
                <Card className={cn('relative flex items-center gap-4 p-4 transition-shadow', clickable && 'hover:shadow-pop', d.status === 'open' && 'border-primary/30 ring-2 ring-primary-soft')}>
                  <StatusIcon status={d.status} day={i + 1} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('plan.taskN', { n: i + 1 })} · {t(`challenge.status.${d.status}`)}</p>
                    <p className={cn('font-bold', d.status === 'locked' ? 'text-muted' : 'text-fg')}>{pick(d.title)}</p>
                  </div>
                  <span className="hidden items-center gap-1 text-sm text-muted sm:flex"><Clock className="h-4 w-4" />{t('common.min', { n: d.minutes })}</span>
                  {clickable && <ChevronRight className="h-5 w-5 text-muted" />}
                </Card>
              )
              return <li key={d.day}>{clickable ? <Link to={`/app/challenge/${d.day}`}>{inner}</Link> : inner}</li>
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
