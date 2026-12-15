/**
 * A launched ad's results from Meta, and every ad on the owner's Meta ad account.
 *
 * - MetaAdStatus: Meta's status in plain words (and why, when Meta rejects it or finds a problem), the numbers, each
 *   day's chats and spend, Instagram vs Facebook, who saw it, and the controls: pause, turn back on, change budget,
 *   stop, refresh, open in Meta.
 * - MetaAccountAds: this month on the whole ad account and every campaign on it, also ones made in Meta's Ads
 *   Manager; those can be paused here (turning them back on is done in Ads Manager: it is outside the limit).
 */
import {
  ArrowSquareOut as POut, ArrowsClockwise as PSync, CheckCircle as PCheck, CurrencyInr as PRupee, Hourglass as PHourglass,
  MetaLogo as PMeta, Pause as PPause, Play as PPlay, Sparkle as PSparkle, Stop as PStop, WarningCircle as PWarn,
} from '@phosphor-icons/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from './generator'
import { LimitFit } from './ad-launch'
import { Button } from './ui/button'
import { Card, Chip, Field, Input, Skeleton } from './ui/primitives'
import { Sheet } from './ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useMe, useMeta } from '@/lib/queries'
import type { AdData, InsightRow, MetaAccountAds } from '@/lib/types'
import { cn } from '@/lib/utils'

const r = (n: number) => n.toLocaleString('en-IN')

function refresh(ad: AdData, next?: AdData) {
  if (next) queryClient.setQueryData(['ads', ad.id], next)
  queryClient.invalidateQueries({ queryKey: ['ads'] })
  queryClient.invalidateQueries({ queryKey: ['meta'] })
  queryClient.invalidateQueries({ queryKey: ['meta-ads'] })
}

// --- Meta's status in plain words -------------------------------------------------------------------------------

type Tone = 'good' | 'wait' | 'off' | 'bad'
const STATUS: Record<string, { key: string; tone: Tone }> = {
  ACTIVE: { key: 'running', tone: 'good' }, PREAPPROVED: { key: 'approved', tone: 'good' },
  IN_PROCESS: { key: 'review', tone: 'wait' }, PENDING_REVIEW: { key: 'review', tone: 'wait' },
  PAUSED: { key: 'paused', tone: 'off' }, CAMPAIGN_PAUSED: { key: 'paused', tone: 'off' }, ADSET_PAUSED: { key: 'paused', tone: 'off' },
  DISAPPROVED: { key: 'rejected', tone: 'bad' }, WITH_ISSUES: { key: 'problem', tone: 'bad' },
  PENDING_BILLING_INFO: { key: 'payment', tone: 'bad' }, ARCHIVED: { key: 'removed', tone: 'off' }, DELETED: { key: 'removed', tone: 'off' },
}
const TONE: Record<Tone, string> = {
  good: 'bg-success-soft text-success', wait: 'bg-warning-soft text-warning', off: 'bg-surface-2 text-muted', bad: 'bg-danger-soft text-danger',
}

export function statusOf(metaStatus: string, ended = false) {
  if (ended) return { key: 'ended', tone: 'off' as Tone }
  return STATUS[metaStatus] ?? { key: metaStatus ? 'other' : 'review', tone: 'off' as Tone }
}

export function StatusPill({ status, ended = false }: { status: string; ended?: boolean }) {
  const { t } = useT()
  const s = statusOf(status, ended)
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold', TONE[s.tone])}>
      {s.tone === 'wait' ? <PHourglass weight="fill" className="h-3.5 w-3.5" /> : s.tone === 'bad' ? <PWarn weight="fill" className="h-3.5 w-3.5" />
        : s.tone === 'good' ? <PCheck weight="fill" className="h-3.5 w-3.5" /> : null}
      {t(`adResults.status.${s.key}`, { defaultValue: status.replace(/_/g, ' ').toLowerCase() })}
    </span>
  )
}

// --- Small charts: one measure each, one colour, numbers always written ---------------------------------------

