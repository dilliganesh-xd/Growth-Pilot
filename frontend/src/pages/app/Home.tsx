import { StreakStrip } from '@/components/streak'
import { ChartLineUp as PChartLineUp, CalendarCheck as PCalendarCheck, ChatsCircle as PChatsCircle, Target as PTarget } from '@phosphor-icons/react'
import { ArrowRight, ChevronRight, PartyPopper } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/layout'
import { ScoreRing, Sparkline } from '@/components/score'
import { ButtonLink } from '@/components/ui/button'
import { AccentText, Badge, Card, Skeleton, IconTile, type AppIcon } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { AI_KIND_META } from '@/lib/icons'
import type { AiKind } from '@/lib/types'
import { useHome, type HomeData } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { BookOpenText as PBookOpenText, ClipboardText as PClipboardText, Lock as PLock, TrendUp as PTrendUp } from '@phosphor-icons/react'

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'home.morning' : h < 17 ? 'home.afternoon' : 'home.evening'
}

function TodayCard({ data }: { data: HomeData }) {
  const { t, pick } = useT()
  const today = data.today
  let title = ''
  let body = ''
  let cta = { to: '/app/coach', label: t('home.focusCta') }
  let Icon: AppIcon = PTarget

  if (today.kind === 'start_challenge') {
    title = t('home.startTitle')
    body = t('home.startBody')
    cta = { to: '/app/challenge', label: t('home.startCta') }
    Icon = PCalendarCheck
  } else if (today.kind === 'challenge_day') {
    title = t('home.dayTitle', { day: today.day, title: pick(today.title) })
    body = t('home.dayBody', { n: data.challenge.current?.minutes ?? 10 })
    cta = { to: `/app/challenge/${today.day}`, label: t('home.dayCta', { day: today.day }) }
    Icon = PCalendarCheck
  } else if (today.kind === 'plan_task') {
    title = t('plan.homeTitle', { week: today.week, title: pick(today.title) })
    body = t('home.dayBody', { n: today.minutes ?? 10 })
    cta = { to: `/app/challenge/${today.day}`, label: t('plan.homeCta') }
    Icon = PCalendarCheck
  } else if (today.kind === 'lesson') {
    title = pick(today.title)
    body = ''
    cta = { to: `/app/learn/${today.slug}`, label: t('home.lessonCta', { n: today.minutes }) }
    Icon = PBookOpenText
  } else if (today.focus) {
    title = pick(today.focus.title)
    body = pick(today.focus.body)
  }

  return (
    <Card className="relative overflow-hidden border-success/30 bg-gradient-to-br from-success-soft via-surface to-surface p-6">
      <div className="absolute -right-8 -top-8 hidden h-32 w-32 rounded-full bg-success-soft/60 dark:block" aria-hidden />
      <p className="relative text-xs font-bold uppercase tracking-[0.08em] text-success">{t('home.todayLabel')}</p>
      <div className="relative mt-3 flex items-start gap-3">
        <IconTile icon={Icon} tone="leaf" size="lg" />
        <div>
          <h2 className="text-xl font-extrabold leading-snug">{title}</h2>
          {body && <p className="mt-1 text-muted">{body}</p>}
        </div>
      </div>
      <ButtonLink to={cta.to} size="lg" className="relative mt-5">{cta.label} <ArrowRight className="h-5 w-5" /></ButtonLink>
    </Card>
  )
}

