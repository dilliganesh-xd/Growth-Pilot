import {
  ChatCircleText as PChat, Image as PImage, Medal as PMedal, Moon as PMoon, ShieldCheck as PShield, ShoppingBag as PBag,
  TextAa as PText, Timer as PTimer, UsersThree as PUsers,
} from '@phosphor-icons/react'
import { ArrowRight, Check, ChevronDown, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import type { DailyData, DailyRow, DailySyllabusModule } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MODULE_ICONS } from './daily'
import { ButtonLink } from './ui/button'
import { Card, IconTile, Progress } from './ui/primitives'

/** After 6 pm with today's day not done: a gentle nudge (the reminder's in-app twin). */
export function EveningNudge({ data }: { data: DailyData }) {
  const { t } = useT()
  const cur = data.current
  if (!cur || cur.status !== 'open' || data.streak.today || new Date().getHours() < 18) return null
  return (
    <Card className="flex items-center gap-3 border-warning/30 bg-warning-soft/60 p-4">
      <IconTile icon={PMoon} tone="sun" size="md" />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-fg">{t('daily.habit.eveningTitle')}</p>
        <p className="text-sm text-muted">{t('daily.habit.eveningBody', { n: cur.day, m: cur.minutes })}</p>
      </div>
    </Card>
  )
}

/** Busy day? The lesson and one task still move the owner forward. */
export function TenMinCard({ d }: { d: DailyRow }) {
  const { t } = useT()
  if (d.tasks_done > 0) return null
  return (
    <Link to={`/app/day/${d.day}`} className="group block cursor-pointer">
      <Card className="flex items-center gap-3 p-4 transition-shadow group-hover:shadow-pop">
        <IconTile icon={PTimer} tone="brand" size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-fg">{t('daily.habit.tenMin')}</p>
          <p className="text-sm text-muted">{t('daily.habit.tenMinSub')}</p>
        </div>
        <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
      </Card>
    </Link>
  )
}

/** Badges, proof of work and this week's recap: the habit made visible. */
export function HabitCard({ data }: { data: DailyData }) {
  const { t } = useT()
  const { badges, proof, week } = data.habit
  const next = badges.find((b) => !b.reached)
  const proofs = [
    { key: 'posts', icon: PImage, n: proof.posts },
    { key: 'messages', icon: PChat, n: proof.messages },
    { key: 'texts', icon: PText, n: proof.texts },
    { key: 'enquiries', icon: PUsers, n: proof.enquiries },
    { key: 'orders', icon: PBag, n: proof.orders },
  ] as const
  return (
    <Card className="space-y-5 p-5">
      <section>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">{t('daily.habit.weekTitle')}</h2>
          {data.streak.count > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted"><PShield weight="fill" className="h-3.5 w-3.5 text-success" />{t('daily.habit.saverTitle')}</span>
          )}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            [week.days, t('daily.habit.weekDays', { n: week.days })],
            [week.tasks, t('daily.habit.weekTasks', { n: week.tasks })],
            [week.minutes, t('daily.habit.weekMinutes', { n: week.minutes })],
          ].map(([n, label]) => (
            <div key={String(label)} className="rounded-2xl bg-surface-2 px-2 py-3">
              <p className="font-display text-2xl font-extrabold tabular-nums text-fg">{n}</p>
              <p className="text-xs font-semibold text-muted">{String(label).replace(String(n), '').trim()}</p>
            </div>
          ))}
        </div>
        {data.streak.count > 0 && <p className="mt-2 text-xs text-muted">{t('daily.habit.saverBody')}</p>}
      </section>

      <section>
        <h2 className="font-bold">{t('daily.habit.badgesTitle')}</h2>
        <ol className="mt-3 grid grid-cols-6 gap-1.5">
          {badges.map((b) => (
            <li key={b.days} className="flex flex-col items-center gap-1" title={t('daily.habit.badge', { n: b.days })}>
              <span className={cn('grid h-10 w-10 place-items-center rounded-full',
                b.reached ? 'bg-warning text-white shadow-[0_6px_16px_-6px_var(--warning)]' : 'bg-surface-2 text-subtle')}>
                <PMedal weight={b.reached ? 'fill' : 'regular'} className="h-5 w-5" />
              </span>
              <span className={cn('text-[11px] font-bold tabular-nums', b.reached ? 'text-fg' : 'text-subtle')}>{b.days}</span>
            </li>
          ))}
        </ol>
        {next && <p className="mt-2 text-sm text-muted">{t('daily.habit.badgeNext', { n: next.days - data.done_count })}</p>}
      </section>

      <section>
        <h2 className="font-bold">{t('daily.habit.proofTitle')}</h2>
        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {proofs.map((p) => (
            <div key={p.key} className="flex flex-col items-center gap-1 rounded-2xl bg-surface-2 px-1 py-2.5 text-center">
              <p.icon weight="fill" className="h-4 w-4 text-primary" />
              <span className="font-display text-lg font-extrabold tabular-nums text-fg">{p.n}</span>
              <span className="w-full truncate text-[11px] font-semibold text-muted">{t(`daily.habit.${p.key}`)}</span>
            </div>
          ))}
        </div>
      </section>
    </Card>
  )
}

