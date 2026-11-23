import { ArrowRight, Check, Clock } from 'lucide-react'
import { ModuleChip, useTaskLabel } from './daily'
import { ButtonLink } from './ui/button'
import { Card } from './ui/primitives'
import { useT } from '@/i18n'
import type { DailyRow } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Today's day: its title, Learn and each task (Do -> Run), and one big button to what comes next. */
export function TodayCard({ d, total }: { d: DailyRow; total: number }) {
  const { t, pick } = useT()
  const label = useTaskLabel()
  const learned = d.stage !== 'learn'
  const nextTask = d.tasks.find((x) => !x.done)
  const only = d.tasks.length === 1 ? d.tasks[0] : null
  const steps = [
    { key: 'learn', title: t('daily.steps.learn'), sub: t('daily.stepSub.learn'), done: learned },
    // One task: Do and Run as their own steps. More tasks: one row each (Do -> Run inside).
    ...(only
      ? [
          { key: 'do', title: t('daily.steps.do'), sub: label(only), done: only.stage !== 'do' },
          { key: 'run', title: t('daily.steps.run'), sub: t('daily.run.title', { where: t(`daily.run.where.${only.channel}`) }), done: only.done },
        ]
      : d.tasks.map((x) => ({ key: `t${x.n}`, title: label(x), sub: `${t('daily.steps.do')} → ${t('daily.steps.run')} · ${t('daily.min', { n: x.minutes })}`, done: x.done }))),
  ]
  const at = steps.findIndex((s) => !s.done)
  return (
    <Card className="overflow-hidden p-0">
      <div className="bg-primary-soft/50 px-5 pb-5 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-primary">{t('daily.dayOf', { n: d.day, total })}</span>
          <ModuleChip module={d.module} review={d.review} className="bg-surface" />
        </div>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-muted"><Clock className="h-4 w-4" />{t('daily.habit.todayMinutes', { n: d.minutes })}</p>
        <h2 className="mt-1 text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-fg">{pick(d.title)}</h2>
      </div>
      <div className="space-y-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('daily.todaySteps')}</p>
          {d.tasks_total > 1 && <p className="text-xs font-semibold text-muted">{t('daily.tasksDone', { n: d.tasks_done, total: d.tasks_total })}</p>}
        </div>
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={s.key} className={cn('flex items-center gap-3 rounded-2xl p-3', i === at ? 'bg-primary-soft/60' : s.done ? 'bg-success-soft/60' : 'bg-surface-2')}>
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold',
                s.done ? 'bg-success text-white' : i === at ? 'bg-primary text-white' : 'bg-surface-3 text-muted')}>
                {s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={cn('block font-bold', s.done ? 'text-success' : 'text-fg')}>{s.title}</span>
                <span className="block text-sm text-muted">{s.sub}</span>
              </span>
            </li>
          ))}
        </ol>
        <ButtonLink to={`/app/day/${d.day}`} size="xl" block className="!mt-4">
          {!learned ? t('daily.startDay', { n: d.day }) : t('daily.continueTask', { n: Math.max(1, d.tasks.findIndex((x) => x === nextTask) + 1) })} <ArrowRight className="h-5 w-5" />
        </ButtonLink>
      </div>
    </Card>
  )
}
