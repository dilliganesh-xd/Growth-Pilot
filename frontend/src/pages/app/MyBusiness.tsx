import { MetaLogo as PMeta, Storefront as PStorefront } from '@phosphor-icons/react'
import { ProductPhotos } from '@/components/product-photos'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, LifeBuoy, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { changeLanguage } from '@/components/brand'
import { useErrorText } from '@/components/generator'
import { BrandCard, GoalCard } from '@/components/brand-card'
import { ReminderCard } from '@/components/reminder'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, Field, Input, Skeleton, Textarea, IconTile } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { LANGS, useT } from '@/i18n'
import { api } from '@/lib/api'
import { AllowanceBar } from '@/components/allowance'
import { useBilling, useBusiness, useMe } from '@/lib/queries'
import { cn } from '@/lib/utils'
import {
  Brain as PBrain, CreditCard as PCreditCard, Envelope as PEnvelope,
  FileText as PFileText, Globe as PGlobe, SignOut as PSignOut, Target as PTarget, WhatsappLogo as PWhatsappLogo,
} from '@phosphor-icons/react'

const FIELDS = ['shop_name', 'city', 'stage', 'products', 'customers', 'price_range', 'best_sellers', 'slow_movers', 'channels', 'posting_frequency', 'skill_level', 'interests', 'brand_voice', 'notes'] as const

function MemoryCard() {
  const { t, pick } = useT()
  const qc = useQueryClient()
  const errText = useErrorText()
  const { data } = useBusiness()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Record<string, string>>({})

  const save = useMutation({
    mutationFn: () => api.patch('business', form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business'] })
      setEditing(false)
      toast.success(t('common.saved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  if (!data) return <Skeleton className="h-96" />

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-3 text-lg font-bold"><IconTile icon={PBrain} tone="brand" size="sm" />{t('me.memoryTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('me.memorySub')}</p>
        </div>
        {!editing && (
          <Button size="sm" variant="soft" onClick={() => { setForm(data.fields); setEditing(true) }}>
            <Pencil className="h-4 w-4" /> {t('common.edit')}
          </Button>
        )}
      </div>

      {editing ? (
        <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
          {FIELDS.map((f) => (
            <Field key={f} label={t(`me.fields.${f}`)} htmlFor={`f-${f}`}>
              {f === 'notes' ? (
                <Textarea id={`f-${f}`} rows={3} value={form[f] ?? ''} onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))} maxLength={1000} />
              ) : (
                <Input id={`f-${f}`} value={form[f] ?? ''} onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))} maxLength={200} />
              )}
            </Field>
          ))}
          <div className="sticky bottom-20 flex gap-2 bg-surface py-2 lg:bottom-0">
            <Button variant="secondary" block onClick={() => setEditing(false)}>{t('common.cancel')}</Button>
            <Button type="submit" block loading={save.isPending}>{t('common.save')}</Button>
          </div>
        </form>
      ) : (
        <dl className="mt-4 divide-y divide-line">
          <div className="grid grid-cols-[minmax(120px,40%)_1fr] gap-3 py-3">
            <dt className="text-sm font-semibold text-muted">{t('results.fields.business')}</dt>
            <dd className="font-semibold text-fg">{pick(data.segment)}</dd>
          </div>
          {FIELDS.map((f) => (
            <div key={f} className="grid grid-cols-[minmax(120px,40%)_1fr] gap-3 py-3">
              <dt className="text-sm font-semibold text-muted">{t(`me.fields.${f}`)}</dt>
              <dd className={cn('whitespace-pre-line', data.fields[f] ? 'font-semibold text-fg' : 'text-subtle')}>{data.fields[f] || t('me.notAdded')}</dd>
            </div>
          ))}
        </dl>
      )}
      {data.memory_summary && !editing && (
        <div className="mt-4 rounded-2xl bg-surface-2 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('me.coachNotes')}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-fg/85">{data.memory_summary}</p>
        </div>
      )}
    </Card>
  )
}

