import {
  ArrowRight, BookOpen, CalendarCheck2, ChevronRight, ClipboardList, Lock, MessageCircleHeart, MessageSquareReply, PartyPopper,
  PenLine, Sparkles, Tag, Target, TrendingUp,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/layout'
import { ScoreRing, Sparkline } from '@/components/score'
import { ButtonLink } from '@/components/ui/button'
import { Badge, Card, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useHome, type HomeData } from '@/lib/queries'
import { cn } from '@/lib/utils'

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
  let Icon = Target

  if (today.kind === 'start_challenge') {
    title = t('home.startTitle')
    body = t('home.startBody')
    cta = { to: '/app/challenge', label: t('home.startCta') }
    Icon = CalendarCheck2
  } else if (today.kind === 'challenge_day') {
    title = t('home.dayTitle', { day: today.day, title: pick(today.title) })
    body = t('home.dayBody', { n: data.challenge.current?.minutes ?? 10 })
    cta = { to: `/app/challenge/${today.day}`, label: t('home.dayCta', { day: today.day }) }
    Icon = CalendarCheck2
  } else if (today.kind === 'lesson') {
    title = pick(today.title)
    body = ''
    cta = { to: `/app/learn/${today.slug}`, label: t('home.lessonCta', { n: today.minutes }) }
    Icon = BookOpen
  } else if (today.focus) {
    title = pick(today.focus.title)
    body = pick(today.focus.body)
  }

  return (
    <Card className="relative overflow-hidden border-leaf-200 bg-gradient-to-br from-leaf-50 via-white to-white p-6">
      <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-leaf-100/60" aria-hidden />
      <p className="relative text-xs font-bold uppercase tracking-[0.08em] text-leaf-600">{t('home.todayLabel')}</p>
      <div className="relative mt-3 flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-leaf-600 text-white"><Icon className="h-5.5 w-5.5" /></span>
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
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Lock className="h-5 w-5" /></span>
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
          <span key={d.day} className={cn('h-2.5 flex-1 rounded-full', d.status === 'done' ? 'bg-leaf-500' : d.status === 'open' ? 'bg-brand-300' : 'bg-brand-50')} />
        ))}
      </div>
      {ch.completed ? (
        <p className="mt-3 flex items-center gap-2 font-semibold text-leaf-700"><PartyPopper className="h-5 w-5" />{t('home.challengeDone')}</p>
      ) : tomorrowDay ? (
        <p className="mt-3 text-sm font-medium text-leaf-700">{t('home.tomorrow', { day: tomorrowDay })}</p>
      ) : null}
      <Link to="/app/challenge" className="mt-3 inline-flex h-9 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
        {t('home.seeDays')} <ChevronRight className="h-4 w-4" />
      </Link>
    </Card>
  )
}

const QUICK = [
  { kind: 'posts', icon: PenLine },
  { kind: 'replies', icon: MessageSquareReply },
  { kind: 'offer', icon: Tag },
  { kind: 'followup', icon: MessageCircleHeart },
] as const

export default function Home() {
  const { t, pick } = useT()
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{t(greetingKey(), { name: data.name })}</h1>
        <Badge tone={data.tier === 'free' ? 'muted' : 'leaf'} className="shrink-0">{t(`tiers.${data.tier}`)}</Badge>
      </div>

      {data.challenge.paywall_due && (
        <Card className="flex items-center gap-4 border-brand-200 bg-brand-50 p-5">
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
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sun-50 text-sun-700"><TrendingUp className="h-5 w-5" /></span>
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
                <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">{t('home.viewDetails')}<ChevronRight className="h-4 w-4" /></span>
              </div>
            </Card>
          </Link>
        )}
      </div>

      {data.next_lesson && data.today.kind !== 'lesson' && (
        <Card className="flex items-center gap-4 p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><BookOpen className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-leaf-600">{t('home.learnNext')}</p>
            <h3 className="truncate font-bold">{pick(data.next_lesson.title)}</h3>
            <p className="text-sm text-muted">{t('home.lessonsDone', { n: data.lessons_done, total: data.lessons_total })}</p>
          </div>
          <ButtonLink to={`/app/learn/${data.next_lesson.slug}`} size="sm" variant="outline">{t('common.start')}</ButtonLink>
        </Card>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">{t('home.quickTitle')}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUICK.map(({ kind, icon: Icon }) => (
            <Link key={kind} to={`/app/studio?kind=${kind}`} className="group">
              <Card className="h-full p-4 transition-[box-shadow,border-color] group-hover:border-brand-200 group-hover:shadow-pop">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
                <p className="mt-3 font-bold leading-snug text-ink">{t(`studio.kinds.${kind}.t`)}</p>
                <p className="text-xs text-muted">{t(`studio.kinds.${kind}.d`)}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {data.pending_content > 0 && (
        <Link to="/app/content" className="flex items-center gap-3 rounded-card border border-line bg-white p-4 shadow-card hover:border-brand-200">
          <ClipboardList className="h-5 w-5 text-brand-600" />
          <span className="flex-1 font-semibold text-ink">{t('home.contentPending', { n: data.pending_content })}</span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      )}

      <Link to="/app/coach" className="flex items-center gap-4 rounded-card bg-brand-700 p-5 text-white shadow-raised">
        <Sparkles className="h-6 w-6 text-leaf-200" />
        <div className="flex-1">
          <p className="font-bold">{t('coach.title')}</p>
          <p className="text-sm text-brand-100">{t('coach.remember')}</p>
        </div>
        <ChevronRight className="h-5 w-5" />
      </Link>
    </div>
  )
}
