import { ArrowRight, BadgeCheck, Check, Minus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useCheckout } from '@/lib/checkout'
import { FirstWeekRecap } from '@/components/journey'
import { track, usePlans, type PlansData, type TierFacts, useMe, useUsage } from '@/lib/queries'
import type { Plan, Tier } from '@/lib/types'
import { cn, inr } from '@/lib/utils'
import {
  ArrowCounterClockwise as PArrowCounterClockwise, CheckCircle as PCheckCircle, DeviceMobile as PDeviceMobile, ShieldCheck as PShieldCheck,
  Coins as PCoins, Megaphone as PMegaphone, Sparkle as PSparkle,
} from '@phosphor-icons/react'
import { AllowanceBar, refreshUsage } from '@/components/allowance'

/** On a paid plan: this month's ads and creatives, and 20 more credits for busy weeks. */
function MoreThisMonth() {
  const { t } = useT()
  const { data: u } = useUsage()
  const credits = useCheckout(() => {
    toast.success(t('v2.allow.creditsAdded'))
    refreshUsage()
  })
  if (!u?.has_plan) return null
  const paid = u.tier !== 'trial'
  return (
    <section id="more" className="mx-auto mt-12 max-w-2xl scroll-mt-24">
      <h2 className="text-center text-2xl font-extrabold">{t('v2.pricing.moreTitle')}</h2>
      <AllowanceBar className="mt-5" more={false} />
      <Card className="mt-3 flex flex-wrap items-center gap-4 p-5">
        <IconTile icon={PCoins} tone="sun" size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-fg">{t('v2.allow.creditsName')} · {inr(199)}</p>
          <p className="text-sm text-muted">{paid ? t('v2.pricing.creditsBody') : t('v2.pricing.creditsTrial')}</p>
        </div>
        {paid && <Button loading={credits.busy} onClick={() => credits.buy('images_20', t('v2.allow.creditsName'), t('v2.allow.creditsNote'))}>{t('v2.allow.buyCredits')}</Button>}
      </Card>
      {credits.sheet}
    </section>
  )
}

/** The challenge stands alone; each tier's monthly and yearly plans share one card with a switch. */
function groupPlans(plans: Plan[]) {
  const once = plans.filter((p) => p.billing === 'once')
  const tiers = [...new Set(plans.filter((p) => p.billing !== 'once').map((p) => p.tier))]
  return [...once.map((p) => [p]), ...tiers.map((tier) => plans.filter((p) => p.billing !== 'once' && p.tier === tier))]
}

function PriceLine({ plan }: { plan: Plan }) {
  const { t } = useT()
  if (plan.billing === 'once') return <span className="text-muted">{t('plans.oneTime', { n: plan.duration_days })}</span>
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-muted">{plan.billing === 'monthly' ? t('plans.perMonth') : t('plans.perYear')}</span>
      {plan.billing === 'yearly' && <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success">{t('plans.monthEquiv', { price: inr(plan.per_month_inr) })}</span>}
    </span>
  )
}

