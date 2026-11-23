import { Lock as PLock, Target as PTarget } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { GOAL_ICONS, ModuleChip, StreakChip } from '@/components/daily'
import { ErrorState, PageHeader } from '@/components/layout'
import { RoadMap } from '@/components/roadmap'
import { ButtonLink } from '@/components/ui/button'
import { TodayCard } from '@/components/today-card'
import { TodayPlan, useWeekPlan } from '@/components/week-plan'
import { Card, IconTile, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useDaily } from '@/lib/queries'

/** The whole plan as a road: one stop a day, today's stop open, the rest unlock one by one. */
export default function Plan() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = useDaily()
  const week = useWeekPlan(!!data && !data.upgrade)

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-28" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const weeks = [...new Set(data.days.map((d) => d.week))]
  const GoalIcon = data.goal ? GOAL_ICONS[data.goal.icon] ?? PTarget : PTarget
  const cur = data.current

  return (
    <div className="pb-6">
      <PageHeader title={t('daily.plan.title')} sub={t('daily.plan.sub')} />

      {/* Where the owner is today: today's tasks and one button to start. */}
      {cur?.status === 'open' && <div className="mb-4"><TodayCard d={cur} total={data.plan_days} /></div>}
      {week.data?.mode === 'grow' && <div className="mb-4"><TodayPlan plan={week.data} /></div>}

      <Card className="space-y-4 p-5">
        {data.goal && (
          <Link to="/goal" className="flex cursor-pointer items-center gap-3 rounded-2xl bg-primary-soft/50 p-3 hover:bg-primary-soft">
            <IconTile icon={GoalIcon} tone="brand" size="sm" />
            <span className="min-w-0 flex-1 font-bold text-fg">{t('daily.goal', { target: data.goal.target, unit: pick(data.goal.unit) })}</span>
            <span className="text-sm font-semibold text-primary">{t('daily.changeGoal')}</span>
          </Link>
        )}
        <div>
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="text-fg">{t('daily.plan.progress', { n: data.done_count, total: data.plan_days })}</span>
            <span className="text-success">{Math.round((data.done_count / Math.max(1, data.plan_days)) * 100)}%</span>
          </div>
          <Progress value={(data.done_count / Math.max(1, data.plan_days)) * 100} tone="leaf" className="mt-2" />
        </div>
        <StreakChip streak={data.streak} />
      </Card>

      {weeks.map((w) => {
        const days = data.days.filter((d) => d.week === w)
        const locked = days.every((d) => d.plan_locked)
        const firstLocked = locked && !data.days.some((d) => d.week < w && d.plan_locked)
        const modules = [...new Map(days.filter((d) => !d.review).map((d) => [d.module.number, d.module])).values()]
        return (
          <section key={w} className="mt-10">
            <div className="text-center">
              <p className="label-mono text-primary">{t('common.week', { n: w })}</p>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                {modules.map((m) => <ModuleChip key={m.number} module={m} />)}
              </div>
            </div>
            {firstLocked && (
              <Card className="mt-4 flex items-center gap-4 border-primary/25 bg-primary-soft/40 p-5">
                <IconTile icon={PLock} tone="brand" size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">{t('daily.plan.lockedTitle')}</h3>
                  <p className="text-sm text-muted">{t('daily.plan.lockedBody', { n: data.total - data.plan_days })}</p>
                </div>
                <ButtonLink to="/plans" size="sm">{t('home.unlockCta')}</ButtonLink>
              </Card>
            )}
            <div className="mt-6">
              <RoadMap days={days} href={(n) => `/app/day/${n}`} />
            </div>
          </section>
        )
      })}
    </div>
  )
}
