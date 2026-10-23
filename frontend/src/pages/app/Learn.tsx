import { ArrowRight, CheckCircle2, Clock, Lock, PlayCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState, PageHeader } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Badge, Card, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useLearn } from '@/lib/queries'
import { cn } from '@/lib/utils'

export default function Learn() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = useLearn()

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /><Skeleton className="h-72" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const next = data.lessons.find((l) => !l.completed && !l.locked)
  const done = data.lessons.filter((l) => l.completed).length

  return (
    <div>
      <PageHeader title={t('learn.title')} sub={t('learn.sub')} />

      <Card className="mb-6 p-5">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-fg">{t('home.lessonsDone', { n: done, total: data.lessons.length })}</span>
          <span className="text-success">{Math.round((done / Math.max(1, data.lessons.length)) * 100)}%</span>
        </div>
        <Progress value={(done / Math.max(1, data.lessons.length)) * 100} tone="leaf" className="mt-2" />
      </Card>

      {next && (
        <Card className="mb-8 overflow-hidden border-2 border-primary p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-success">{t('learn.nextLesson')}</p>
          <h2 className="mt-1 text-xl font-extrabold">{pick(next.title)}</h2>
          <p className="mt-1 text-muted">{pick(next.summary)}</p>
          <ButtonLink to={`/app/learn/${next.slug}`} size="lg" className="mt-4">
            <PlayCircle className="h-5 w-5" /> {next.started ? t('learn.continue') : t('learn.start')} · {t('common.min', { n: next.minutes })}
          </ButtonLink>
        </Card>
      )}

      <div className="space-y-8">
        {data.weeks.map((w) => {
          const lessons = data.lessons.filter((l) => l.week === w.number)
          return (
            <section key={w.number}>
              <p className="text-xs font-bold uppercase tracking-wide text-success">{t('common.week', { n: w.number })}</p>
              <h2 className="text-lg font-bold">{pick(w.title)}</h2>
              <p className="text-sm text-muted">{pick(w.goal)}</p>
              <ul className="mt-3 space-y-2.5">
                {lessons.map((l) => (
                  <li key={l.slug}>
                    <Link to={`/app/learn/${l.slug}`} className="group block">
                      <Card className={cn('flex items-center gap-4 p-4 transition-shadow group-hover:shadow-pop', l.locked && 'bg-surface-2/50')}>
                        <span
                          className={cn(
                            'grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-sm font-bold',
                            l.completed ? 'bg-success text-white' : l.locked ? 'bg-surface text-subtle' : 'bg-primary-soft text-primary',
                          )}
                        >
                          {l.completed ? <CheckCircle2 className="h-5 w-5" /> : l.locked ? <Lock className="h-[18px] w-[18px]" /> : l.order}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={cn('font-bold', l.locked ? 'text-fg/85' : 'text-fg')}>{pick(l.title)}</p>
                          <p className="flex items-center gap-1 text-sm text-muted">
                            {l.day && <span className="font-semibold text-primary">{t('common.day', { n: l.day })} ·</span>}
                            <Clock className="h-3.5 w-3.5" />{t('common.min', { n: l.minutes })}
                          </p>
                        </div>
                        {l.lock === 'plan' ? (
                          <Badge tone="brand">{t(`tiers.${l.min_tier}`)}</Badge>
                        ) : l.lock === 'day' ? (
                          <Badge tone="muted">{t('path.opensOn', { n: l.day })}</Badge>
                        ) : l.completed ? (
                          <Badge tone="leaf">{t('learn.completed')}</Badge>
                        ) : (
                          <ArrowRight className="h-5 w-5 text-muted transition-transform group-hover:translate-x-0.5" />
                        )}
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
