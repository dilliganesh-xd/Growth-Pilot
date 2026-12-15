import {
  Bell as PBell, Check as PTick, CheckCircle as PCheck, Robot as PRobot, ShieldCheck as PShield, StopCircle as PStop, User as PUser,
  Users as PUsers, Wallet as PWallet, WarningCircle as PWarn, XCircle as PX,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { Button } from '@/components/ui/button'
import { Card, Input } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useAdActivity, useApprovals } from '@/lib/queries'
import type { AdActionRow, AdMoney, ApprovalData, ConnectorState, MetaState } from '@/lib/types'
import { cn } from '@/lib/utils'

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

export function refreshConnector() {
  for (const key of ['meta', 'approvals', 'ads', 'dashboard', 'week']) queryClient.invalidateQueries({ queryKey: [key] })
}

/** This month: spent (from Meta), booked by running ads, and what is left of the limit. */
export function MoneyBar({ money, className }: { money: AdMoney; className?: string }) {
  const { t } = useT()
  const pct = (n: number) => `${Math.min(100, (n / Math.max(1, money.limit)) * 100)}%`
  return (
    <div className={className}>
      <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" role="img"
        aria-label={t('conn.moneyLine', { spent: rupees(money.spent), booked: rupees(money.booked), left: rupees(money.left), limit: rupees(money.limit) })}>
        <span className="h-full bg-primary" style={{ width: pct(money.spent) }} />
        <span className="h-full bg-primary/35" style={{ width: pct(money.booked) }} />
      </div>
      <p className="mt-1.5 text-[13px] text-muted">{t('conn.moneyLine', { spent: rupees(money.spent), booked: rupees(money.booked), left: rupees(money.left), limit: rupees(money.limit) })}</p>
    </div>
  )
}

