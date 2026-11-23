import { CalendarCheck as PCalendarCheck, Confetti as PConfetti, Lock as PLock } from '@phosphor-icons/react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState, PageHeader } from '@/components/layout'
import { RoadMap } from '@/components/roadmap'
import { ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { usePath } from '@/lib/queries'

/** The whole course as a road: one stop a day. Today's stop is open, the rest unlock one by one. */
export default function Path() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = usePath()

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-24" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const allDone = data.total > 0 && data.done_count === data.total
  const openDays = data.weeks.filter((w) => w.unlocked).flatMap((w) => w.days)
  const openDone = openDays.filter((d) => d.status === 'done').length

  return (
    <div className="pb-6">
      <PageHeader title={t('path.title')} sub={t('roadmap.sub')} />

      <Card className="p-5">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-fg">{t('path.progress', { n: openDone, total: openDays.length })}</span>
          <span className="text-success">{Math.round((openDone / Math.max(1, openDays.length)) * 100)}%</span>
        </div>
        <Progress value={(openDone / Math.max(1, openDays.length)) * 100} tone="leaf" className="mt-2" />
        {data.current?.status === 'open' && (
          <ButtonLink to={`/app/challenge/${data.current.day}`} className="mt-4" block size="lg">
            {data.done_count ? t('path.continueDay', { n: data.current.day }) : t('roadmap.startDay', { n: data.current.day })} <ArrowRight className="h-5 w-5" />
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
        <section key={w.number} className="mt-10">
          <div className="text-center">
            <p className="label-mono text-primary">{t('common.week', { n: w.number })}</p>
            <h2 className="mt-1 text-xl font-extrabold">{pick(w.title)}</h2>
            <p className="mx-auto mt-0.5 max-w-sm text-sm text-muted">{pick(w.goal)}</p>
          </div>
          {!w.unlocked && (i === 0 || data.weeks[i - 1].unlocked) && (
            <Card className="mt-4 flex items-center gap-4 border-primary/25 bg-primary-soft/40 p-5">
              <IconTile icon={PLock} tone="brand" size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{t('path.lockedTitle')}</h3>
                <p className="text-sm text-muted">{t('path.lockedBody')}</p>
              </div>
              <ButtonLink to="/plans" size="sm">{t('home.unlockCta')}</ButtonLink>
            </Card>
          )}
          <div className="mt-6">
            <RoadMap days={w.days} />
          </div>
        </section>
      ))}

      <Link to="/app/campaign" className="group mt-8 block">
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