/** Stops renewal. Access stays until the end of the period already paid for. */
function CancelSubscription() {
  const { t } = useT()
  const qc = useQueryClient()
  const errText = useErrorText()
  const [open, setOpen] = useState(false)
  const cancel = useMutation({
    mutationFn: () => api.post('billing/subscription/cancel'),
    onSuccess: () => {
      toast.success(t('me.cancelDone'))
      setOpen(false)
      qc.invalidateQueries({ queryKey: ['billing'] })
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-2 h-9 text-sm font-semibold text-muted underline-offset-4 hover:text-danger hover:underline">
        {t('me.cancel')}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t('me.cancelTitle')} description={t('me.cancelBody')}>
        <div className="grid gap-2">
          <Button block variant="secondary" onClick={() => setOpen(false)}>{t('me.cancelKeep')}</Button>
          <Button block variant="ghost" className="text-danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>{t('me.cancelConfirm')}</Button>
        </div>
      </Sheet>
    </>
  )
}

function PlanCard() {
  const { t, pick, lang } = useT()
  const qc = useQueryClient()
  const errText = useErrorText()
  const { data } = useBilling()
  const [refundFor, setRefundFor] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const refund = useMutation({
    mutationFn: () => api.post('billing/refund', { order_id: refundFor, reason }),
    onSuccess: () => {
      toast.success(t('me.refundSent'))
      setRefundFor(null)
      setReason('')
      qc.invalidateQueries({ queryKey: ['billing'] })
    },
    onError: (e) => toast.error(errText(e)),
  })
  if (!data) return <Skeleton className="h-40" />
  const fmt = (d: string) => new Date(d).toLocaleDateString(lang === 'en' ? 'en-IN' : `${lang}-IN`, { day: 'numeric', month: 'short', year: 'numeric' })
  const sub = data.subscription

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold"><IconTile icon={PCreditCard} tone="brand" size="sm" />{t('me.planTitle')}</h2>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-4">
        <div>
          <p className="font-bold text-fg">{data.current ? pick(data.current.plan) : t('me.freePlan')}</p>
          {sub?.current_end ? (
            <p className="text-sm text-muted">
              {sub.cancel_at_period_end ? t('me.subEnds', { date: fmt(sub.current_end) }) : t('me.subRenews', { date: fmt(sub.current_end), price: sub.price_inr })}
            </p>
          ) : data.current && <p className="text-sm text-muted">{t('me.endsOn', { date: fmt(data.current.ends_at) })}</p>}
        </div>
        {data.tier === 'free' || data.tier === 'sprint' || data.tier === 'trial'
          ? <ButtonLink to="/plans" size="sm">{t('me.upgrade')}</ButtonLink>
          : sub && !data.scheduled && <ButtonLink to="/plans" size="sm" variant="secondary">{t('me.changePlan')}</ButtonLink>}
      </div>
      {data.scheduled?.starts_at && (
        <p className="mt-2 rounded-2xl bg-primary-soft px-4 py-3 text-sm font-semibold text-primary">
          {t('me.switching', { plan: pick(data.scheduled.plan), date: fmt(data.scheduled.starts_at) })}
        </p>
      )}
      <AllowanceBar className="mt-4 shadow-none" />
      {sub && !sub.cancel_at_period_end && <CancelSubscription />}
      {data.orders.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-bold uppercase tracking-wide text-muted">{t('me.payments')}</h3>
          <ul className="mt-2 divide-y divide-line">
            {data.orders.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-fg">{pick(o.plan)} · ₹{o.amount_inr}</p>
                  <p className="text-sm text-muted">{o.paid_at ? fmt(o.paid_at) : ''}</p>
                </div>
                {o.refund_status ? (
                  <Badge tone={o.refund_status === 'approved' ? 'leaf' : o.refund_status === 'pending' ? 'sun' : 'rose'}>{t(`me.refundStatus.${o.refund_status}`)}</Badge>
                ) : o.refund_eligible ? (
                  <Button size="sm" variant="secondary" onClick={() => setRefundFor(o.id)}>{t('me.refund')}</Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 text-xs text-muted">{sub ? t('me.renewNote') : ''} {t('me.refundWindow', { n: data.refund_days })}</p>
      <Sheet open={refundFor !== null} onOpenChange={(o) => !o && setRefundFor(null)} title={t('me.refund')} description={t('plans.moneyBackBody')}>
        <div className="space-y-3">
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('me.refundReason')} aria-label={t('me.refundReason')} maxLength={300} />
          <Button block loading={refund.isPending} onClick={() => refund.mutate()}>{t('me.refundSend')}</Button>
        </div>
      </Sheet>
    </Card>
  )
}

export default function MyBusiness() {
  const { t, lang } = useT()
  const nav = useNavigate()
  const { hash } = useLocation()
  const qc = useQueryClient()
  const errText = useErrorText()
  const { data: me } = useMe()
  const { data: biz, isLoading, isError, refetch } = useBusiness()
  const [deleting, setDeleting] = useState(false)
  const [confirm, setConfirm] = useState('')

  const logout = useMutation({
    mutationFn: () => api.post('auth/logout'),
    onSuccess: () => {
      qc.clear()
      nav('/', { replace: true })
    },
  })
  const del = useMutation({
    mutationFn: () => api.post('me/delete', { confirm }),
    onSuccess: () => {
      qc.clear()
      toast.success(t('me.deleted'))
      nav('/', { replace: true })
    },
    onError: (e) => toast.error(errText(e)),
  })

  // Opened from the Creative Studio's "Brand templates": go straight to Brand identity.
  useEffect(() => {
    if (biz && hash === '#brand') setTimeout(() => document.getElementById('brand')?.scrollIntoView({ behavior: 'smooth' }), 150)
  }, [biz, hash])

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-72" /></div>
  if (isError || !biz) return <ErrorState onRetry={() => refetch()} />

  return (
    <div className="space-y-5">
      <PageHeader title={t('me.title')} sub={t('me.titleSub')} />

      {/* v2: Meta ads (Instagram & Facebook, on the owner's own ad account) and the product photos used in ads. */}
      <Link to="/app/meta" className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-primary/40 hover:bg-primary-soft/40">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-[#0866FF] text-white"><PMeta weight="bold" className="h-6 w-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-fg">{t('meta.title')}</span>
          <span className="block text-sm text-muted">{t('meta.cardSub')}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
      </Link>
      <Card className="p-5">
        <h2 className="text-lg font-bold text-fg">{t('photos.title')}</h2>
        <p className="mb-3 text-sm text-muted">{t('photos.sub')}</p>
        <ProductPhotos />
      </Card>

      {/* v2: the business's public page and WhatsApp links (no Growth Score). */}
      <Link to="/app/page" className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-primary/40 hover:bg-primary-soft/40">
        <IconTile icon={PStorefront} tone="leaf" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-fg">{t('v2.page.title')}</span>
          <span className="block text-sm text-muted">{t('v2.page.sub')}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
      </Link>

      <MemoryCard />
      <GoalCard />
      <ReminderCard />
      <BrandCard />
      <PlanCard />

      <Card className="divide-y divide-line">
        <div className="p-5">
          <h2 className="flex items-center gap-3 font-bold"><IconTile icon={PGlobe} tone="brand" size="sm" />{t('lang.label')}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup">
            {LANGS.map((l) => (
              <button
                key={l.code}
                role="radio"
                aria-checked={lang === l.code}
                onClick={() => changeLanguage(l.code, true)}
                className={cn('h-12 rounded-2xl border-2 text-[15px] font-bold', lang === l.code ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:bg-surface-2')}
              >
                {l.native}
              </button>
            ))}
          </div>
        </div>
        <Link to="/goal" className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-2">
          <IconTile icon={PTarget} tone="accent" size="sm" /><span className="flex-1 font-semibold text-fg">{t('daily.changeGoal')}</span><ChevronRight className="h-5 w-5 text-muted" />
        </Link>
        {me?.support.whatsapp && (
          <a href={`https://wa.me/${me.support.whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-2">
            <IconTile icon={PWhatsappLogo} color="#1F9D55" size="sm" /><span className="flex-1 font-semibold text-fg">{t('me.supportWa')}</span><ChevronRight className="h-5 w-5 text-muted" />
          </a>
        )}
        {me?.support.email && (
          <a href={`mailto:${me.support.email}`} className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-2">
            <IconTile icon={PEnvelope} tone="brand" size="sm" /><span className="flex-1 font-semibold text-fg">{t('me.supportEmail')}</span><ChevronRight className="h-5 w-5 text-muted" />
          </a>
        )}
        {!me?.support.whatsapp && !me?.support.email && (
          <div className="flex min-h-14 items-center gap-3 px-5 py-3 text-muted"><LifeBuoy className="h-5 w-5" />{t('me.support')}</div>
        )}
        <Link to="/privacy" className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-2">
          <IconTile icon={PFileText} tone="brand" size="sm" /><span className="flex-1 font-semibold text-fg">{t('me.legal')}</span><ChevronRight className="h-5 w-5 text-muted" />
        </Link>
        <button onClick={() => logout.mutate()} className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface-2">
          <IconTile icon={PSignOut} tone="muted" size="sm" /><span className="flex-1 font-semibold text-fg">{t('me.logout')}</span>
        </button>
        <button onClick={() => setDeleting(true)} className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left text-danger hover:bg-danger-soft">
          <Trash2 className="h-5 w-5" /><span className="flex-1 font-semibold">{t('me.deleteTitle')}</span>
        </button>
      </Card>

      <Sheet open={deleting} onOpenChange={setDeleting} title={t('me.deleteTitle')} description={t('me.deleteBody')}>
        <div className="space-y-3">
          <Field label={t('me.deleteLabel')} htmlFor="del-confirm">
            <Input id="del-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          </Field>
          <Button variant="danger" block disabled={confirm !== 'DELETE'} loading={del.isPending} onClick={() => del.mutate()}>{t('me.deleteBtn')}</Button>
        </div>
      </Sheet>
    </div>
  )
}
