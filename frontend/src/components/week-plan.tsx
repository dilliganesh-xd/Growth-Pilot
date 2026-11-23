import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ArrowRight as PArrow, Bell as PBell, CalendarCheck as PCalendar, ChartBar as PChart, ChatCircleDots as PChat, Check as PCheck,
  ClipboardText as PClip, Confetti as PConfetti, FilmSlate as PFilm, Gauge as PGauge, Gift as PGift, Image as PImage, Megaphone as PMegaphone,
  Star as PStar, Tag as PTag, UserCirclePlus as PBack, Wrench as PSetup,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from './generator'
import { Button } from './ui/button'
import { Card } from './ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useBusiness } from '@/lib/queries'
import type { AppIcon } from './ui/primitives'
import type { Tr } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface WeekItem {
  key: string; kind: string; weekday: number; reason: string | null; tool: string; link: string; minutes: number; area: string
  done_at: string | null; festival?: { id: number; date: string; name: Tr }
}
export interface WeekPlanData {
  mode: 'learning' | 'grow'; week_start: string; tier: 'growth' | 'pro'; today: number; items: WeekItem[]; done: number; total: number
  today_items: WeekItem[]
}

const ICON: Record<string, { icon: AppIcon; color: string }> = {
  offer: { icon: PTag, color: '#E07A1F' }, poster: { icon: PImage, color: '#D6336C' }, reel: { icon: PFilm, color: '#0E9384' },
  posts: { icon: PMegaphone, color: '#8B5CF6' }, followup: { icon: PChat, color: '#1F9D55' }, replies: { icon: PChat, color: '#1F9D55' },
  oldcust: { icon: PBack, color: '#7A5CDB' }, reviews: { icon: PStar, color: '#E8A400' }, numbers: { icon: PChart, color: '#2563EB' },
  festival: { icon: PGift, color: '#E5735C' }, campaign: { icon: PCalendar, color: '#2563EB' }, checkin: { icon: PGauge, color: '#16163F' },
}

export const useWeekPlan = (enabled = true) =>
  useQuery({ queryKey: ['weekplan'], queryFn: () => api.get<WeekPlanData>('weekplan'), enabled, retry: false })

function useToggle() {
  const errText = useErrorText()
  return useMutation({
    mutationFn: (key: string) => api.post<WeekPlanData>(`weekplan/${key}/done`),
    onSuccess: (d) => {
      queryClient.setQueryData(['weekplan'], d)
      queryClient.invalidateQueries({ queryKey: ['content', 'calendar'] })
    },
    onError: (e) => toast.error(errText(e)),
  })
}

function ItemRow({ it, big = false, readOnly = false }: { it: WeekItem; big?: boolean; readOnly?: boolean }) {
  const { t, pick } = useT()
  const toggle = useToggle()
  const done = !!it.done_at
  const meta = ICON[it.kind] ?? ICON.posts
  const title = it.kind === 'festival' && it.festival ? t('wplan.festivalTitle', { name: pick(it.festival.name) }) : t(`wplan.items.${it.kind}.t`)
  return (
    <div className={cn('flex items-start gap-3 rounded-2xl border p-3.5 transition-colors', done ? 'border-success/30 bg-success-soft/40' : 'border-line bg-surface')}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: meta.color }}>
        <meta.icon weight="fill" className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('font-semibold leading-snug', done ? 'text-muted line-through' : 'text-fg', big && 'text-[16px]')}>{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
          {it.reason ? t(`wplan.reason.${it.reason}`) : t(`wplan.items.${it.kind}.b`)} · {t('wplan.min', { n: it.minutes })}
        </p>
        {!done && !readOnly && (
          <Link to={it.link} className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] font-semibold text-white hover:bg-primary/90">
            {t('wplan.open')} <PArrow weight="bold" className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {!readOnly && <button type="button" onClick={() => toggle.mutate(it.key)} aria-pressed={done} aria-label={t('wplan.markDone')}
        className={cn('grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border-2 transition-colors',
          done ? 'border-success bg-success text-white' : 'border-line-strong bg-surface text-subtle hover:border-success')}>
        <PCheck weight="bold" className="h-5 w-5" />
      </button>}
    </div>
  )
}