function ChallengeCard({ data }: { data: HomeData }) {
  const { t } = useT()
  const ch = data.challenge
  if (!ch.unlocked) {
    return (
      <Card className="flex items-center gap-4 p-5">
        <IconTile icon={PLock} tone="brand" size="lg" />
        <div className="flex-1">
          <h3 className="font-bold">{t('home.lockedTitle')}</h3>
          <p className="text-sm text-muted">{t('home.lockedBody')}</p>
        </div>
        <ButtonLink to="/plans" size="sm">{t('home.unlockCta')}</ButtonLink>
      </Card>
    )
  }
  const tomorrowDay = ch.current?.status === 'tomorrow' ? ch.current.day : null
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">{t('home.challengeCard')}</h3>
        <span className="text-sm font-semibold text-muted">{t('challenge.daysDone', { n: ch.done_count, total: ch.total })}</span>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {ch.days.map((d) => (
          <span key={d.day} className={cn('h-2.5 flex-1 rounded-full', d.status === 'done' ? 'bg-success' : d.status === 'open' ? 'bg-primary/50' : 'bg-primary-soft')} />
        ))}
      </div>
      {ch.completed ? (
        <p className="mt-3 flex items-center gap-2 font-semibold text-success"><PartyPopper className="h-5 w-5" />{t('home.challengeDone')}</p>
      ) : tomorrowDay ? (
        <p className="mt-3 text-sm font-medium text-success">{t('home.tomorrow', { day: tomorrowDay })}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-x-5">
        <Link to="/app/challenge" className="inline-flex h-9 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          {t('home.seeDays')} <ChevronRight className="h-4 w-4" />
        </Link>
        {ch.completed && (
          <Link to="/app/plan" className="inline-flex h-9 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            {t('plan.link')} <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </Card>
  )
}

const QUICK: AiKind[] = ['posts', 'replies', 'offer', 'followup']

export default function Home() {
  const { t, pick, lang } = useT()
  const { data, isLoading, isError, refetch } = useHome()

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-52" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    )
  }
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const score = data.score
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="label-mono text-subtle">{new Date().toLocaleDateString(`${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
          <h1 className="mt-1.5 text-[30px] leading-[1.05] tracking-[-0.04em] sm:text-[40px]"><AccentText text={t(greetingKey(), { name: data.name })} /></h1>
        </div>
        <Badge tone={data.tier === 'free' ? 'muted' : 'leaf'} className="mb-1.5 shrink-0">{t(`tiers.${data.tier}`)}</Badge>
      </div>

      {data.streak && <StreakStrip streak={data.streak} />}

      {data.challenge.paywall_due && (
        <Card className="flex items-center gap-4 border-primary/30 bg-primary-soft p-5">
          <div className="flex-1">
            <h3 className="font-bold">{t('home.paywallTitle')}</h3>
            <p className="text-sm text-muted">{t('home.paywallBody')}</p>
          </div>
          <ButtonLink to="/plans" size="sm">{t('home.paywallCta')}</ButtonLink>
        </Card>
      )}

      <TodayCard data={data} />

      {data.checkin_due && (
        <Card className="flex items-center gap-4 p-5">
          <IconTile icon={PTrendUp} tone="sun" size="lg" />
          <div className="flex-1">
            <h3 className="font-bold">{t('home.checkinTitle')}</h3>
            <p className="text-sm text-muted">{t('home.checkinBody')}</p>
          </div>
          <ButtonLink to="/app/checkin" size="sm" variant="soft">{t('home.checkinCta')}</ButtonLink>
        </Card>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <ChallengeCard data={data} />
        {score && (
          <Link to="/app/me" className="group block">
            <Card className="flex h-full items-center gap-4 p-5 transition-shadow group-hover:shadow-pop">
              <ScoreRing value={score.overall} size={84} stroke={9} />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{t('home.scoreCard')}</h3>
                <p className="text-sm text-muted">{t(`scoreLabel.${score.label}`)}</p>
                {score.history.length > 1 && <Sparkline points={score.history.map((h) => h.overall)} className="mt-1 h-8" />}
                <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary">{t('home.viewDetails')}<ChevronRight className="h-4 w-4" /></span>
              </div>
            </Card>
          </Link>
        )}
      </div>

      <Link to="/app/report/weekly" className="group block">
        <Card className="relative flex items-center gap-4 overflow-hidden p-5 transition-shadow group-hover:shadow-pop">
          <div className="absolute -right-12 -top-16 h-40 w-40 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-2),transparent)]" aria-hidden />
          <IconTile icon={PChartLineUp} tone="accent" size="lg" className="relative" />
          <div className="relative min-w-0 flex-1">
            <h3 className="font-bold">{t('weekly.cardTitle', { n: data.weeks_available })}</h3>
            <p className="text-sm text-muted">{t('weekly.cardBody')}</p>
          </div>
          <ChevronRight className="relative h-5 w-5 text-muted transition-transform group-hover:translate-x-0.5" />
        </Card>
      </Link>

      {data.next_lesson && data.today.kind !== 'lesson' && (
        <Card className="flex items-center gap-4 p-5">
          <IconTile icon={PBookOpenText} tone="brand" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-success">{t('home.learnNext')}</p>
            <h3 className="truncate font-bold">{pick(data.next_lesson.title)}</h3>
            <p className="text-sm text-muted">{t('home.lessonsDone', { n: data.lessons_done, total: data.lessons_total })}</p>
          </div>
          <ButtonLink to={`/app/learn/${data.next_lesson.slug}`} size="sm" variant="outline">{t('common.start')}</ButtonLink>
        </Card>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">{t('home.quickTitle')}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUICK.map((kind) => (
            <Link key={kind} to={`/app/studio?kind=${kind}`} className="group">
              <Card className="h-full p-4 transition-[box-shadow,border-color] group-hover:border-primary/30 group-hover:shadow-pop">
                <IconTile icon={AI_KIND_META[kind].icon} color={AI_KIND_META[kind].color} size="md" />
                <p className="mt-3 font-bold leading-snug text-fg">{t(`studio.kinds.${kind}.t`)}</p>
                <p className="text-xs text-muted">{t(`studio.kinds.${kind}.d`)}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {data.pending_content > 0 && (
        <Link to="/app/content" className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card hover:border-primary/30">
          <IconTile icon={PClipboardText} tone="leaf" size="sm" />
          <span className="flex-1 font-semibold text-fg">{t('home.contentPending', { n: data.pending_content })}</span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      )}

      <Link to="/app/coach" className="flex items-center gap-4 rounded-card bg-contrast p-5 text-contrast-fg shadow-pop transition-opacity hover:opacity-95">
        <IconTile icon={PChatsCircle} tone="brand" size="lg" />
        <div className="flex-1">
          <p className="font-semibold">{t('coach.title')}</p>
          <p className="text-sm opacity-70">{t('coach.remember')}</p>
        </div>
        <ChevronRight className="h-5 w-5" />
      </Link>
    </div>
  )
}
