import { useMutation } from '@tanstack/react-query'
import { ArrowRight, BadgeCheck, Check, CreditCard, Minus, Smartphone } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, IconTile } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll, track, useMe, usePlans, type PlansData, type TierFacts } from '@/lib/queries'
import type { Plan } from '@/lib/types'
import { cn, inr } from '@/lib/utils'
import { ArrowCounterClockwise as PArrowCounterClockwise, DeviceMobile as PDeviceMobile, ShieldCheck as PShieldCheck } from '@phosphor-icons/react'

interface CheckoutResp {
  order_id: number; mode: 'mock' | 'razorpay'; amount_inr: number
  key_id?: string; razorpay_order_id?: string; prefill?: { name: string; contact: string }
}

declare global {
  interface Window { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void } }
}

function loadRazorpay() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true)
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
}

function PlanCard({ plan, selected, onSelect }: { plan: Plan; selected: boolean; onSelect: () => void }) {
  const { t, pick, pickList } = useT()
  const badge = pick(plan.badge)
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'relative flex h-full w-full flex-col rounded-card border-2 bg-surface p-5 text-left shadow-card transition-[border-color,box-shadow,transform] duration-200 sm:p-6',
        selected ? 'border-primary shadow-pop ring-4 ring-primary-soft' : 'border-line hover:-translate-y-0.5 hover:border-primary/50',
      )}
    >
      {badge && (
        <span className={cn('absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-bold text-white', plan.is_default ? 'bg-success' : 'bg-primary')}>
          {badge}
        </span>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg font-bold text-fg">{pick(plan.name)}</p>
        <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors', selected ? 'border-primary bg-primary' : 'border-line-strong')}>
          {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
        </span>
      </div>
      <p className="mt-1 min-h-[2.5rem] text-sm text-muted text-pretty">{pick(plan.tagline)}</p>

      <div className="mt-4 flex items-end gap-2">
        <p className="font-display text-[34px] font-extrabold leading-none tracking-tight text-fg">{inr(plan.price_inr)}</p>
        {plan.compare_at_inr && <p className="pb-1 text-sm text-subtle line-through">{inr(plan.compare_at_inr)}</p>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">{t('plans.forDays', { n: plan.duration_days })}</span>
        <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success">{t('common.perDay', { price: `₹${plan.per_day_inr}` })}</span>
      </div>

      <div className="my-5 h-px bg-line" />
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('plans.included')}</p>
      <ul className="mt-1 flex-1">
        {pickList(plan.features).map((f) => (
          <li key={f} className="mt-2.5 flex items-start gap-2.5 text-[15px] leading-snug text-fg/85">
            <BadgeCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-success" />{f}
          </li>
        ))}
      </ul>
      <span className={cn('mt-6 grid h-11 place-items-center rounded-full text-sm font-bold transition-colors', selected ? 'bg-primary text-white' : 'bg-surface-2 text-fg')}>
        {selected ? t('plans.selected') : t('plans.select')}
      </span>
    </button>
  )
}

type Col = { key: string; name: string; price: string; days: number | null; facts: TierFacts; code?: string }

/** Side-by-side table, the free plan included, so owners see exactly what each choice gives them. */
function CompareTable({ data, selected, onSelect }: { data: PlansData; selected?: string; onSelect: (code: string) => void }) {
  const { t, pick } = useT()
  const cols: Col[] = [
    { key: 'free', name: t('plans.free'), price: t('plans.freePrice'), days: null, facts: data.tiers.free },
    ...data.plans.map((p) => ({ key: p.code, code: p.code, name: pick(p.name), price: inr(p.price_inr), days: p.duration_days, facts: data.tiers[p.tier] })),
  ]
  const yes = <Check className="mx-auto h-5 w-5 text-success" strokeWidth={3} aria-label={t('plans.yes')} />
  const no = <Minus className="mx-auto h-5 w-5 text-subtle" aria-label={t('plans.no')} />
  const rows: { label: string; cell: (c: Col) => ReactNode }[] = [
    { label: t('plans.rows.report'), cell: () => yes },
    { label: t('plans.rows.challenge'), cell: (c) => (c.facts.challenge ? yes : no) },
    { label: t('plans.rows.weeklyTasks'), cell: (c) => (c.facts.weekly_tasks ? c.facts.weekly_tasks : no) },
    { label: t('plans.rows.lessons'), cell: (c) => t('plans.nOfTotal', { n: c.facts.lessons, total: c.facts.lessons_total }) },
    { label: t('plans.rows.helpers'), cell: (c) => c.facts.helpers_per_day },
    { label: t('plans.rows.coach'), cell: (c) => c.facts.coach_per_day },
    { label: t('plans.rows.length'), cell: (c) => (c.days ? t('plans.days', { n: c.days }) : t('plans.always')) },
  ]
  return (
    <section className="mt-12">
      <h2 className="text-center text-2xl font-extrabold">{t('plans.compareTitle')}</h2>
      <p className="mx-auto mt-1 max-w-xl text-center text-muted">{t('plans.compareSub')}</p>
      <Card className="mt-5 overflow-hidden p-0">
        <table className="w-full table-fixed border-collapse text-[13px] sm:text-[15px]">
          <thead>
            <tr>
              <th className="w-[30%] p-3 text-left text-[11px] font-bold uppercase tracking-wide text-muted sm:w-[34%] sm:p-4 sm:text-xs" scope="col">
                {t('plans.included')}
              </th>
              {cols.map((c) => (
                <th key={c.key} scope="col" className={cn('px-1 py-3 text-center align-bottom leading-tight sm:p-3', c.code === selected && 'bg-primary-soft')}>
                  {c.code ? (
                    <button type="button" onClick={() => onSelect(c.code!)} className="w-full rounded-xl px-1 py-1 hover:text-primary">
                      <span className="block font-bold text-fg">{c.name}</span>
                      <span className="mt-0.5 block text-xs font-semibold text-muted sm:text-sm">{c.price}</span>
                    </button>
                  ) : (
                    <>
                      <span className="block font-bold text-fg">{c.name}</span>
                      <span className="mt-0.5 block text-xs font-semibold text-muted sm:text-sm">{c.price}</span>
                    </>
                  )}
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
  const { t, pick } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data: me } = useMe()
  const { data, isLoading, isError, refetch } = usePlans()
  const [selected, setSelected] = useState<string>()
  const [mockOrder, setMockOrder] = useState<CheckoutResp | null>(null)

  useEffect(() => {
    if (data && !selected) setSelected((data.plans.find((p) => p.is_default) ?? data.plans[0])?.code)
  }, [data, selected])

  const verify = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<{ paid: boolean; tier: string; plan: string }>('checkout/verify', body),
    onSuccess: async (r) => {
      await refreshAll()
      nav(`/welcome?tier=${r.tier}`, { replace: true })
    },
    onError: (e) => toast.error(errText(e)),
  })

  const checkout = useMutation({
    mutationFn: () => api.post<CheckoutResp>('checkout', { plan: selected }),
    onSuccess: async (o) => {
      if (o.mode === 'mock') {
        setMockOrder(o)
        return
      }
      const ok = await loadRazorpay()
      if (!ok || !window.Razorpay) {
        toast.error(t('plans.failed'))
        return
      }
      const plan = data?.plans.find((p) => p.code === selected)
      const rzp = new window.Razorpay({
        key: o.key_id,
        order_id: o.razorpay_order_id,
        amount: o.amount_inr * 100,
        currency: 'INR',
        name: 'InGage AI',
        description: plan ? pick(plan.name) : '',
        prefill: o.prefill,
        theme: { color: '#7C5CFF' },
        config: { display: { preferences: { show_default_blocks: true } } },
        handler: (r: Record<string, string>) => verify.mutate({ order_id: o.order_id, ...r }),
      })
      rzp.on('payment.failed', (r) => {
        const reason = (r as { error?: { reason?: string } })?.error?.reason ?? 'failed'
        api.post('checkout/failed', { reason }).catch(() => undefined)
        toast.error(t('plans.failed'))
      })
      rzp.open()
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (isError || !data) return <FlowLayout><ErrorState onRetry={() => refetch()} /></FlowLayout>

  const plan = data.plans.find((p) => p.code === selected)
  const free = data.tiers.free
  function choose(code: string) {
    setSelected(code)
    track('plan_selected', { plan: code })
  }

  return (
    <FlowLayout wide>
      <div className="mx-auto max-w-4xl pb-32">
        {me?.paywall_due && (
          <div className="mb-5 rounded-2xl bg-success-soft px-4 py-3 text-center font-semibold text-success">{t('plans.freeWeekDone')}</div>
        )}
        <div className="text-center">
          <h1 className="mx-auto max-w-2xl text-[1.75rem] font-extrabold leading-tight text-balance sm:text-4xl">
            {data.score !== null ? t('plans.title', { name: data.name, score: data.score }) : t('plans.titleNoScore')}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-muted">{t('plans.sub')}</p>
        </div>

        <div className={cn('mt-9 grid gap-5', data.plans.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')} role="radiogroup">
          {data.plans.map((p) => <PlanCard key={p.code} plan={p} selected={p.code === selected} onSelect={() => choose(p.code)} />)}
        </div>

        <CompareTable data={data} selected={selected} onSelect={choose} />

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            { icon: PArrowCounterClockwise, title: t('plans.moneyBack'), body: t('plans.moneyBackBody') },
            { icon: PShieldCheck, title: t('plans.noAutoRenew'), body: t('plans.secure') },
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
        <p className="mx-auto mt-6 max-w-xl text-center text-sm text-muted">{t('plans.anchor')}</p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-surface/95 pb-safe backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col gap-1.5 px-4 py-3">
          <Button size="lg" block disabled={!plan} loading={checkout.isPending || verify.isPending} onClick={() => checkout.mutate()}>
            {plan && <span className="min-w-0 truncate">{t('plans.choose', { plan: pick(plan.name) })} · {inr(plan.price_inr)}</span>}
            <ArrowRight className="h-5 w-5 shrink-0" />
          </Button>
          <button onClick={() => { track('paywall_dismissed'); nav('/app') }} className="flex min-h-9 flex-col items-center justify-center text-sm font-semibold text-muted hover:text-primary">
            {t('plans.continueFree')}
            <span className="text-xs font-normal text-subtle">{t('plans.freeNote', { lessons: free.lessons, coach: free.coach_per_day })}</span>
          </button>
        </div>
      </div>

      <Sheet open={!!mockOrder} onOpenChange={(o) => !o && setMockOrder(null)} title={t('plans.demoTitle')} description={t('plans.demoBody')}>
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-surface-2 p-4">
            <div>
              <p className="font-bold text-fg">{plan && pick(plan.name)}</p>
              <p className="text-sm text-muted">InGage AI</p>
            </div>
            <p className="text-2xl font-extrabold text-fg">{mockOrder && inr(mockOrder.amount_inr)}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold text-muted">
            {['UPI', 'Card', 'Netbanking'].map((m, i) => (
              <div key={m} className={cn('rounded-xl border-2 p-3', i === 0 ? 'border-primary bg-primary-soft text-primary' : 'border-line')}>
                {i === 0 ? <Smartphone className="mx-auto mb-1 h-5 w-5" /> : <CreditCard className="mx-auto mb-1 h-5 w-5" />}{m}
              </div>
            ))}
          </div>
          <Button size="lg" block variant="success" loading={verify.isPending} onClick={() => mockOrder && verify.mutate({ order_id: mockOrder.order_id })}>
            {verify.isPending ? t('plans.paying') : t('plans.demoPay', { price: mockOrder ? inr(mockOrder.amount_inr) : '' })}
          </Button>
        </div>
      </Sheet>
    </FlowLayout>
  )
}
