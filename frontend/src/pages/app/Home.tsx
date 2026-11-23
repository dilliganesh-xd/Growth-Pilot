import { StreakStrip } from '@/components/streak'
import { ChartLineUp as PChartLineUp, CalendarCheck as PCalendarCheck, ChatsCircle as PChatsCircle, Target as PTarget } from '@phosphor-icons/react'
import { ArrowRight, ChevronRight, PartyPopper } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/layout'
import { ScoreRing, Sparkline } from '@/components/score'
import { ButtonLink } from '@/components/ui/button'
import { AccentText, Badge, Card, Progress, Skeleton, IconTile, type AppIcon } from '@/components/ui/primitives'
import { FestivalAlert } from '@/components/campaign'
import { MISSION_ICONS } from './Missions'
import { useT } from '@/i18n'
import { AI_KIND_META } from '@/lib/icons'
import type { AiKind } from '@/lib/types'
import { useHome, type HomeData } from '@/lib/queries'
import { cn, inr } from '@/lib/utils'
import { BookOpenText as PBookOpenText, ClipboardText as PClipboardText, Confetti as PConfetti, Megaphone as PMegaphone, PiggyBank as PPiggyBank, Sun as PSun, TrendUp as PTrendUp, Trophy as PTrophy } from '@phosphor-icons/react'

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'home.morning' : h < 17 ? 'home.afternoon' : 'home.evening'
}

function TodayCard({ data }: { data: HomeData }) {
  const { t, pick } = useT()
  const today = data.today
  let title = ''
  let body = ''
  let cta: { to: string; label: string } | null = { to: '/app/coach', label: t('home.focusCta') }
  let Icon: AppIcon = PTarget

  if (today.kind === 'day') {
    title = t('path.homeTitle', { n: today.day, title: pick(today.title) })
    body = today.lesson && !today.lesson.completed
      ? t('path.homeLessonTask', { m: today.lesson.minutes, title: pick(today.lesson.title) })
      : t('home.dayBody', { n: today.minutes })
    cta = { to: `/app/challenge/${today.day}`, label: t('home.dayCta', { day: today.day }) }
    Icon = today.lesson && !today.lesson.completed ? PBookOpenText : PCalendarCheck
  } else if (today.kind === 'tomorrow') {
    title = t('home.tomorrow', { day: today.day })
    body = t('path.tomorrowBody', { title: pick(today.title) })
    cta = null
    Icon = PSun
  } else if (today.kind === 'upgrade') {
    title = t('path.upgradeTitle')
    body = t('path.upgradeBody')
    cta = { to: '/plans', label: t('home.unlockCta') }
    Icon = PConfetti
  } else if (today.kind === 'focus' && today.focus) {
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
      {cta && <ButtonLink to={cta.to} size="lg" className="relative mt-5">{cta.label} <ArrowRight className="h-5 w-5" /></ButtonLink>}
    </Card>
  )
}

