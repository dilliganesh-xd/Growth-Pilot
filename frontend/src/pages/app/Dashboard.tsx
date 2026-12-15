import {
  ChatCircleDots as PChat, Lightning as PBolt, Megaphone as PMegaphone, PaintBrush as PBrush, PhoneCall as PPhone,
  ChartLineUp as PChart, Lightbulb as PIdea, ShareNetwork as PShare, UserPlus as PUserPlus, Users as PUsers, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { ChevronRight } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { ErrorState } from '@/components/layout'
import { ApprovalCards } from '@/components/meta-connector'
import { NextOnCalendar } from './Calendar'
import { ReadyToday } from '@/components/ready-today'
import { TrialBanner } from '@/components/studios'
import { Card, IconTile, Progress, Skeleton, type AppIcon } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useAds, useDashboard, useLeads, useMe, useMeta, useWeek } from '@/lib/queries'
import type { LeadData } from '@/lib/types'
import { cn } from '@/lib/utils'
import { demoOnly, waLink } from '@/lib/leads'

function Stat({ icon, label, value, to, tone }: { icon: AppIcon; label: string; value: number | string; to: string; tone: 'brand' | 'leaf' | 'sun' | 'rose' }) {
  return (
    <Link to={to} className="group cursor-pointer">
      <Card className="h-full p-4 transition-shadow group-hover:shadow-pop">
        <IconTile icon={icon} tone={tone} size="sm" />
        <p className="mt-3 font-display text-[28px] font-bold leading-none tabular text-fg">{value}</p>
        <p className="mt-1 text-[13px] font-semibold text-muted">{label}</p>
      </Card>
    </Link>
  )
}

