import { useMutation } from '@tanstack/react-query'
import { ArrowRight, BadgeCheck, Check, CreditCard, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, IconTile } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll, track, useMe, usePlans } from '@/lib/queries'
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
        'relative w-full rounded-card border-2 bg-surface p-5 text-left shadow-card transition-[border-color,box-shadow] duration-200',
        selected ? 'border-primary ring-4 ring-primary-soft' : 'border-line hover:border-primary/50',
      )}
    >
      {badge && (
        <span className={cn('absolute -top-3 left-5 rounded-full px-3 py-1 text-xs font-bold', plan.is_default ? 'bg-success text-white' : 'bg-primary text-white')}>
          {badge}
        </span>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={cn('mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2', selected ? 'border-primary bg-primary' : 'border-line-strong')}>
            {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
          </span>
          <div>
            <p className="text-lg font-bold text-fg">{pick(plan.name)}</p>
            <p className="text-sm text-muted">{pick(plan.tagline)}</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          {plan.compare_at_inr && <p className="text-sm text-subtle line-through">{inr(plan.compare_at_inr)}</p>}
          <p className="text-2xl font-extrabold text-fg">{inr(plan.price_inr)}</p>
          <p className="text-xs font-semibold text-success">{t('common.perDay', { price: `₹${plan.per_day_inr}` })}</p>
        </div>
      </div>
      <div className={cn('grid transition-[grid-template-rows] duration-300', selected ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <ul className="overflow-hidden">
          <li className="pt-4 text-xs font-bold uppercase tracking-wide text-muted">{t('plans.included')} · {t('plans.days', { n: plan.duration_days })}</li>
          {pickList(plan.features).map((f) => (
            <li key={f} className="mt-2 flex items-start gap-2 text-[15px] text-fg/85"><BadgeCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-success" />{f}</li>
          ))}
        </ul>
      </div>
    </button>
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

        <div className={cn('mt-8 grid items-start gap-5', data.plans.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')} role="radiogroup">
          {data.plans.map((p) => <PlanCard key={p.code} plan={p} selected={p.code === selected} onSelect={() => { setSelected(p.code); track('plan_selected', { plan: p.code }) }} />)}
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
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
          <button onClick={() => { track('paywall_dismissed'); nav('/app') }} className="h-9 text-sm font-semibold text-muted hover:text-primary">{t('plans.notNow')}</button>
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