/** The owner's syllabus by module: progress per module, its topics opening the days. */
export function SyllabusList({ modules, openFirst = true }: { modules: DailySyllabusModule[]; openFirst?: boolean }) {
  const { t, pick } = useT()
  const firstOpen = modules.findIndex((m) => m.done < m.total)
  return (
    <div className="space-y-2">
      {modules.map((m, i) => {
        const Icon = MODULE_ICONS[m.icon] ?? PMedal
        const done = m.done === m.total
        return (
          <details key={m.number} open={openFirst && i === firstOpen} className="group overflow-hidden rounded-card border border-line bg-surface shadow-card">
            <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
              <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', done ? 'bg-success text-white' : 'bg-primary-soft text-primary')}>
                {done ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon weight="fill" className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-muted">{t('common.module', { n: m.place ?? i + 1 })}</span>
                <span className="block truncate font-bold text-fg">{pick(m.title)}</span>
                <Progress value={(m.done / Math.max(1, m.total)) * 100} tone="leaf" className="mt-1.5 h-1.5" />
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-muted">{m.done}/{m.total}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <ol className="divide-y divide-line border-t border-line">
              {m.topics.map((tp) => {
                const reachable = tp.status === 'open' || tp.status === 'done'
                const inner = (
                  <>
                    <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                      tp.status === 'done' ? 'bg-success text-white' : tp.status === 'open' ? 'bg-primary text-white' : 'bg-surface-2 text-subtle')}>
                      {tp.status === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : tp.status === 'locked' ? <Lock className="h-3 w-3" /> : tp.day}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[15px] font-semibold', reachable ? 'text-fg' : 'text-muted')}>{pick(tp.title)}</span>
                      <span className="block text-xs text-muted">{t('common.day', { n: tp.day })}</span>
                    </span>
                  </>
                )
                return (
                  <li key={tp.day}>
                    {reachable
                      ? <Link to={`/app/day/${tp.day}`} className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-surface-2">{inner}</Link>
                      : <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">{inner}</div>}
                  </li>
                )
              })}
            </ol>
          </details>
        )
      })}
    </div>
  )
}

/** All days done: the path keeps going (new topics and reviews are added in the admin). */
export function KeepGoingCard() {
  const { t } = useT()
  return (
    <Card className="border-success/30 bg-success-soft/50 p-6 text-center">
      <IconTile icon={PMedal} tone="leaf" size="xl" className="mx-auto" />
      <h2 className="mt-4 text-xl font-extrabold">{t('daily.habit.keepGoing')}</h2>
      <p className="mt-1 text-muted">{t('daily.habit.keepGoingBody')}</p>
      <ButtonLink to="/app/studio" variant="secondary" className="mt-4">{t('studios.creative.title')}</ButtonLink>
    </Card>
  )
}
