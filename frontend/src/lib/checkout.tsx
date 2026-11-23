import { useMutation } from '@tanstack/react-query'
import { CreditCard, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from './api'
import { refreshAll } from './queries'
import { cn, inr } from './utils'

export interface CheckoutResp {
  order_id: number; mode: 'mock' | 'razorpay'; amount_inr: number; recurring: boolean; starts_at?: string | null
  key_id?: string; razorpay_order_id?: string; razorpay_subscription_id?: string; prefill?: { name: string; contact: string }
}
export interface Paid { paid: boolean; tier: string; plan: string; kind?: 'access' | 'pack' | 'credits'; starts_at?: string | null }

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

/**
 * Pay for anything sold: a plan, a Business Pack or image credits. Razorpay when keys are set,
 * otherwise a test-payment sheet (no money moves). `sheet` must be rendered by the caller.
 */
export function useCheckout(onPaid: (r: Paid) => void) {
  const { t } = useT()
  const errText = useErrorText()
  const [item, setItem] = useState<{ code: string; label: string; note?: string } | null>(null)
  const [mockOrder, setMockOrder] = useState<CheckoutResp | null>(null)

  const verify = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<Paid>('checkout/verify', body),
    onSuccess: async (r) => {
      setMockOrder(null)
      await refreshAll()
      onPaid(r)
    },
    onError: (e) => toast.error(errText(e)),
  })

  const start = useMutation({
    mutationFn: (it: { code: string; label: string; note?: string }) => {
      setItem(it)
      return api.post<CheckoutResp>('checkout', { plan: it.code })
    },
    onSuccess: async (o, it) => {
      if (o.mode === 'mock') {
        setMockOrder(o)
        return
      }
      if (!(await loadRazorpay()) || !window.Razorpay) {
        toast.error(t('plans.failed'))
        return
      }
      // Plans renew by themselves (UPI autopay / card mandate); packs and credits are one-time orders.
      const target = o.recurring ? { subscription_id: o.razorpay_subscription_id } : { order_id: o.razorpay_order_id, amount: o.amount_inr * 100, currency: 'INR' }
      const rzp = new window.Razorpay({
        key: o.key_id, ...target, name: 'Growth Pilot', description: it.label, prefill: o.prefill,
        theme: { color: '#7C5CFF' }, config: { display: { preferences: { show_default_blocks: true } } },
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

  const sheet = (
    <Sheet open={!!mockOrder} onOpenChange={(o) => !o && setMockOrder(null)} title={t('plans.demoTitle')} description={t('plans.demoBody')}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-4">
          <div className="min-w-0">
            <p className="font-bold text-fg">{item?.label}</p>
            <p className="text-sm text-muted">{item?.note ?? 'Growth Pilot'}</p>
          </div>
          <p className="shrink-0 text-2xl font-extrabold text-fg">{mockOrder && inr(mockOrder.amount_inr)}</p>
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
  )

  return { buy: (code: string, label: string, note?: string) => start.mutate({ code, label, note }), busy: start.isPending || verify.isPending, sheet }
}
