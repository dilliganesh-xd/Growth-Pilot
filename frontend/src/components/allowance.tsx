import { Coins as PCoins, LockSimple as PLock, Megaphone as PMegaphone, MagicWand as PWand } from '@phosphor-icons/react'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { ApiError } from '@/lib/api'
import { useCheckout } from '@/lib/checkout'
import { queryClient, useMe, useUsage } from '@/lib/queries'
import type { UsagePart } from '@/lib/types'
import { cn } from '@/lib/utils'

/** After anything that uses an AI ad or creative: refresh the counts everywhere. */
export function refreshUsage() {
  queryClient.invalidateQueries({ queryKey: ['usage'] })
}

export const isAllowanceError = (e: unknown) => e instanceof ApiError && e.code === 'allowance_used'
export const isPlanError = (e: unknown) => e instanceof ApiError && e.code === 'plan_required'

function Meter({ icon: Icon, label, part }: { icon: typeof PMegaphone; label: string; part: UsagePart }) {
  const { t } = useT()
  const pct = part.limit ? Math.min(100, (part.used / part.limit) * 100) : 100
  const low = part.left <= Math.max(1, Math.round(part.limit * 0.2))
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-fg"><Icon weight="fill" className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{label}</span></span>
        <span className={cn('shrink-0 font-bold tabular', low ? 'text-warning' : 'text-fg')}>{t('v2.allow.left', { n: part.left })}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={part.limit} aria-valuenow={part.used} aria-label={label}>
        <span className={cn('block h-full rounded-full transition-[width] duration-500', low ? 'bg-warning' : 'bg-primary')} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[12px] text-muted">{t('v2.allow.used', { used: part.used, limit: part.limit })}</p>
    </div>
  )
}

/** This month's AI ads and creatives (or the trial's), with credits and when it resets. */
export function AllowanceBar({ className, only, more = true }: { className?: string; only?: 'ads' | 'creatives'; more?: boolean }) {
  const { t, lang } = useT()
  const { data: u } = useUsage()
  if (!u || !u.has_plan) return null
  const resets = u.resets_on ? new Date(`${u.resets_on}T00:00:00`).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'short' }) : ''
  return (
    <Card className={cn('p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{u.tier === 'trial' ? t('v2.allow.trialTitle') : t('v2.allow.title')}</p>
        {more && <ButtonLink to="/plans#more" variant="ghost" size="sm" className="-mr-2 h-8">{t('v2.allow.getMore')}</ButtonLink>}
      </div>
      <div className={cn('mt-2 grid gap-4', !only && 'sm:grid-cols-2')}>
        {only !== 'creatives' && <Meter icon={PMegaphone} label={t('v2.allow.ads')} part={u.ads} />}
        {only !== 'ads' && <Meter icon={PWand} label={t('v2.allow.creatives')} part={u.creatives} />}
      </div>
      {(u.credits > 0 || resets) && (
        <p className="mt-2 text-[12px] text-muted">
          {u.credits > 0 && <span className="inline-flex items-center gap-1 font-semibold text-fg"><PCoins weight="fill" className="h-3.5 w-3.5 text-warning" />{t('v2.allow.credits', { n: u.credits })}</span>}
          {u.credits > 0 && resets && ' · '}
          {resets && t('v2.allow.resets', { date: resets })}
        </p>
      )}
    </Card>
  )
}

/** Shown when this month's ads or creatives are used up: buy 20 credits (on a paid plan) or see bigger plans. */
export function OutOfAllowance({ kind, className }: { kind: 'ad' | 'creative'; className?: string }) {
  const { t } = useT()
  const { data: u } = useUsage()
  const credits = useCheckout(() => {
    toast.success(t('v2.allow.creditsAdded'))
    refreshUsage()
  })
  const paid = u && u.tier !== 'trial' && u.tier !== 'free'
  return (
    <Card className={cn('border-warning/40 p-5', className)} role="alert">
      <div className="flex items-start gap-3">
        <IconTile icon={kind === 'ad' ? PMegaphone : PWand} tone="sun" size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-fg">{kind === 'ad' ? t('v2.allow.outAds') : t('v2.allow.outCreatives')}</h2>
          <p className="mt-0.5 text-sm text-muted">{paid ? t('v2.allow.outBody') : t('v2.allow.outBodyTrial')}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {paid && (
          <Button variant="primary" loading={credits.busy} onClick={() => credits.buy('images_20', t('v2.allow.creditsName'), t('v2.allow.creditsNote'))}>
            <PCoins weight="fill" className="h-4 w-4" />{t('v2.allow.buyCredits')}
          </Button>
        )}
        <ButtonLink to="/plans" variant={paid ? 'secondary' : 'primary'}>{paid ? t('v2.allow.bigger') : t('v2.allow.seePlans')} <ArrowRight className="h-4 w-4" /></ButtonLink>
      </div>
      {credits.sheet}
    </Card>
  )
}

/** The free trial (or the plan) has ended: data stays, making new things needs a plan. */
export function PlanLocked({ title, className }: { title?: string; className?: string }) {
  const { t } = useT()
  const { data: me } = useMe()
  if (!me || me.has_plan) return null
  return (
    <Card className={cn('border-primary/25 bg-primary-soft/35 p-5', className)}>
      <div className="flex items-start gap-3">
        <IconTile icon={PLock} tone="brand" size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-fg">{title ?? t('v2.allow.lockedTitle')}</h2>
          <p className="mt-0.5 text-sm text-muted">{t('v2.allow.lockedBody')}</p>
        </div>
      </div>
      <ButtonLink to="/plans" block size="lg" className="mt-4">{t('v2.allow.seePlans')} <ArrowRight className="h-5 w-5" /></ButtonLink>
    </Card>
  )
}