/** Account check from Meta: each problem with where to fix it, and Check again. */
export function ChecksCard({ c }: { c: ConnectorState }) {
  const { t } = useT()
  const errText = useErrorText()
  const again = useMutation({
    mutationFn: () => api.post<MetaState>('meta/check'),
    onSuccess: (r) => {
      queryClient.setQueryData(['meta', false], r)
      refreshConnector()
      toast[r.connector?.checks_ok ? 'success' : 'error'](r.connector?.checks_ok ? t('conn.checksOk') : t('conn.checksStill'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-lg font-extrabold text-fg">{t('conn.checksTitle')}</h2>
        <p className="text-sm text-muted">{c.checks_ok ? t('conn.checksAllOk') : t('conn.checksSub')}</p>
      </div>
      <ul className="space-y-3">
        {c.checks.map((k) => (
          <li key={k.key} className="flex gap-3">
            {k.ok ? <PCheck weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <PX weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-danger" />}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-fg">{t(`conn.checks.${k.key}.title`)}</span>
              {!k.ok && (
                <span className="block text-sm text-muted">{t(`conn.checks.${k.key}.fix`)}{' '}
                  {k.fix_url && <a href={k.fix_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">{t('conn.openMeta')}<ExternalLink className="h-3.5 w-3.5" /></a>}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {!c.checks_ok && <Button variant="secondary" loading={again.isPending} onClick={() => again.mutate()}>{t('conn.checkAgain')}</Button>}
    </Card>
  )
}

const PRESETS = [3000, 5000, 10000]

/** The owner allows Growth Pilot (the app, the AI and the team) to run ads, up to a monthly limit. */
export function ConsentCard({ data, onDone }: { data: MetaState; onDone?: () => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const c = data.connector!
  const [limit, setLimit] = useState(String(c.limit ?? 5000))
  const [mode, setMode] = useState<'each' | 'auto'>(c.approval_mode ?? 'each')
  const [agree, setAgree] = useState(false)
  const n = Number(limit.replace(/[^\d]/g, '')) || 0
  const tooLow = limit !== '' && n < 500
  const account = data.ad_account?.name ?? ''
  const points = [
    t('conn.sum.who', { account }),
    t('conn.sum.money', { limit: rupees(n) }),
    t(`conn.sum.${mode}`, { limit: rupees(n) }),
    t('conn.sum.stop'),
  ]
  const text = points.join(' ')  // stored with the consent: exactly what the owner saw
  const save = useMutation({
    mutationFn: () => api.post<MetaState>('meta/consent', { monthly_limit: n, approval_mode: mode, agree, shown_text: text }),
    onSuccess: (r) => {
      queryClient.setQueryData(['meta', false], r)
      refreshConnector()
      toast.success(t('conn.allowed'))
      onDone?.()
    },
    onError: (e) => toast.error(errText(e)),
  })
  const option = (on: boolean) => cn('flex w-full cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors',
    on ? 'border-primary bg-primary-soft/50' : 'border-line bg-surface hover:border-primary/40')
  const custom = !PRESETS.includes(n)
  return (
    <Card className="space-y-6 p-5">
      <div className="flex items-start gap-3">
        <PShield weight="fill" className="mt-0.5 h-7 w-7 shrink-0 text-primary" />
        <div><h2 className="text-lg font-extrabold text-fg">{t('conn.consentTitle')}</h2><p className="text-sm text-muted">{t(c.autopilot ? 'conn.consentSub' : 'conn.consentSubOne')}</p></div>
      </div>

      {/* 1. The monthly limit: three ready amounts, or type your own. */}
      <section aria-labelledby="ad-limit-q">
        <h3 id="ad-limit-q" className="font-bold text-fg">{c.autopilot ? t('conn.limitLabel') : t('conn.limitLabel').replace(/^1\. /, '')}</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={n === p} onClick={() => setLimit(String(p))}
              className={cn('cursor-pointer rounded-2xl border-2 px-2 py-3 text-center transition-colors',
                n === p ? 'border-primary bg-primary-soft/50' : 'border-line bg-surface hover:border-primary/40')}>
              <span className={cn('block text-lg font-extrabold tabular', n === p ? 'text-primary' : 'text-fg')}>{rupees(p)}</span>
              <span className="block text-xs text-muted">{t('conn.perMonth')}</span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="relative w-44">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-muted">₹</span>
            <Input id="ad-limit" inputMode="numeric" aria-label={t('conn.limitOther')} placeholder={t('conn.limitOther')}
              value={custom ? limit : ''} onChange={(e) => setLimit(e.target.value.replace(/[^\d,]/g, '').slice(0, 9))}
              className={cn('pl-7 font-semibold tabular', custom && limit !== '' && 'border-primary')} />
          </div>
          {n >= 500 && <span className="text-sm text-muted">{t('conn.perDay', { day: rupees(Math.round(n / 30)) })}</span>}
        </div>
        {tooLow
          ? <p className="mt-2 text-sm font-semibold text-danger">{t('conn.limitLow')}</p>
          : <p className="mt-2 flex gap-2 text-sm text-muted"><PWallet weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t('conn.limitHint')}</p>}
      </section>

      {/* 2. Ask first, or autopilot within the limit. Without autopilot (META_AUTOPILOT off) it is always ask first. */}
      {c.autopilot && <fieldset>
        <legend className="font-bold text-fg">{t('conn.modeLabel')}</legend>
        <div className="mt-3 space-y-2" role="radiogroup">
          {(['each', 'auto'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={option(mode === m)}>
              <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', mode === m ? 'border-primary' : 'border-line-strong')}>
                {mode === m && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 font-semibold text-fg">{t(`conn.mode.${m}.title`)}
                  {m === 'each' && <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">{t('conn.recommended')}</span>}
                </span>
                <span className="mt-0.5 block text-sm text-muted">{t(`conn.mode.${m}.sub`)}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>}

      {/* What the owner is agreeing to, one short line each. */}
      <div className="rounded-2xl bg-surface-2 p-4">
        <p className="text-sm font-bold text-fg">{t('conn.sumTitle')}</p>
        <ul className="mt-2 space-y-2">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5 text-sm text-fg"><PTick weight="bold" className="mt-0.5 h-4 w-4 shrink-0 text-success" />{p}</li>
          ))}
        </ul>
      </div>
      <label className={cn('flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3.5 font-semibold text-fg transition-colors',
        agree ? 'border-primary bg-primary-soft/50' : 'border-line hover:border-primary/40')}>
        <input id="ad-agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
        {t('conn.agree')}
      </label>
      <Button size="lg" block disabled={!agree || n < 500} loading={save.isPending} onClick={() => save.mutate()}>{t('conn.allow')}</Button>
    </Card>
  )
}

const ACTOR_ICON = { owner: PUser, ai: PRobot, staff: PUsers, system: PBell }

/** "5 minutes ago", "in 2 days": past or future, in the owner's language. */
function ago(iso: string, lang: string) {
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000)
  const f = new Intl.RelativeTimeFormat(`${lang}-IN`, { numeric: 'auto' })
  if (Math.abs(mins) < 60) return f.format(mins, 'minute')
  if (Math.abs(mins) < 60 * 24) return f.format(Math.round(mins / 60), 'hour')
  return f.format(Math.round(mins / 1440), 'day')
}

/** One line of the activity log, in the owner's words. */
export function ActionLine({ a, withOwner = false }: { a: AdActionRow; withOwner?: boolean }) {
  const { t, lang } = useT()
  const Icon = ACTOR_ICON[a.actor] ?? PBell
  const kind = a.action.split(':')[0]
  const said = kind === 'alert' || kind === 'note'  // free text: alerts (and the demo's notes, which are not warnings)
  const what = said ? a.text : t(`conn.act.${a.action.replace(':', '_')}`, { defaultValue: t(`conn.act.${kind}`, { defaultValue: a.action }) })
  const who = a.actor === 'staff' && a.staff ? `${t('conn.who.staff')} (${a.staff})` : t(`conn.who.${a.actor === 'owner' && withOwner ? 'ownerOther' : a.actor}`)
  return (
    <li className="flex gap-3 py-2.5">
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full', kind === 'alert' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-fg')}>
        <Icon weight="fill" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block text-fg"><b className="font-semibold">{withOwner && a.owner ? `${a.owner.name} · ` : ''}{who}</b> {!said && what}
          {a.ad && !said && <> · <Link to={`/app/ads/${a.ad.id}`} className="font-semibold text-primary hover:underline">{a.ad.headline}</Link></>}
          {a.amount ? ` · ${rupees(a.amount)}` : ''}</span>
        {said && <span className="block text-muted">{what}</span>}
        {!a.ok && a.error && <span className="block text-danger">{a.error}</span>}
        <span className="block text-xs text-subtle">{ago(a.at, lang)}</span>
      </span>
    </li>
  )
}

export function ActivityCard() {
  const { t } = useT()
  const { data } = useAdActivity()
  const rows = data?.activity ?? []
  return (
    <Card className="p-5">
      <h2 className="text-lg font-extrabold text-fg">{t('conn.activityTitle')}</h2>
      <p className="text-sm text-muted">{t('conn.activitySub')}</p>
      {rows.length ? <ul className="mt-2 divide-y divide-line">{rows.slice(0, 12).map((a) => <ActionLine key={a.id} a={a} />)}</ul>
        : <p className="mt-3 text-sm text-muted">{t('conn.activityEmpty')}</p>}
    </Card>
  )
}

/** Requests from the AI ad manager or the team to spend the owner's ad money: Approve or Not now. */
export function ApprovalCards({ adId, className }: { adId?: number; className?: string }) {
  const { t, lang } = useT()
  const errText = useErrorText()
  const { data } = useApprovals()
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: number; approve: boolean }) => api.post(`approvals/${id}`, { approve }),
    onSuccess: (_r, v) => {
      refreshConnector()
      toast.success(v.approve ? t('conn.approved') : t('conn.declined'))
    },
    onError: (e) => {
      refreshConnector()
      toast.error(errText(e))
    },
  })
  const rows = (data?.approvals ?? []).filter((r) => !adId || r.ad.id === adId)
  if (!rows.length) return null
  const amountLine = (r: ApprovalData) => r.kind === 'budget' && r.payload.daily_budget
    ? t('conn.req.budgetLine', { daily: rupees(r.payload.daily_budget), days: r.payload.days, total: rupees(r.amount) })
    : t('conn.req.upTo', { total: rupees(r.amount) })
  return (
    <div className={cn('space-y-3', className)}>
      {rows.map((r) => (
        <Card key={r.id} className="border-primary/40 bg-primary-soft/30 p-4">
          <div className="flex gap-3">
            {r.ad.picture ? <img src={r.ad.picture} alt="" className="h-20 w-16 shrink-0 rounded-lg object-cover" /> : <PWarn weight="fill" className="h-8 w-8 shrink-0 text-primary" />}
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-primary">{t(`conn.who.${r.asked_by}`)}</p>
              <p className="font-bold leading-snug text-fg">{t(`conn.req.${r.kind}`, { ad: r.ad.headline })}</p>
              <p className="mt-0.5 text-sm font-semibold text-fg">{amountLine(r)}</p>
              {r.note && <p className="mt-1 text-sm text-muted">“{r.note}”</p>}
              <p className="mt-1 text-xs text-subtle">{t('conn.req.expires', { when: ago(r.expires_at, lang) })}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" loading={decide.isPending && decide.variables?.id === r.id && decide.variables.approve} onClick={() => decide.mutate({ id: r.id, approve: true })}>{t('conn.approve')}</Button>
            <Button size="sm" variant="secondary" onClick={() => decide.mutate({ id: r.id, approve: false })}>{t('conn.notNow')}</Button>
            <Link to={`/app/ads/${r.ad.id}`} className="inline-flex h-9 items-center px-2 text-sm font-semibold text-primary hover:underline">{t('conn.seeAd')}</Link>
          </div>
        </Card>
      ))}
    </div>
  )
}

/** Stop all ads, and Disconnect (with or without pausing running ads). */
export function ConnectorActions({ onEdit, autopilot }: { onEdit: () => void; autopilot?: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const [sheet, setSheet] = useState<'stop' | 'disconnect' | null>(null)
  const stop = useMutation({
    mutationFn: () => api.post<{ paused: number }>('meta/stop-all'),
    onSuccess: (r) => {
      refreshConnector()
      toast.success(t('conn.stopped', { count: r.paused }))
      setSheet(null)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const disconnect = useMutation({
    mutationFn: (stopAds: boolean) => api.del(`meta${stopAds ? '?stop=1' : ''}`),
    onSuccess: () => {
      refreshConnector()
      setSheet(null)
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onEdit}>{t(autopilot ? 'conn.editLimit' : 'conn.editLimitOnly')}</Button>
        <Button variant="secondary" onClick={() => setSheet('stop')}><PStop weight="fill" className="h-4 w-4 text-danger" />{t('conn.stopAll')}</Button>
        <Button variant="ghost" onClick={() => setSheet('disconnect')}>{t('meta.disconnect')}</Button>
      </div>
      <Sheet open={sheet === 'stop'} onOpenChange={(o) => !o && setSheet(null)} title={t('conn.stopTitle')} description={t('conn.stopSub')}>
        <Button variant="danger" size="lg" block loading={stop.isPending} onClick={() => stop.mutate()}>{t('conn.stopAll')}</Button>
      </Sheet>
      <Sheet open={sheet === 'disconnect'} onOpenChange={(o) => !o && setSheet(null)} title={t('conn.discTitle')} description={t('conn.discSub')}>
        <div className="space-y-2">
          <Button variant="danger" size="lg" block loading={disconnect.isPending && disconnect.variables === true} onClick={() => disconnect.mutate(true)}>{t('conn.discStop')}</Button>
          <Button variant="secondary" size="lg" block loading={disconnect.isPending && disconnect.variables === false} onClick={() => disconnect.mutate(false)}>{t('conn.discKeep')}</Button>
        </div>
      </Sheet>
    </>
  )
}