function PlanCard({ plans, selected, onSelect }: { plans: Plan[]; selected?: string; onSelect: (code: string) => void }) {
  const { t, pick, pickList } = useT()
  const active = plans.find((p) => p.code === selected)
  const plan = active ?? plans.find((p) => p.is_default) ?? plans[0]
  const on = !!active
  const badge = pick(plan.badge)
  const yearly = plans.find((p) => p.billing === 'yearly')
  const monthly = plans.find((p) => p.billing === 'monthly')
  const saving = yearly?.compare_at_inr ? yearly.compare_at_inr - yearly.price_inr : 0
  return (
    <div
      role="radio"
      aria-checked={on}
      tabIndex={0}
      onClick={() => onSelect(plan.code)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(plan.code)}
      className={cn(
        'relative flex h-full w-full cursor-pointer flex-col rounded-card border-2 bg-surface p-5 text-left shadow-card transition-[border-color,box-shadow,transform] duration-200 sm:p-6',
        on ? 'border-primary shadow-pop ring-4 ring-primary-soft' : 'border-line hover:-translate-y-0.5 hover:border-primary/50',
      )}
    >
      {badge && (
        <span className={cn('absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-bold text-white', plan.is_default ? 'bg-success' : 'bg-primary')}>{badge}</span>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg font-bold text-fg">{pick(plan.name)}</p>
        <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors', on ? 'border-primary bg-primary' : 'border-line-strong')}>
          {on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
        </span>
      </div>
      <p className="mt-1 min-h-[2.5rem] text-sm text-muted text-pretty">{pick(plan.tagline)}</p>

      {monthly && yearly && (
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1" role="radiogroup" aria-label={t('plans.billing')}>
          {[monthly, yearly].map((p) => (
            <button
              key={p.code}
              type="button"
              role="radio"
              aria-checked={plan.code === p.code}
              onClick={(e) => { e.stopPropagation(); onSelect(p.code) }}
              className={cn('h-9 rounded-full text-sm font-semibold transition-colors', plan.code === p.code ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}
            >
              {p.billing === 'monthly' ? t('plans.monthly') : t('plans.yearly')}
              {p.billing === 'yearly' && saving > 0 && <span className="ml-1 text-xs font-bold text-success">−{Math.round((saving / yearly.compare_at_inr!) * 100)}%</span>}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-end gap-2">
        <p className="font-display text-[34px] font-extrabold leading-none tracking-tight text-fg">{inr(plan.price_inr)}</p>
        {plan.compare_at_inr && <p className="pb-1 text-sm text-subtle line-through">{inr(plan.compare_at_inr)}</p>}
      </div>
      <div className="mt-2 text-sm"><PriceLine plan={plan} /></div>
      {plan.billing === 'yearly' && saving > 0 && <p className="mt-1 text-sm font-semibold text-success">{t('plans.save', { price: inr(saving) })}</p>}

      <div className="my-5 h-px bg-line" />
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('plans.included')}</p>
      <ul className="mt-1 flex-1">
        {pickList(plan.features).map((f) => (
          <li key={f} className="mt-2.5 flex items-start gap-2.5 text-[15px] leading-snug text-fg/85">
            <BadgeCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-success" />{f}
          </li>
        ))}
      </ul>
      <span className={cn('mt-6 grid h-11 place-items-center rounded-full text-sm font-bold transition-colors', on ? 'bg-primary text-white' : 'bg-surface-2 text-fg')}>
        {on ? t('plans.selected') : t('plans.select')}
      </span>
    </div>
  )
}

type Col = { key: string; name: string; price: string; once: boolean; days: number; facts: TierFacts; code: string }

/** Side-by-side table so owners see exactly what each choice gives them. */
function CompareTable({ data, groups, selected, onSelect }: { data: PlansData; groups: Plan[][]; selected?: string; onSelect: (code: string) => void }) {
  const { t, pick } = useT()
  const cols: Col[] = groups.map((g) => {
    const p = g.find((x) => x.code === selected) ?? g.find((x) => x.billing === 'monthly') ?? g[0]
    const price = p.billing === 'once' ? inr(p.price_inr) : `${inr(p.price_inr)}${p.billing === 'monthly' ? t('plans.perMonthShort') : t('plans.perYearShort')}`
    return { key: p.code, code: p.code, name: pick(p.name), price, once: p.billing === 'once', days: p.duration_days, facts: data.tiers[(p.tier || 'sprint') as Exclude<Tier, 'free'>] }
  })
  const yes = <Check className="mx-auto h-5 w-5 text-success" strokeWidth={3} aria-label={t('plans.yes')} />
  const no = <Minus className="mx-auto h-5 w-5 text-subtle" aria-label={t('plans.no')} />
  // v2: what each plan makes each month (apps/billing/allowance.py), then what every plan has.
  const rows: { label: string; cell: (c: Col) => ReactNode }[] = [
    { label: t('v2.pricing.rows.ads'), cell: (c) => c.facts.ads_per_month || no },
    { label: t('v2.pricing.rows.creatives'), cell: (c) => c.facts.creatives_per_month || no },
    { label: t('v2.pricing.rows.videos'), cell: (c) => c.facts.videos_per_month || no },
    { label: t('v2.pricing.rows.launch'), cell: () => yes },
    { label: t('v2.pricing.rows.ready'), cell: () => yes },
    { label: t('v2.pricing.rows.leads'), cell: () => yes },
    { label: t('v2.pricing.rows.results'), cell: () => yes },
    { label: t('plans.rows.packs'), cell: (c) => c.facts.packs_included || no },
    { label: t('v2.pricing.rows.coach'), cell: (c) => c.facts.coach_per_day },
  ]
  if (cols.length < 2) return null
  return (
    <section className="mt-12">
      <h2 className="text-center text-2xl font-extrabold">{t('plans.compareTitle')}</h2>
      <p className="mx-auto mt-1 max-w-xl text-center text-muted">{t('plans.compareSub')}</p>
      <Card className="mt-5 overflow-hidden p-0">
        <table className="w-full table-fixed border-collapse text-[13px] sm:text-[15px]">
          <thead>
            <tr>
              <th className="w-[40%] p-3 text-left text-[11px] font-bold uppercase tracking-wide text-muted sm:p-4 sm:text-xs" scope="col">{t('plans.included')}</th>
              {cols.map((c) => (
                <th key={c.key} scope="col" className={cn('px-1 py-3 text-center align-bottom leading-tight sm:p-3', c.code === selected && 'bg-primary-soft')}>
                  <button type="button" onClick={() => onSelect(c.code)} className="w-full rounded-xl px-1 py-1 hover:text-primary">
                    <span className="block font-bold text-fg">{c.name}</span>
                    <span className="mt-0.5 block text-xs font-semibold text-muted sm:text-sm">{c.price}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-line">
                <th scope="row" className="p-3 text-left font-medium leading-snug text-fg sm:p-4">{r.label}</th>
                {cols.map((c) => (
                  <td key={c.key} className={cn('px-1 py-3 text-center font-semibold leading-tight text-fg sm:p-3', c.code === selected && 'bg-primary-soft')}>{r.cell(c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}

export default function Plans() {
  const { t, pick, lang } = useT()
  const nav = useNavigate()
  const { data, isLoading, isError, refetch } = usePlans()
  const { data: me } = useMe()
  const [selected, setSelected] = useState<string>()
  const fmt = (d: string) => new Date(d).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'long' })
  const checkout = useCheckout((r) => {
    if (r.starts_at) {
      toast.success(t('plans.switched', { date: fmt(r.starts_at) }))
      nav('/app/me', { replace: true })
    } else {
      // Trial completed -> select plan -> payment -> subscription activated.
      toast.success(t('plans.activated'))
      nav('/app', { replace: true })
    }
  })

  useEffect(() => {
    if (data && !selected) setSelected((data.plans.find((p) => p.is_default) ?? data.plans[0])?.code)
  }, [data, selected])

  if (isLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (isError || !data) return <FlowLayout><ErrorState onRetry={() => refetch()} /></FlowLayout>

  if (!data.plans.length) {
    return (
      <FlowLayout>
        <Card className="mx-auto max-w-md p-8 text-center">
          <IconTile icon={PCheckCircle} tone="leaf" size="xl" className="mx-auto" />
          <h1 className="mt-4 text-2xl font-extrabold">{data.scheduled ? t('plans.switchSet', { plan: pick(data.scheduled.name) }) : t('plans.onGrowth')}</h1>
          <p className="mt-1 text-muted">{data.scheduled ? t('plans.switchSetBody', { date: fmt(data.scheduled.starts_at) }) : t('plans.onGrowthBody')}</p>
          <ButtonLink to="/app" size="lg" className="mt-5">{t('results.toApp')} <ArrowRight className="h-5 w-5" /></ButtonLink>
        </Card>
      </FlowLayout>
    )
  }

  const groups = groupPlans(data.plans)
  const plan = data.plans.find((p) => p.code === selected)
  const cur = data.current
  const launch = data.launch && data.plans.some((p) => p.launch_price)
  const priceText = plan ? `${inr(plan.price_inr)}${plan.billing === 'monthly' ? t('plans.perMonthShort') : plan.billing === 'yearly' ? t('plans.perYearShort') : ''}` : ''
  function choose(code: string) {
    setSelected(code)
    track('plan_selected', { plan: code })
  }

  return (
    <FlowLayout wide>
      <div className="mx-auto max-w-4xl pb-32">
        <div className="text-center">
          <h1 className="mx-auto max-w-2xl text-[1.75rem] font-extrabold leading-tight text-balance sm:text-4xl">
            {cur ? t('plans.switchTitle')
              : data.growth?.percent ? t('plans.title', { name: data.name, pct: data.growth.percent })
                : data.growth ? t('plans.titleRupees', { name: data.name, v: inr(data.growth.year) })
                  : t('v2.pricing.title')}
          </h1>
          {!cur && data.growth && (
            <p className="mx-auto mt-2 max-w-xl text-[13px] text-subtle">{t('plans.growthNote', { v: inr(data.growth.year) })}</p>
          )}
          {!cur && <FirstWeekRecap />}
          <p className="mx-auto mt-3 max-w-xl text-muted">
            {cur ? t('plans.switchSub', { plan: pick(cur.name), date: cur.renews_at ? fmt(cur.renews_at) : '' }) : t('v2.pricing.sub')}
          </p>
          {!cur && me?.trial.used && (
            <p className={cn('mx-auto mt-4 flex max-w-xl items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold',
              me.trial.active ? 'bg-primary-soft text-primary' : 'bg-warning-soft text-warning')}>
              {me.trial.active ? t('plans.trialLeft', { n: me.trial.days_left }) : t('v2.pricing.trialOver')}
            </p>
          )}
          {launch && !cur && (
            <p className="mx-auto mt-4 inline-flex max-w-xl items-center gap-2 rounded-full bg-success-soft px-4 py-2 text-sm font-semibold text-success">
              <PSparkle weight="fill" className="h-4 w-4 shrink-0" /> {t('plans.launchNote')}
            </p>
          )}
        </div>

        <div className={cn('mx-auto mt-9 grid gap-5', groups.length > 2 ? 'max-w-5xl md:grid-cols-3' : groups.length > 1 ? 'max-w-3xl md:grid-cols-2' : 'max-w-md')} role="radiogroup">
          {groups.map((g) => <PlanCard key={g[0].code} plans={g} selected={selected} onSelect={choose} />)}
        </div>

        <p className="mx-auto mt-5 flex max-w-2xl items-start gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          <PMegaphone weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t('v2.pricing.adSpend')}
        </p>

        <CompareTable data={data} groups={groups} selected={selected} onSelect={choose} />

        <MoreThisMonth />

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            { icon: PArrowCounterClockwise, title: t('plans.moneyBack'), body: t('plans.moneyBackBody') },
            { icon: PShieldCheck, title: t('plans.cancelAny'), body: t('plans.cancelAnyBody') },
            { icon: PDeviceMobile, title: t('plans.payMethods'), body: 'GPay · PhonePe · Paytm · BHIM' },
          ].map(({ icon: Icon, title, body }) => (
            <Card key={title} className="flex items-start gap-3 p-4">
              <IconTile icon={Icon} tone="leaf" size="md" />
              <div>
                <p className="font-bold text-fg">{title}</p>
                <p className="text-sm text-muted">{body}</p>
              </div>
            </Card>
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-xl text-center text-sm text-muted">{t('v2.pricing.anchor')}</p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-surface/95 pb-safe backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col gap-1.5 px-4 py-3">
          <Button size="lg" block disabled={!plan} loading={checkout.busy}
            onClick={() => plan && checkout.buy(plan.code, pick(plan.name), plan.billing === 'once' ? undefined : t(plan.billing === 'yearly' ? 'plans.renewsYearly' : 'plans.renewsMonthly'))}>
            {plan && <span className="min-w-0 truncate">{t(cur ? 'plans.switchTo' : 'plans.choose', { plan: pick(plan.name) })} · {priceText}</span>}
            <ArrowRight className="h-5 w-5 shrink-0" />
          </Button>
          <button onClick={() => { track('paywall_dismissed'); nav(cur ? '/app/me' : me?.member || me?.has_plan ? '/app' : '/') }} className="h-9 text-sm font-semibold text-muted hover:text-primary">
            {cur ? t('plans.keepPlan') : t('v2.pricing.notNow')}
          </button>
        </div>
      </div>

      {checkout.sheet}
    </FlowLayout>
  )
}
