import {
  BookOpenText as PBook, ChartLineUp as PChart, Lightning as PLightning, MapTrifold as PMap, SealCheck as PSeal, Sparkle as PSparkle,
} from '@phosphor-icons/react'
import { ArrowRight } from 'lucide-react'
import { StreakChip } from '@/components/daily'
import { SyllabusList } from '@/components/habit'
import { StudioGrid, StudioHeader, TrialBanner } from '@/components/studios'
import { ButtonLink } from '@/components/ui/button'
import { Card, Progress, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useDaily, useLearn } from '@/lib/queries'

/**
 * AI Skilling Studio: business & digital learning, AI skills, practical activities, learning paths,
 * knowledge checks and progress tracking. The daily plan is its heart.
 */
export default function Skilling() {
  const { t, pick } = useT()
  const daily = useDaily()
  const learn = useLearn()
  const d = daily.data
  const cur = d?.current
  const lessons = learn.data?.lessons ?? []
  const lessonsDone = lessons.filter((l) => l.completed).length
  const today = cur?.status === 'open' ? `/app/day/${cur.day}` : '/app/plan'

  return (
    <div className="space-y-5 pb-6">
      <StudioHeader studio="skilling" />
      <TrialBanner />

      {daily.isLoading ? <Skeleton className="h-44" /> : d && (
        <Card className="space-y-4 p-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="font-display text-2xl font-extrabold text-fg tabular-nums">{d.done_count}<span className="text-base text-subtle">/{d.plan_days}</span></p>
              <p className="text-xs font-semibold text-muted">{t('studios.skilling.daysDone')}</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-fg tabular-nums">{lessonsDone}<span className="text-base text-subtle">/{lessons.length || '–'}</span></p>
              <p className="text-xs font-semibold text-muted">{t('studios.skilling.lessonsDone')}</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-fg tabular-nums">{d.streak.count}</p>
              <p className="text-xs font-semibold text-muted">{t('studios.skilling.streak')}</p>
            </div>
          </div>
          <Progress value={(d.done_count / Math.max(1, d.plan_days)) * 100} tone="leaf" />
          {cur?.status === 'open' ? (
            <div>
              <p className="mb-2 text-sm font-semibold text-fg">{pick(cur.title)}</p>
              <ButtonLink to={today} block size="lg">{t('studios.skilling.continue', { n: cur.day })} <ArrowRight className="h-5 w-5 shrink-0" /></ButtonLink>
            </div>
          ) : <StreakChip streak={d.streak} />}
        </Card>
      )}

      {d && d.syllabus.length > 0 && (
        <section>
          <h2 className="text-lg font-extrabold">{t('daily.syllabus.title')}</h2>
          <p className="mb-3 text-sm text-muted">{t('daily.syllabus.sub', { n: d.syllabus.length })}</p>
          <SyllabusList modules={d.syllabus} />
        </section>
      )}

      <StudioGrid studio="skilling" items={[
        { key: 'activities', icon: PLightning, color: '#E07A1F', to: today },
        { key: 'path', icon: PMap, color: '#1F9D55', to: '/app/plan' },
        { key: 'lessons', icon: PBook, color: '#2563EB', to: '/app/learn' },
        { key: 'ai', icon: PSparkle, color: '#8B5CF6', to: '/app/learn' },
        { key: 'checks', icon: PSeal, color: '#0E9384', to: '/app/learn' },
        { key: 'progress', icon: PChart, color: '#D6336C', to: '/app/plan' },
      ]} />
    </div>
  )
}