/** Bars for each day of one measure (chats or rupees). Hover or tap a bar for the day and the value. */
function DayBars({ title, days, value, format }: { title: string; days: { date: string }[]; value: (i: number) => number; format: (n: number) => string }) {
  const max = Math.max(1, ...days.map((_, i) => value(i)))
  const label = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  const total = days.reduce((s, _, i) => s + value(i), 0)
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2 text-sm"><span className="font-semibold text-fg">{title}</span>
        <span className="tabular text-muted">{format(total)}</span></figcaption>
      <div className="mt-2 flex h-28 items-end gap-[2px] border-b border-line" role="img" aria-label={`${title}: ${days.map((d, i) => `${label(d.date)} ${format(value(i))}`).join(', ')}`}>
        {days.map((d, i) => (
          <div key={d.date} className="group relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center" title={`${label(d.date)}: ${format(value(i))}`}>
            <div className="w-full max-w-7 rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(value(i) ? 4 : 0, (value(i) / max) * 100)}%` }} />
            <span className="pointer-events-none absolute -top-7 z-10 hidden whitespace-nowrap rounded-lg bg-fg px-2 py-1 text-[11px] font-semibold text-bg group-hover:block">
              {label(d.date)} · {format(value(i))}</span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-subtle"><span>{days[0] && label(days[0].date)}</span><span>{days.length > 1 && label(days[days.length - 1].date)}</span></div>
    </figure>
  )
}

/** One horizontal bar per group (Instagram, Facebook, age group...), the value written beside it. */
function SplitBars({ title, rows }: { title: string; rows: { label: string; value: number; note: string }[] }) {
  const max = Math.max(1, ...rows.map((x) => x.value))
  return (
    <figure className="min-w-0">
      <figcaption className="text-sm font-semibold text-fg">{title}</figcaption>
      <ul className="mt-2 space-y-2">
        {rows.map((x) => (
          <li key={x.label} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-2 text-sm">
            <span className="truncate text-muted">{x.label}</span>
            <span className="h-3 rounded-r-[4px] bg-surface-2"><span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${Math.max(x.value ? 3 : 0, (x.value / max) * 100)}%` }} /></span>
            <span className="tabular text-right text-fg">{x.note}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="font-display text-xl font-bold tabular text-fg">{value}</p>
      <p className="text-xs text-muted">{label}</p>
      {sub && <p className="mt-0.5 text-[11px] text-subtle">{sub}</p>}
    </div>
  )
}

// --- One ad -------------------------------------------------------------------------------------------------------

const DAY_CHOICES = [3, 7, 14, 30]

/** Change a live ad's daily budget or number of days. Raising it follows the monthly limit (and approvals). */
function BudgetSheet({ ad, open, onOpenChange }: { ad: AdData; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const [daily, setDaily] = useState(ad.daily_budget)
  const [days, setDays] = useState(ad.days)
  const save = useMutation({
    mutationFn: () => api.post<AdData>(`ads/${ad.id}/meta`, { action: 'budget', daily_budget: daily, days }),
    onSuccess: (next) => {
      refresh(ad, next)
      toast.success(t('adResults.budgetSaved'))
      onOpenChange(false)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const extra = Math.max(0, daily * days - ad.total_budget)
  const choices = DAY_CHOICES.includes(ad.days) ? DAY_CHOICES : [...DAY_CHOICES, ad.days].sort((a, b) => a - b)
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('adResults.budgetTitle')} description={t('adResults.budgetSub')}>
      <div className="space-y-4">
        <Field label={t('v2.ad.perDay')} htmlFor="rb-daily"><Input id="rb-daily" inputMode="numeric" value={daily} onChange={(e) => setDaily(Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.ad.days')}</legend>
          <div className="flex flex-wrap gap-2">{choices.map((d) => <Chip key={d} selected={days === d} onClick={() => setDays(d)} className="min-h-10 py-1.5">{t('v2.ad.nDays', { count: d })}</Chip>)}</div>
        </fieldset>
        <p className="rounded-xl bg-surface-2 px-4 py-3 font-semibold text-fg">{t('v2.ad.total', { total: r(daily * days) })}</p>
        {extra > 0 && <LimitFit total={extra} days={days} backTo={`/app/ads/${ad.id}`} />}
        <p className="text-xs text-muted">{t('adResults.budgetNote')}</p>
        <Button size="lg" block loading={save.isPending} disabled={daily < 100} onClick={() => save.mutate()}>{t('adResults.budgetSave')}</Button>
      </div>
    </Sheet>
  )
}

/** A launched Meta ad: status in plain words, results and charts from Meta, and every control. */
export function MetaAdStatus({ ad }: { ad: AdData }) {
  const { data: me } = useMe()
  const { t } = useT()
  const errText = useErrorText()
  const [budget, setBudget] = useState(false)
  const act = useMutation({
    mutationFn: (action: 'pause' | 'resume' | 'stop' | 'sync') => api.post<AdData>(`ads/${ad.id}/meta`, { action }),
    onSuccess: (next, action) => {
      refresh(ad, next)
      if (action !== 'sync') toast.success(t(`launch.done.${action}`))
    },
    onError: (e) => toast.error(errText(e)),
  })
  const ended = ad.status === 'ended'
  const s = statusOf(ad.meta_status, ended)
  const ins = ad.insights
  const tot = ins?.total
  const spent = tot?.spent ?? ad.spent ?? 0
  const chats = tot?.chats ?? ad.messages ?? 0
  const perChat = spent && chats ? Math.round(spent / chats) : null
  const days = ins?.days ?? []
  const places = (ins?.places ?? []).filter((p) => p.impressions || p.spent || p.chats || p.reach)
  const ages = Object.values((ins?.people ?? []).reduce<Record<string, InsightRow & { age: string }>>((acc, p) => {
    const a = acc[p.age] ?? { age: p.age, spent: 0, reach: 0, impressions: 0, clicks: 0, chats: 0 }
    a.spent += p.spent; a.reach += p.reach; a.impressions += p.impressions; a.clicks += p.clicks; a.chats += p.chats
    acc[p.age] = a
    return acc
  }, {})).sort((a, b) => a.age.localeCompare(b.age))
  const women = (ins?.people ?? []).filter((p) => p.gender === 'female').reduce((n, p) => n + p.reach, 0)
  const men = (ins?.people ?? []).filter((p) => p.gender === 'male').reduce((n, p) => n + p.reach, 0)
  const byChats = places.some((p) => p.chats) // show chats when Meta counted any, else people reached
  const ageByChats = ages.some((a) => a.chats)
  const used = ad.total_budget ? Math.min(100, Math.round((spent / ad.total_budget) * 100)) : 0
  return (
    <Card className="space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-fg"><PMeta weight="fill" className="h-5 w-5 text-[#0866FF]" />{t('launch.onFacebook')}</h2>
        <StatusPill status={ad.meta_status || 'IN_PROCESS'} ended={ended} />
      </div>
      <div className={cn('rounded-xl p-3 text-sm', s.tone === 'bad' ? 'bg-danger-soft text-fg' : 'bg-surface-2 text-muted')} role={s.tone === 'bad' ? 'alert' : undefined}>
        <p>{t(`adResults.explain.${s.key}`, { defaultValue: '' })}</p>
        {s.tone === 'bad' && ad.review_note && <p className="mt-1.5 font-semibold">{t('adResults.metaSays', { note: ad.review_note })}</p>}
        {s.tone === 'bad' && ad.ads_manager_url && (
          <a href={ad.ads_manager_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            {t('adResults.fixInMeta')}<POut weight="bold" className="h-3.5 w-3.5" /></a>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('adResults.spentOf', { total: r(ad.total_budget) })} value={`₹${r(spent)}`}
          sub={<span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-primary" style={{ width: `${used}%` }} /></span>} />
        <Stat label={t('v2.ad.chats')} value={r(chats)} sub={perChat ? t('adResults.perChat', { v: r(perChat) }) : undefined} />
        <Stat label={t('launch.reach')} value={r(tot?.reach ?? ad.reach ?? 0)} sub={tot?.frequency ? t('adResults.timesEach', { n: tot.frequency }) : undefined} />
        <Stat label={t('adResults.seen')} value={r(tot?.impressions ?? ad.impressions ?? 0)} sub={tot?.cpm ? t('adResults.per1000', { v: r(tot.cpm) }) : undefined} />
      </div>

      {days.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2">
          <DayBars title={t('adResults.chatsByDay')} days={days} value={(i) => days[i].chats} format={(n) => r(n)} />
          <DayBars title={t('adResults.spentByDay')} days={days} value={(i) => days[i].spent} format={(n) => `₹${r(n)}`} />
        </div>
      )}
      {(places.length > 0 || ages.length > 0) && (
        <div className="grid gap-5 sm:grid-cols-2">
          {places.length > 0 && (
            <SplitBars title={byChats ? t('adResults.whereChats') : t('adResults.whereReach')}
              rows={places.map((p) => ({ label: t(`adResults.place.${p.place}`, { defaultValue: p.place }), value: byChats ? p.chats : p.reach,
                note: byChats ? t('adResults.nChats', { count: p.chats }) : r(p.reach) }))} />
          )}
          {ages.length > 0 && (
            <div className="space-y-2">
              <SplitBars title={ageByChats ? t('adResults.agesChats') : t('adResults.agesReach')}
                rows={ages.map((a) => ({ label: a.age, value: ageByChats ? a.chats : a.reach, note: ageByChats ? t('adResults.nChats', { count: a.chats }) : r(a.reach) }))} />
              {women + men > 0 && <p className="text-xs text-muted">{t('adResults.genders', { women: Math.round((women / (women + men)) * 100), men: Math.round((men / (women + men)) * 100) })}</p>}
            </div>
          )}
        </div>
      )}
      {!ins && <p className="text-sm text-muted">{t('adResults.noResultsYet')}</p>}

      <div className="flex flex-wrap gap-2">
        {ad.status === 'launched' && <Button variant="secondary" onClick={() => act.mutate('pause')} loading={act.isPending && act.variables === 'pause'}><PPause weight="fill" className="h-4 w-4" />{t('launch.pause')}</Button>}
        {ad.status === 'paused' && me?.has_plan && <Button onClick={() => act.mutate('resume')} loading={act.isPending && act.variables === 'resume'}><PPlay weight="fill" className="h-4 w-4" />{t('launch.resume')}</Button>}
        {!ended && me?.has_plan && <Button variant="secondary" onClick={() => setBudget(true)}><PRupee weight="bold" className="h-4 w-4" />{t('adResults.changeBudget')}</Button>}
        {!ended && <Button variant="ghost" onClick={() => { if (window.confirm(t('launch.stopConfirm'))) act.mutate('stop') }}><PStop weight="fill" className="h-4 w-4" />{t('launch.stop')}</Button>}
        <Button variant="ghost" onClick={() => act.mutate('sync')} loading={act.isPending && act.variables === 'sync'}><PSync weight="bold" className="h-4 w-4" />{t('launch.refresh')}</Button>
        {ad.ads_manager_url && <a href={ad.ads_manager_url} target="_blank" rel="noreferrer" className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
          {t('adResults.openInMeta')}<POut weight="bold" className="h-4 w-4" /></a>}
      </div>
      <p className="text-xs text-subtle">{ad.synced_at ? `${t('launch.synced', { time: new Date(ad.synced_at).toLocaleString() })} ` : ''}{t('adResults.freshness')}</p>
      <p className="flex items-center gap-1.5 text-xs text-muted"><PSparkle weight="fill" className="h-3.5 w-3.5 text-primary" />{t('launch.leadsHint')}</p>
      {budget && <BudgetSheet ad={ad} open={budget} onOpenChange={setBudget} />}
    </Card>
  )
}

// --- Every ad on the Meta ad account ----------------------------------------------------------------------------

export const useMetaAds = (enabled: boolean) => useQuery({
  queryKey: ['meta-ads'], enabled, retry: false, staleTime: 60_000,
  queryFn: () => api.get<MetaAccountAds>('meta/ads'),
})

/** This month on the owner's Meta ad account, and every campaign on it (also ones made in Ads Manager). */
export function MetaAccountAdsCard() {
  const { t } = useT()
  const errText = useErrorText()
  const { data: meta } = useMeta()
  const on = !!meta?.connected && !!meta?.ready
  const { data, isLoading, isError, error } = useMetaAds(on)
  const reload = useMutation({
    mutationFn: () => api.get<MetaAccountAds>('meta/ads?fresh=1'),
    onSuccess: (d) => queryClient.setQueryData(['meta-ads'], d),
    onError: (e) => toast.error(errText(e)),
  })
  const pause = useMutation({
    mutationFn: (c: { id: string; name: string }) => api.post<{ ok: boolean }>(`meta/campaigns/${c.id}/pause`, { name: c.name }),
    onSuccess: () => {
      toast.success(t('launch.done.pause'))
      queryClient.invalidateQueries({ queryKey: ['ads'] })
      reload.mutate()
    },
    onError: (e) => toast.error(errText(e)),
  })
  if (!on) return null
  if (isLoading) return <Skeleton className="h-48" />
  if (isError || !data) return <Card className="p-5 text-sm text-muted">{t('adResults.accountError')} {errText(error)}</Card>
  const m = data.month
  const live = data.campaigns.filter((c) => c.status === 'ACTIVE').length
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-fg"><PMeta weight="fill" className="h-5 w-5 text-[#0866FF]" />{t('adResults.accountTitle')}</h2>
          <p className="text-sm text-muted">{t('adResults.accountSub', { count: live })}</p>
        </div>
        <Button variant="ghost" size="sm" loading={reload.isPending} onClick={() => reload.mutate()}><PSync weight="bold" className="h-4 w-4" />{t('launch.refresh')}</Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('adResults.monthSpent')} value={`₹${r(m.spent)}`} />
        <Stat label={t('v2.ad.chats')} value={r(m.chats)} sub={m.chats && m.spent ? t('adResults.perChat', { v: r(Math.round(m.spent / m.chats)) }) : undefined} />
        <Stat label={t('launch.reach')} value={r(m.reach)} />
        <Stat label={t('adResults.linkClicks')} value={r(m.clicks)} />
      </div>
      {data.campaigns.length === 0 ? <p className="text-sm text-muted">{t('adResults.noCampaigns')}</p> : (
        <ul className="divide-y divide-line">
          {data.campaigns.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold text-fg">{c.headline || c.name}</span>
                  <StatusPill status={c.status} />
                </p>
                <p className="text-xs text-muted">
                  {c.ad ? t('adResults.madeHere') : t('adResults.madeInMeta')}
                  {c.daily_budget ? ` · ${t('adResults.perDayShort', { v: r(c.daily_budget) })}` : ''}
                  {` · ₹${r(c.spent)} ${t('adResults.spentShort')}`}{c.chats ? ` · ${t('adResults.nChats', { count: c.chats })}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {c.ad ? <Link to={`/app/ads/${c.ad}`} className="inline-flex h-9 cursor-pointer items-center rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-soft">{t('adResults.seeResults')}</Link> : (
                  <>
                    {c.status === 'ACTIVE' && <Button size="sm" variant="secondary" loading={pause.isPending && pause.variables?.id === c.id}
                      onClick={() => { if (window.confirm(t('adResults.pauseOutside', { name: c.name }))) pause.mutate({ id: c.id, name: c.name }) }}>
                      <PPause weight="fill" className="h-4 w-4" />{t('launch.pause')}</Button>}
                    <a href={c.ads_manager_url} target="_blank" rel="noreferrer" aria-label={t('adResults.openInMeta')}
                      className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-soft"><POut weight="bold" className="h-4 w-4" />{t('adResults.metaShort')}</a>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-subtle">{t('adResults.outsideNote')} {t('adResults.freshness')}</p>
    </Card>
  )
}