function Action({ icon, title, sub, to, tone }: { icon: AppIcon; title: string; sub: string; to: string; tone: 'brand' | 'leaf' | 'sun' | 'rose' | 'accent' }) {
  return (
    <Link to={to} className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-colors hover:border-primary/40 hover:bg-primary-soft/40">
      <IconTile icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-fg">{title}</span>
        <span className="block truncate text-sm text-muted">{sub}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}

function DueRow({ lead }: { lead: LeadData }) {
  const { t } = useT()
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary">{lead.name.slice(0, 1).toUpperCase()}</span>
      <Link to="/app/leads" className="min-w-0 flex-1 cursor-pointer">
        <span className="block truncate font-semibold text-fg">{lead.name}</span>
        <span className="block truncate text-sm text-muted">{lead.need || t(`v2.leads.sources.${lead.source}`)}</span>
      </Link>
      {lead.phone && (
        <>
          <a href={waLink(lead, t)} target="_blank" rel="noopener" aria-label={t('v2.leads.whatsapp')} onClick={demoOnly(lead)}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-[#25D366] text-white transition-opacity hover:opacity-90"><PWhatsapp weight="fill" className="h-5 w-5" /></a>
          <a href={`tel:+91${lead.phone}`} aria-label={t('v2.leads.call')}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-line text-fg transition-colors hover:bg-surface-2"><PPhone weight="fill" className="h-5 w-5" /></a>
        </>
      )}
    </li>
  )
}

/** Until the first ad runs: the draft ad and what is left before it can launch, so the owner picks up where they left off. */
function FinishFirstAd() {
  const { t } = useT()
  const { data: ads } = useAds()
  const { data: meta } = useMeta()
  const list = ads?.ads ?? []
  if (!ads || list.some((a) => a.status !== 'draft')) return null
  const ad = list[0]
  if (!ad) return null
  const steps = [
    { key: 'words', done: true },
    { key: 'pictures', done: ad.creatives.length > 0 },
    { key: 'meta', done: !!meta?.connector?.can_run },
    { key: 'launch', done: false },
  ]
  const done = steps.filter((x) => x.done).length
  const next = steps.find((x) => !x.done)!
  return (
    <Link to={`/app/ads/${ad.id}`} className="group block cursor-pointer">
      <Card className="border-primary/30 p-5 transition-shadow group-hover:shadow-pop">
        <div className="flex items-start gap-3">
          <IconTile icon={PMegaphone} tone="brand" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-primary">{t('v2.dash.finishKicker', { done, total: steps.length })}</p>
            <p className="mt-0.5 truncate font-bold text-fg">{ad.headline}</p>
            <p className="text-sm text-muted">{t(`v2.dash.finishNext.${next.key}`)}</p>
          </div>
          <ChevronRight className="mt-2 h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
        </div>
        <Progress value={(done / steps.length) * 100} className="mt-4" />
      </Card>
    </Link>
  )
}

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

/** This week so far: money in, people who asked, people who bought, and the first thing to do next. */
function WeekCard() {
  const { t } = useT()
  const { data: w } = useWeek()
  if (!w) return <Skeleton className="h-36" />
  const n = w.numbers
  const step = w.next_steps[0]
  const cells = [
    { label: t('v2.results.spent'), value: rupees(n.spent) },
    n.spent || n.chats ? { label: t('v2.results.chats'), value: String(n.chats) } : { label: t('v2.results.newLeads'), value: String(n.enquiries) },
    { label: t('v2.results.bought'), value: String(n.bought) },
    { label: t('v2.results.sales'), value: rupees(n.sales) },
  ]
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-fg"><PChart weight="bold" className="h-5 w-5 text-primary" />{t('v2.results.homeTitle')}</h2>
        <Link to="/app/results" className="cursor-pointer text-sm font-semibold text-primary hover:underline">{t('v2.results.seeAll')}</Link>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cells.map((c) => (
          <div key={c.label} className="min-w-0 rounded-xl bg-surface-2 px-3 py-2.5">
            <dt className="truncate text-[12px] font-semibold text-muted">{c.label}</dt>
            <dd className="mt-0.5 truncate font-display text-lg font-bold text-fg">{c.value}</dd>
          </div>
        ))}
      </dl>
      {step && (
        <Link to={step.to} className="group mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-primary/25 bg-primary-soft/40 px-3 py-2.5 transition-colors hover:border-primary/50">
          <PIdea weight="fill" className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{t(`v2.results.steps.${step.code}.title`, step.params)}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </Card>
  )
}

/** v2 Home: today's ready post, the numbers that matter (leads, follow-ups, clicks, ads) and quick actions. */
export default function Dashboard() {
  const { t } = useT()
  const { data: me } = useMe()
  const { data, isLoading, isError, refetch } = useDashboard()
  const due = useLeads('status=due')

  if (me && !me.interview_completed) return <Navigate to="/describe" replace />
  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-28" /><Skeleton className="h-96" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  return (
    <div className="space-y-5 pb-4">
      <div>
        <h1 className="text-[28px] leading-tight tracking-[-0.03em]">{t('v2.dash.hello', { name: me?.first_name ?? '' })}</h1>
        <p className="mt-1 text-muted">{t('v2.dash.sub')}</p>
      </div>
      <TrialBanner />
      <ApprovalCards />
      <FinishFirstAd />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={PUsers} tone="brand" label={t('v2.dash.newLeads')} value={data.leads.by_status.new} to="/app/leads" />
        <Stat icon={PBolt} tone={data.leads.due ? 'rose' : 'leaf'} label={t('v2.dash.due')} value={data.leads.due} to="/app/leads" />
        <Stat icon={PWhatsapp} tone="leaf" label={t('v2.dash.clicks')} value={data.clicks_week} to="/app/page" />
        <Stat icon={PMegaphone} tone="sun" label={t('v2.dash.adsRunning')} value={data.ads_running} to="/app/ads" />
      </div>
      <NextOnCalendar />
      <WeekCard />
      {data.bought_month > 0 && (
        <p className="rounded-2xl bg-success-soft/70 px-4 py-3 text-sm font-semibold text-fg">
          {t('v2.dash.boughtMonth', { n: data.bought_month, value: data.bought_value_month.toLocaleString('en-IN') })}
        </p>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        <Action icon={PMegaphone} tone="brand" title={t('v2.dash.makeAd')} sub={t('v2.dash.makeAdSub')} to="/app/ads/new" />
        <Action icon={PBrush} tone="accent" title={t('v2.dash.makePost')} sub={t('v2.dash.makePostSub')} to="/app/studio" />
        <Action icon={PUserPlus} tone="leaf" title={t('v2.dash.addLead')} sub={t('v2.dash.addLeadSub')} to="/app/leads?add=1" />
        <Action icon={PShare} tone="sun" title={t('v2.dash.sharePage')} sub={t('v2.dash.sharePageSub')} to="/app/page" />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-fg">{t('v2.dash.dueTitle')}</h2>
          <Link to="/app/leads" className="cursor-pointer text-sm font-semibold text-primary hover:underline">{t('v2.dash.seeAll')}</Link>
        </div>
        {due.data && due.data.leads.length > 0 ? (
          <ul className="mt-1 divide-y divide-line">{due.data.leads.slice(0, 4).map((l) => <DueRow key={l.id} lead={l} />)}</ul>
        ) : (
          <p className="mt-2 text-sm text-muted">{t('v2.dash.dueEmpty')}</p>
        )}
      </Card>

      {me?.has_plan && <ReadyToday />}

      <Link to="/app/coach" className={cn('flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-surface-2')}>
        <IconTile icon={PChat} tone="info" size="sm" />
        <span className="flex-1 font-semibold text-fg">{t('v2.dash.assistant')}</span>
        <ChevronRight className="h-4 w-4 text-muted" />
      </Link>
    </div>
  )
}
