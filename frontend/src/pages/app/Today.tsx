import { Confetti as PConfetti, Lock as PLock, RocketLaunch as PRocket, Target as PTarget } from '@phosphor-icons/react'
import { ArrowRight, Check, ChevronRight, Sun } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { GOAL_ICONS } from '@/components/daily'
import { TodayCard } from '@/components/today-card'
import { HabitCard, KeepGoingCard, TenMinCard } from '@/components/habit'
import { ReadyToday } from '@/components/ready-today'
import { WeekNumbersCard } from '@/components/journey'
import { CheckinCard, RoutineStrip, TodayPlan, WeekList, useWeekPlan } from '@/components/week-plan'
import { ComingSoonTools, StudioTiles, TrialBanner } from '@/components/studios'
import { ErrorState } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useDaily, useMe } from '@/lib/queries'
import type { DailyData } from '@/lib/types'
import { cn } from '@/lib/utils'

/** This week's days as a row of dots: ticked, today, or still to come. */
function WeekDots({ data }: { data: DailyData }) {
  const { t, pick } = useT()
  const cur = data.current ?? data.days.filter((d) => d.status === 'done').at(-1)
  const week = cur?.week ?? 1
  const days = data.days.filter((d) => d.week === week)
  const modules = [...new Map(days.filter((d) => !d.review).map((d) => [d.module.number, d.module])).values()]
  return (
    <Link to="/app/plan" className="group block cursor-pointer">
      <Card className="p-4 transition-shadow group-hover:shadow-pop">
        <div className="flex items-center justify-between">
          <p className="min-w-0 truncate text-sm font-bold text-fg">{t('common.week', { n: week })} · {modules.map((m) => pick(m.title)).join(', ')}</p>
          <ChevronRight className="h-4 w-4 text-muted" />
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-1.5">
          {days.map((d) => (
            <li key={d.day} className="flex flex-col items-center gap-1">
              <span className={cn('grid h-9 w-9 place-items-center rounded-full text-xs font-bold',
                d.status === 'done' ? 'bg-success text-white'
                  : d.status === 'tomorrow' ? 'border-2 border-dashed border-warning bg-warning-soft text-warning'
                    : d.status === 'open' ? 'bg-primary text-white ring-4 ring-primary/20' : 'bg-surface-2 text-subtle')}>
                {d.status === 'done' ? <Check className="h-4 w-4" strokeWidth={3} /> : d.plan_locked ? <PLock weight="fill" className="h-3.5 w-3.5" /> : d.day}
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </Link>
  )
}

export default function Today() {
  const { t, pick } = useT()
  const { data: me } = useMe()
  const { data, isLoading, isError, refetch } = useDaily()
  // After the learning path, Today runs on the weekly plan (Grow mode).
  const week = useWeekPlan(!!data && !data.upgrade)
  const grow = week.data?.mode === 'grow'

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-12" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  if (!data.goal) return <Navigate to="/welcome" replace />

  const cur = data.current
  const last = data.days.filter((d) => d.status === 'done').at(-1)
  const GoalIcon = GOAL_ICONS[data.goal.icon] ?? PTarget

  return (
    <div className="space-y-4 pb-4">
      <div>
        <p className="text-muted">{t('daily.hello', { name: me?.first_name ?? '' })}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Link to="/goal" className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-primary-soft px-3 text-sm font-bold text-primary hover:bg-primary/15">
            <GoalIcon weight="fill" className="h-4 w-4" />
            {t('daily.goal', { target: data.goal.target, unit: pick(data.goal.unit) })}
          </Link>
        </div>
      </div>

      <TrialBanner />
      {/* Ready every morning: today's post, Status and customer message. The owner checks and taps share. */}
      {!data.upgrade && <ReadyToday />}

      {!data.upgrade && (
        <div className="pt-3">
          <h2 className="text-lg font-extrabold text-fg">{t('ready.learnHeading')}</h2>
          <p className="text-sm text-muted">{t('ready.learnSub')}</p>
        </div>
      )}
      {grow && week.data && <TodayPlan plan={week.data} />}
      <CheckinCard />
      {cur?.status === 'open' && <TodayCard d={cur} total={data.plan_days} />}
      {cur?.status === 'open' && <RoutineStrip module={cur.module?.number} />}
      {cur?.status === 'open' && <TenMinCard d={cur} />}

      {cur?.status === 'tomorrow' && last && (
        <Card className="border-success/30 bg-success-soft/50 p-6 text-center">
          <IconTile icon={PConfetti} tone="leaf" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-extrabold">{t('daily.doneTitle', { n: last.day })}</h2>
          <p className="mt-3 flex items-center justify-center gap-2 font-semibold text-fg">
            <Sun className="h-4 w-4 shrink-0 text-warning" />{t('daily.tomorrow', { n: cur.day, title: pick(cur.title) })}
          </p>
        </Card>
      )}

      {data.upgrade && (
        <Card className="border-primary/25 p-6 text-center">
          <IconTile icon={PRocket} tone="brand" size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-extrabold">{t('daily.upgradeTitle')}</h2>
          <p className="mt-1 text-muted">{t('daily.upgradeBody')}</p>
          <ButtonLink to="/plans" size="lg" className="mt-5">{t('daily.upgradeCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        </Card>
      )}

      {data.all_done && !grow && <KeepGoingCard />}
      {grow && week.data && <WeekList plan={week.data} skipToday />}

      {data.done_count >= 1 && <WeekNumbersCard />}

      <WeekDots data={data} />
      <HabitCard data={data} />

      <Card className="p-4">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-fg">{t('daily.plan.progress', { n: data.done_count, total: data.plan_days })}</span>
          <Link to="/app/plan" className="cursor-pointer text-primary hover:underline">{t('daily.seePlan')}</Link>
        </div>
        <Progress value={(data.done_count / Math.max(1, data.plan_days)) * 100} tone="leaf" className="mt-2" />
      </Card>

      <StudioTiles />
      <ComingSoonTools />
    </div>
  )
}