/** One weekly-plan task (the content calendar shows them on their day; past weeks are read-only). */
export function PlanTaskRow({ it, readOnly = false }: { it: WeekItem; readOnly?: boolean }) {
  return <ItemRow it={it} readOnly={readOnly} />
}

/** Grow mode on Today: today's 1-2 tasks big, the rest of the week below. */
export function TodayPlan({ plan }: { plan: WeekPlanData }) {
  const { t, tl } = useT()
  const days = tl<string[]>('wplan.days')
  const todays = plan.today_items
  const allToday = todays.length > 0 && todays.every((i) => i.done_at)
  return (
    <Card className="overflow-hidden p-0">
      <div className="bg-[linear-gradient(135deg,var(--primary)_0%,#8B5CF6_100%)] px-5 py-4 text-white">
        <p className="text-[12px] font-bold uppercase tracking-[0.12em] opacity-80">{t('wplan.growEyebrow')}</p>
        <h2 className="mt-1 text-[22px] font-bold leading-tight text-white">{t('wplan.todayTitle', { day: days[plan.today] })}</h2>
        <p className="mt-1 text-[13.5px] opacity-90">{t('wplan.progress', { done: plan.done, total: plan.total })}</p>
      </div>
      <div className="space-y-2.5 p-4">
        {todays.length === 0 ? (
          <p className="flex items-center gap-2 rounded-2xl bg-surface-2 p-4 text-[14px] text-fg"><PConfetti weight="fill" className="h-5 w-5 text-primary" />{t('wplan.restDay')}</p>
        ) : allToday ? (
          <p className="flex items-center gap-2 rounded-2xl bg-success-soft p-4 text-[14px] font-semibold text-success"><PConfetti weight="fill" className="h-5 w-5" />{t('wplan.todayDone')}</p>
        ) : null}
        {todays.map((it) => <ItemRow key={it.key} it={it} big />)}
      </div>
    </Card>
  )
}

/** The whole week, one row per day: on Grow (always) and below Today in Grow mode. */
export function WeekList({ plan, intro = false, skipToday = false }: { plan: WeekPlanData; intro?: boolean; skipToday?: boolean }) {
  const { t, tl } = useT()
  const days = tl<string[]>('wplan.days')
  const byDay = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ d, items: plan.items.filter((i) => i.weekday === d) })).filter((x) => x.items.length && !(skipToday && x.d === plan.today))
  return (
    <div className="space-y-3">
      {intro && plan.mode === 'learning' && (
        <p className="flex gap-2 rounded-2xl bg-primary-soft/60 p-3.5 text-[13.5px] text-fg"><PClip weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t('wplan.learningNote')}</p>
      )}
      <div className="flex items-center justify-between text-[13px] font-semibold text-muted">
        <span>{t(`wplan.tier.${plan.tier}`)}</span>
        <span>{t('wplan.progress', { done: plan.done, total: plan.total })}</span>
      </div>
      {byDay.map(({ d, items }) => (
        <div key={d}>
          <p className={cn('mb-1.5 text-[12px] font-bold uppercase tracking-[0.1em]', d === plan.today ? 'text-primary' : 'text-subtle')}>
            {days[d]}{d === plan.today && ` · ${t('wplan.today')}`}
          </p>
          <div className="space-y-2">{items.map((it) => <ItemRow key={it.key} it={it} />)}</div>
        </div>
      ))}
    </div>
  )
}

/** The weekly routine the learning days teach. Today's step is highlighted from the module being learned. */
const ROUTINE = ['plan', 'make', 'followup', 'bringback', 'numbers'] as const
const MODULE_STEP: Record<number, (typeof ROUTINE)[number] | 'setup'> = { 1: 'setup', 2: 'make', 3: 'make', 4: 'followup', 5: 'plan', 6: 'bringback', 7: 'make', 8: 'numbers' }
const STEP_ICON: Record<string, AppIcon> = { setup: PSetup, plan: PTag, make: PImage, followup: PChat, bringback: PBack, numbers: PChart }

