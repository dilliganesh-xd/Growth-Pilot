import { BookOpenText as PBookOpenText, CalendarCheck as PCalendarCheck, Confetti as PConfetti, Lock as PLock, Sun as PSun } from '@phosphor-icons/react'
import { ArrowRight, Check, ChevronRight, Clock, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState, PageHeader } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { usePath } from '@/lib/queries'
import type { DayStatus, PathDay } from '@/lib/types'
import { cn } from '@/lib/utils'

function StatusIcon({ status, day }: { status: DayStatus; day: number }) {
  if (status === 'done') return <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-success text-white"><Check className="h-5 w-5" strokeWidth={3} /></span>
  if (status === 'open') return <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-base font-bold text-white ring-4 ring-primary-soft">{day}</span>
  if (status === 'tomorrow') return <IconTile icon={PSun} tone="sun" size="md" />
  return <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-bold text-subtle">{day}</span>
}

function DayRow({ d }: { d: PathDay }) {
  const { t, pick } = useT()
  const clickable = d.status === 'open' || d.status === 'done' || d.status === 'tomorrow'
  const inner = (
    <Card className={cn('relative flex items-center gap-4 p-4 transition-shadow', clickable && 'hover:shadow-pop', d.status === 'open' && 'border-primary/30 ring-2 ring-primary-soft')}>
      <StatusIcon status={d.status} day={d.day} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">
          {t('common.day', { n: d.day })} · {d.status === 'open' ? t('path.today') : t(`challenge.status.${d.status}`)}
        </p>
        <p className={cn('font-bold', d.status === 'locked' ? 'text-muted' : 'text-fg')}>{pick(d.title)}</p>
        {d.lesson && (
          <p className={cn('mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold', d.lesson.completed ? 'text-success' : 'text-primary')}>
            <PBookOpenText weight="fill" className="h-4 w-4" />
            {t(d.lesson.optional && !d.lesson.completed ? 'path.lessonOptional' : 'path.lessonFirst', { title: pick(d.lesson.title) })}
          </p>
        )}
      </div>
      <span className="hidden items-center gap-1 text-sm text-muted sm:flex"><Clock className="h-4 w-4" />{t('common.min', { n: d.minutes })}</span>
      {clickable ? <ChevronRight className="h-5 w-5 text-muted" /> : <Lock className="h-4 w-4 text-subtle" />}
    </Card>
  )
  return <li>{clickable ? <Link to={`/app/challenge/${d.day}`}>{inner}</Link> : inner}</li>
}

/** The whole course as one path: 4 weeks, one step a day. Each day = a short lesson (if any), then the task. */
export default function Path() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = usePath()

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const allDone = data.total > 0 && data.done_count === data.total
  const open = data.weeks.filter((w) => w.unlocked)
  const openDays = open.flatMap((w) => w.days)
  const openDone = openDays.filter((d) => d.status === 'done').length

  return (
    <div>
      <PageHeader title={t('path.title')} sub={t('path.sub')} />

      <Card className="p-5">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-fg">{t('path.progress', { n: openDone, total: openDays.length })}</span>
          <span className="text-success">{Math.round((openDone / Math.max(1, openDays.length)) * 100)}%</span>
        </div>
        <Progress value={(openDone / Math.max(1, openDays.length)) * 100} tone="leaf" className="mt-2" />
        {data.current?.status === 'open' && (
          <ButtonLink to={`/app/challenge/${data.current.day}`} className="mt-4" block>
            {t('path.continueDay', { n: data.current.day })} <ArrowRight className="h-5 w-5" />
          </ButtonLink>
        )}
        {data.current?.status === 'tomorrow' && <p className="mt-3 text-sm font-medium text-success">{t('home.tomorrow', { day: data.current.day })}</p>}
      </Card>

      {allDone && (
        <Card className="mt-4 border-success/30 bg-success-soft p-6 text-center">
          <IconTile icon={PConfetti} tone="leaf" size="xl" className="mx-auto" />
          <h2 className="mt-3 text-xl font-extrabold">{t('path.allDoneTitle')}</h2>
          <p className="mt-1 text-muted">{t('path.allDoneBody')}</p>
          <ButtonLink to="/app/checkin" className="mt-4">{t('home.checkinCta')}</ButtonLink>
        </Card>
      )}

      {data.weeks.map((w, i) => (
        <section key={w.number} className="mt-8">
          <p className="label-mono text-primary">{t('common.week', { n: w.number })}</p>
          <h2 className="mt-1 text-xl font-extrabold">{pick(w.title)}</h2>
          <p className="mt-0.5 text-sm text-muted">{pick(w.goal)}</p>
          {!w.unlocked && i > 0 && !data.weeks[i - 1].unlocked ? null : !w.unlocked ? (
            <Card className="mt-3 flex items-center gap-4 border-primary/25 bg-primary-soft/40 p-5">
              <IconTile icon={PLock} tone="brand" size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{t('path.lockedTitle')}</h3>
                <p className="text-sm text-muted">{t('path.lockedBody')}</p>
              </div>
              <ButtonLink to="/plans" size="sm">{t('home.unlockCta')}</ButtonLink>
            </Card>
          ) : null}
          <ol className="mt-3 space-y-3">
            {w.days.map((d) => <DayRow key={d.day} d={d} />)}
          </ol>
        </section>
      ))}

      <Link to="/app/week" className="group mt-8 block">
        <Card className="flex items-center gap-4 border-primary/25 p-5 transition-shadow group-hover:shadow-pop">
          <IconTile icon={PCalendarCheck} tone="brand" size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="font-bold">{t('path.afterTitle')}</h3>
            <p className="text-sm text-muted">{t('path.afterBody')}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Card>
      </Link>
    </div>
  )
}