/** This month's campaign: progress and the next task, or an invitation to plan one (Growth). */
function CampaignCard({ c }: { c: NonNullable<HomeData['campaign']> }) {
  const { t, pick } = useT()
  if (!c.planned) {
    return (
      <Card className="relative overflow-hidden border-primary/30 bg-gradient-to-br from-primary-soft via-surface to-surface p-6">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary">{t('campaign.homeLabel')}</p>
        <div className="mt-3 flex items-start gap-3">
          <IconTile icon={PMegaphone} tone="brand" size="lg" />
          <div>
            <h2 className="text-xl font-extrabold leading-snug">{t('campaign.homePlanTitle')}</h2>
            <p className="mt-1 text-muted">{t('campaign.homePlanBody')}</p>
          </div>
        </div>
        {c.festival && <FestivalAlert f={c.festival} className="mt-4" />}
        <ButtonLink to="/app/campaign" size="lg" className="mt-5">{t('campaign.planCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
      </Card>
    )
  }
  const next = c.next
  const to = !next ? '/app/campaign'
    : next.tool === 'posters' ? `/app/studio/posters?task=${next.key}${next.topic ? `&product=${encodeURIComponent(pick(next.topic))}` : ''}`
      : next.tool === 'pack' ? `/app/studio/pack?task=${next.key}&festival=${next.festival}`
        : next.tool === 'numbers' ? '/app/checkin' : next.tool === 'review' ? '/app/month' : '/app/campaign'
  return (
    <Card className="relative overflow-hidden border-primary/30 bg-gradient-to-br from-primary-soft via-surface to-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary">{t('campaign.homeLabel')}</p>
        {c.week_now > 0 && <Badge tone="brand">{t('campaign.weekN', { n: c.week_now })}</Badge>}
      </div>
      <h2 className="mt-2 text-xl font-extrabold leading-snug">{t(`campaign.goals.${c.goal}.t`)}</h2>
      <div className="mt-3 flex items-center justify-between text-sm font-semibold">
        <span className="text-fg">{t('campaign.progress', { n: c.done, total: c.total })}</span>
      </div>
      <Progress value={(c.done / Math.max(1, c.total)) * 100} tone="leaf" className="mt-2" />
      {next && (
        <div className="mt-4 rounded-2xl bg-surface/80 p-3.5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('campaign.nextTask')}</p>
          <p className="mt-0.5 font-bold text-fg">{pick(next.title)}</p>
        </div>
      )}
      {c.festival && c.festival.days >= 0 && c.festival.days <= 21 && <FestivalAlert f={c.festival} className="mt-3" />}
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink to={to} size="lg">{next ? t('campaign.startTask') : t('campaign.open.campaign')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        {next && <ButtonLink to="/app/campaign" size="lg" variant="secondary">{t('campaign.open.campaign')}</ButtonLink>}
      </div>
    </Card>
  )
}

/** This week's mission: one finished result and an asset pack (Growth). */
function MissionCard({ m }: { m: NonNullable<HomeData['mission']> }) {
  const { t, pick } = useT()
  if (m.all_done) {
    return (
      <Link to="/app/missions" className="flex items-center gap-4 rounded-card border border-success/30 bg-success-soft/50 p-5 hover:border-success/60">
        <IconTile icon={PTrophy} tone="leaf" size="lg" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-fg">{t('missions.homeAllDone', { n: m.total })}</p>
          <p className="text-sm text-muted">{t('missions.homeAllDoneBody')}</p>
        </div>
        <ChevronRight className="h-5 w-5 text-muted" />
      </Link>
    )
  }
  return (
    <Card className="relative overflow-hidden p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-accent">{t('missions.homeLabel')}</p>
        <Badge tone="accent">{t('missions.weekOf', { n: m.number, total: m.total })}</Badge>
      </div>
      <div className="mt-3 flex items-start gap-3">
        <IconTile icon={MISSION_ICONS[m.icon] ?? PTrophy} tone="accent" size="lg" />
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold leading-snug">{pick(m.title)}</h2>
          <p className="mt-1 text-sm text-muted"><span className="font-semibold text-fg">{t('missions.outcome')} </span>{pick(m.outcome)}</p>
        </div>
      </div>
      <Progress value={(m.steps_done / Math.max(1, m.steps_total)) * 100} tone="leaf" className="mt-4" />
      <p className="mt-1.5 text-xs font-semibold text-muted">{t('missions.steps', { n: m.steps_done, total: m.steps_total })}</p>
      <ButtonLink to={`/app/missions/${m.number}`} size="lg" variant={m.steps_done ? 'primary' : 'secondary'} className="mt-5">
        {t(m.steps_done ? 'missions.continueCta' : 'missions.startCta')} <ArrowRight className="h-5 w-5" />
      </ButtonLink>
    </Card>
  )
}

/** Progress along the whole path: one bar per day, weeks the plan doesn't include shown faint. */
function PathCard({ data }: { data: HomeData }) {
  const { t } = useT()
  const p = data.path
  const days = p.weeks.flatMap((w) => w.days.map((d) => ({ ...d, unlocked: w.unlocked })))
  const open = days.filter((d) => d.unlocked)
  return (
    <Link to="/app/plan" className="group block">
      <Card className="h-full p-5 transition-shadow group-hover:shadow-pop">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold">{t('path.card')}</h3>
          <span className="text-sm font-semibold text-muted">{t('path.progress', { n: open.filter((d) => d.status === 'done').length, total: open.length })}</span>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden>
          {days.map((d) => (
            <span
              key={d.day}
              className={cn(
                'h-2.5 flex-1 rounded-full',
                d.status === 'done' ? 'bg-success' : d.status === 'open' ? 'bg-primary/60' : d.unlocked ? 'bg-primary-soft' : 'bg-surface-3',
              )}
            />
          ))}
        </div>
        {p.week1_done && !p.growth && <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-success"><PartyPopper className="h-4 w-4" />{t('home.challengeDone')}</p>}
        <span className="mt-3 inline-flex h-9 items-center gap-1 text-sm font-semibold text-primary group-hover:underline">
          {t('path.seeAll')} <ChevronRight className="h-4 w-4" />
        </span>
      </Card>
    </Link>
  )
}

const QUICK: AiKind[] = ['posts', 'replies', 'offer', 'followup']

export default function Home() {
  const { t, lang } = useT()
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

      {data.campaign && (data.level === 'intermediate' || data.today.kind === 'campaign') && <CampaignCard c={data.campaign} />}
      {data.mission && data.level === 'intermediate' && <MissionCard m={data.mission} />}
      {data.today.kind !== 'campaign' && <TodayCard data={data} />}
      {data.mission && data.level === 'beginner' && <MissionCard m={data.mission} />}
      {data.campaign && data.level === 'beginner' && data.today.kind !== 'campaign' && <CampaignCard c={data.campaign} />}
      {!data.campaign && data.tier === 'sprint' && (
        <Link to="/plans" className="flex items-center gap-4 rounded-card border border-dashed border-line-strong bg-surface p-5 hover:border-primary/40">
          <IconTile icon={PMegaphone} tone="muted" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-fg">{t('campaign.previewTitle')}</p>
            <p className="text-sm text-muted">{t('campaign.previewBody')}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      )}
      {data.tier === 'sprint' && (
        <Link to="/app/missions" className="flex items-center gap-4 rounded-card border border-dashed border-line-strong bg-surface p-5 hover:border-primary/40">
          <IconTile icon={PTrophy} tone="muted" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-fg">{t('missions.previewTitle')}</p>
            <p className="text-sm text-muted">{t('missions.previewBody')}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      )}

      {data.upsell && (
        <Link to="/plans" className="flex items-center gap-4 rounded-card border border-success/30 bg-success-soft/50 p-5 hover:border-success/60">
          <IconTile icon={PPiggyBank} tone="leaf" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-fg">{t('home.yearlyTitle', { save: inr(data.upsell.save_inr) })}</p>
            <p className="text-sm text-muted">{t('home.yearlyBody', { price: inr(data.upsell.price_inr), month: inr(data.upsell.per_month_inr) })}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      )}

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
        <PathCard data={data} />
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