export function RoutineStrip({ module, className }: { module?: number | null; className?: string }) {
  const { t } = useT()
  const step = module ? MODULE_STEP[module] : undefined
  return (
    <div className={cn('rounded-2xl border border-line bg-surface p-3.5', className)}>
      <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('wplan.routineTitle')}</p>
      <div className="mt-2.5 grid grid-cols-5 gap-1.5">
        {ROUTINE.map((s) => {
          const Icon = STEP_ICON[s]
          const on = s === step
          return (
            <div key={s} className={cn('flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center', on ? 'bg-primary text-white' : 'bg-surface-2 text-muted')}>
              <Icon weight="fill" className="h-4 w-4" />
              <span className="text-[11px] font-semibold leading-tight">{t(`wplan.routine.${s}`)}</span>
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-[12.5px] text-muted">{step === 'setup' ? t('wplan.routineSetup') : step ? t('wplan.routineToday', { step: t(`wplan.routine.${step}`) }) : t('wplan.routineSub')}</p>
    </div>
  )
}

/** Monthly growth check-in: 3 minutes, then a new Growth Score. */
export function CheckinCard() {
  const { t } = useT()
  const { data: biz } = useBusiness()
  if (!biz?.checkin_due) return null
  return (
    <Link to="/app/checkin" className="block cursor-pointer">
      <Card className="flex items-center gap-3 border-primary/30 p-4 transition-shadow hover:shadow-pop">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-contrast text-contrast-fg"><PGauge weight="fill" className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-snug text-fg">{t('wplan.checkinTitle')}</p>
          <p className="text-[13px] text-muted">{t('wplan.checkinSub')}</p>
        </div>
        <PArrow weight="bold" className="h-5 w-5 shrink-0 text-subtle" />
      </Card>
    </Link>
  )
}

function b64ToBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** Phone notifications: shown only where the app can receive them (installed app / supported browser). */
export function PushToggle({ className }: { className?: string }) {
  const { t } = useT()
  const errText = useErrorText()
  const key = useQuery({ queryKey: ['push', 'key'], queryFn: () => api.get<{ key: string | null; subscribed: boolean }>('push/key'), retry: false })
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
    navigator.serviceWorker.getRegistration().then(async (r) => {
      if (!r) return
      setReg(r)
      setOn(!!(await r.pushManager.getSubscription()))
    }).catch(() => undefined)
  }, [])
  const turnOn = useMutation({
    mutationFn: async () => {
      if (!reg || !key.data?.key) throw new Error('unsupported')
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') throw new Error('denied')
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key.data.key) })
      await api.post('push/subscribe', sub.toJSON())
    },
    onSuccess: () => { setOn(true); toast.success(t('wplan.pushOn')) },
    onError: (e) => toast.error((e as Error).message === 'denied' ? t('wplan.pushDenied') : errText(e)),
  })
  const turnOff = useMutation({
    mutationFn: async () => {
      const sub = await reg?.pushManager.getSubscription()
      if (sub) {
        await api.del('push/subscribe', { endpoint: sub.endpoint }).catch(() => undefined)
        await sub.unsubscribe()
      }
    },
    onSuccess: () => setOn(false),
  })
  if (!key.data?.key) return null
  if (!reg) return <p className={cn('rounded-2xl bg-surface-2 p-3 text-[13px] text-muted', className)}>{t('wplan.pushInstall')}</p>
  return (
    <div className={cn('flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3', className)}>
      <span className="flex items-center gap-2 text-sm font-semibold text-fg"><PBell weight="fill" className="h-4 w-4 text-primary" />{t('wplan.pushTitle')}</span>
      <Button size="sm" variant={on ? 'secondary' : 'primary'} loading={turnOn.isPending || turnOff.isPending} onClick={() => (on ? turnOff.mutate() : turnOn.mutate())}>
        {on ? t('wplan.pushTurnOff') : t('wplan.pushTurnOn')}
      </Button>
    </div>
  )
}
