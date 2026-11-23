import { useMutation, useQuery } from '@tanstack/react-query'
import {
  ChartLineUp as PChart, ChatCircleDots as PChat, CheckCircle as PCheck, Fire as PFire, Image as PImage, Sparkle as PSparkle,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { changeLanguage, LogoMark } from './brand'
import { useErrorText } from './generator'
import { Button } from './ui/button'
import { Card, Field, Input } from './ui/primitives'
import { LANGS, useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useDaily, useMe } from '@/lib/queries'
import type { Lang } from '@/lib/types'

const LANG_KEY = 'ingage.langPicked'
export const langPicked = () => {
  try {
    return !!localStorage.getItem(LANG_KEY)
  } catch {
    return true
  }
}

/** The very first screen: the owner picks their language before any question. */
export function LanguageScreen({ onDone }: { onDone: () => void }) {
  const { t } = useT()
  const pick = (code: Lang) => {
    changeLanguage(code, false)
    try {
      localStorage.setItem(LANG_KEY, '1')
    } catch {
      // Private mode: ask again next time, no harm.
    }
    onDone()
  }
  return (
    <div className="mx-auto flex max-w-md flex-col items-center pt-8 text-center">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-6 text-[28px] leading-tight">{t('journey.langTitle')}</h1>
      <p className="mt-2 text-muted">{t('journey.langSub')}</p>
      <div className="mt-8 w-full space-y-3">
        {LANGS.map((l) => (
          <button key={l.code} type="button" onClick={() => pick(l.code)}
            className="flex min-h-16 w-full cursor-pointer items-center justify-between rounded-2xl border-2 border-line bg-surface px-5 text-left transition-colors duration-200 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary">
            <span>
              <span className="block font-display text-[22px] font-bold text-fg">{l.native}</span>
              {l.native !== l.english && <span className="text-[13px] text-muted">{l.english}</span>}
            </span>
            <span className="text-2xl text-subtle">›</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** This week's enquiries and orders, from Today or Grow, any day of the week. */
export function WeekNumbersCard({ always = false }: { always?: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const q = useQuery({ queryKey: ['daily', 'week'], queryFn: () => api.get<{ numbers: { enquiries: number; orders: number } | null }>('daily/week') })
  const [enq, setEnq] = useState('')
  const [ord, setOrd] = useState('')
  const [editing, setEditing] = useState(false)
  const save = useMutation({
    mutationFn: () => api.post('daily/week', { enquiries: Number(enq), orders: Number(ord) }),
    onSuccess: () => {
      setEditing(false)
      queryClient.invalidateQueries({ queryKey: ['daily'] })
      queryClient.invalidateQueries({ queryKey: ['results'] })
      toast.success(t('journey.weekSaved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  if (!q.data) return null
  const n = q.data.numbers
  // The week is counted at the weekend: the form opens on Saturday and Sunday (a Sunday 6 pm reminder goes out if it
  // is still empty). Saved numbers can be corrected any day on Grow.
  const day = new Date().getDay()
  const weekend = day === 0 || day === 6
  if (n && !editing) {
    if (!always) return null
    return (
      <Card className="flex items-center gap-3 p-4">
        <PCheck weight="fill" className="h-6 w-6 shrink-0 text-success" />
        <p className="min-w-0 flex-1 text-[14px] text-fg">{t('journey.weekDone', { e: n.enquiries, o: n.orders })}</p>
        <button type="button" onClick={() => { setEnq(String(n.enquiries)); setOrd(String(n.orders)); setEditing(true) }}
          className="cursor-pointer text-[13px] font-semibold text-primary hover:underline">{t('opp.change')}</button>
      </Card>
    )
  }
  if (!weekend && !editing) {
    if (!always) return null
    return (
      <Card className="flex items-start gap-3 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-surface-2 text-muted"><PChart weight="fill" className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="font-semibold leading-snug text-fg">{t('journey.weekTitle')}</p>
          <p className="text-[13.5px] text-muted">{t('journey.weekLater')}</p>
        </div>
      </Card>
    )
  }
  const ok = (v: string) => v !== '' && Number(v) >= 0
  return (
    <Card className="border-primary/25 p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><PChart weight="fill" className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h2 className="font-bold leading-snug">{t('journey.weekTitle')}</h2>
          <p className="text-[13.5px] text-muted">{t('journey.weekSub')}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label={t('daily.numbers.enquiries')} htmlFor="wk-enq">
          <Input id="wk-enq" type="number" inputMode="numeric" min={0} value={enq} onChange={(e) => setEnq(e.target.value)} placeholder="0" />
        </Field>
        <Field label={t('daily.numbers.orders')} htmlFor="wk-ord">
          <Input id="wk-ord" type="number" inputMode="numeric" min={0} value={ord} onChange={(e) => setOrd(e.target.value)} placeholder="0" />
        </Field>
      </div>
      <Button className="mt-3" block disabled={!ok(enq) || !ok(ord)} loading={save.isPending} onClick={() => save.mutate()}>{t('journey.weekSave')}</Button>
    </Card>
  )
}

/** Before the prices: what the owner did in their free week. */
export function FirstWeekRecap() {
  const { t } = useT()
  const { data: me } = useMe()
  const { data } = useDaily()
  // Nothing to show before the first day is done: zeros would only discourage.
  if (!me?.trial.used || !data || data.done_count < 1) return null
  const p = data.habit.proof
  const items = [
    { k: 'days', v: data.done_count, icon: PCheck },
    { k: 'posts', v: p.posts, icon: PImage },
    { k: 'messages', v: p.messages + p.texts, icon: PChat },
    { k: 'streak', v: data.streak.count, icon: PFire },
  ]
  return (
    <Card className="relative mx-auto mt-6 max-w-2xl overflow-hidden p-5 text-left">
      <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
      <p className="relative flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.12em] text-primary"><PSparkle weight="fill" className="h-4 w-4" />{t('journey.recapEyebrow')}</p>
      <h2 className="relative mt-1 text-[20px] font-bold">{me.trial.active ? t('journey.recapTitleSoFar') : t('journey.recapTitle')}</h2>
      <div className="relative mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {items.map(({ k, v, icon: Icon }) => (
          <div key={k} className="rounded-2xl bg-surface-2 p-3">
            <Icon weight="fill" className="h-5 w-5 text-primary" />
            <p className="mt-1.5 font-display text-[24px] font-bold tabular text-fg">{v}</p>
            <p className="text-[12.5px] text-muted">{t(`journey.recap.${k}`)}</p>
          </div>
        ))}
      </div>
      {(p.enquiries > 0 || p.orders > 0) && (
        <p className="relative mt-3 rounded-2xl bg-success-soft px-3.5 py-2.5 text-[14px] font-semibold text-success">{t('journey.recapResults', { e: p.enquiries, o: p.orders })}</p>
      )}
      <p className="relative mt-3 text-[14px] text-muted">{t('journey.recapNext')}</p>
    </Card>
  )
}

/** Right after sharing: one tap to say it is posted, so the task ticks without coming back. */
export function PostedPrompt({ onYes, loading, sent = false }: { onYes: () => void; loading?: boolean; sent?: boolean }) {
  const { t } = useT()
  const [hidden, setHidden] = useState(false)
  if (hidden) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-success/40 bg-success-soft/70 p-4 animate-fade-up">
      <PCheck weight="fill" className="h-7 w-7 shrink-0 text-success" />
      <p className="min-w-0 flex-1 font-semibold text-fg">{sent ? t('journey.sentAsk') : t('journey.postedAsk')}</p>
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" onClick={() => setHidden(true)}>{t('journey.notYet')}</Button>
        <Button size="sm" variant="success" loading={loading} onClick={onYes}>{sent ? t('journey.sentYes') : t('journey.postedYes')}</Button>
      </div>
    </div>
  )
}

export function useTourSeen() {
  const key = 'ingage.tourSeen'
  const seen = (() => {
    try {
      return !!localStorage.getItem(key)
    } catch {
      return true
    }
  })()
  const mark = () => {
    try {
      localStorage.setItem(key, '1')
    } catch {
      // Private mode.
    }
  }
  return { seen, mark }
}

