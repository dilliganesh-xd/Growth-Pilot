import { CalendarStar as PCalendarStar, ShoppingBag as PShoppingBag, Storefront as PStorefront, Tag as PTag } from '@phosphor-icons/react'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useT } from '@/i18n'
import type { CampaignGoal, FestivalInfo } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { IconTile, type AppIcon } from './ui/primitives'

export const GOALS: { goal: CampaignGoal; icon: AppIcon; tone: 'brand' | 'leaf' | 'sun' }[] = [
  { goal: 'orders', icon: PShoppingBag, tone: 'brand' },
  { goal: 'walkins', icon: PStorefront, tone: 'leaf' },
  { goal: 'slow_stock', icon: PTag, tone: 'sun' },
]
export function useDateRange() {
  const { lang } = useT()
  const fmt = (d: string) => new Date(d).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'short' })
  return (a: string, b: string) => `${fmt(a)} – ${fmt(b)}`
}

/** Pick one goal for the next 4 weeks. Used to plan this campaign and the next one. */
export function GoalPicker({ initial, busy, cta, onPick }: { initial?: CampaignGoal; busy: boolean; cta: string; onPick: (g: CampaignGoal) => void }) {
  const { t } = useT()
  const [goal, setGoal] = useState<CampaignGoal>(initial ?? 'orders')
  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label={t('campaign.goalTitle')}>
        {GOALS.map(({ goal: g, icon, tone }) => (
          <button key={g} type="button" role="radio" aria-checked={goal === g} onClick={() => setGoal(g)}
            className={cn('flex items-start gap-3 rounded-tile border bg-surface p-4 text-left transition-[border-color,box-shadow] sm:flex-col',
              goal === g ? 'border-fg shadow-[0_0_0_1px_var(--fg)]' : 'border-line hover:border-line-strong')}>
            <IconTile icon={icon} tone={tone} size="md" />
            <span>
              <span className="block font-bold text-fg">{t(`campaign.goals.${g}.t`)}</span>
              <span className="block text-sm text-muted">{t(`campaign.goals.${g}.d`)}</span>
            </span>
          </button>
        ))}
      </div>
      <Button size="lg" block disabled={busy} onClick={() => onPick(goal)}>{cta} <ArrowRight className="h-5 w-5" /></Button>
    </div>
  )
}

export function FestivalAlert({ f, className }: { f: FestivalInfo; className?: string }) {
  const { t, pick } = useT()
  return (
    <div className={cn('flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning-soft/60 p-3.5', className)}>
      <IconTile icon={PCalendarStar} tone="sun" size="sm" />
      <p className="text-sm font-semibold text-fg">{t('campaign.festivalIn', { f: pick(f.name), n: f.days })}</p>
    </div>
  )
}
