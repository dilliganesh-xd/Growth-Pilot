import { CalendarStar as PCalendarStar, ShoppingBag as PShoppingBag, Sparkle as PSparkle, Storefront as PStorefront, Tag as PTag } from '@phosphor-icons/react'
import { ArrowRight, Check, ChevronDown, Copy, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import type { AiKind, CampaignGoal, CampaignTool, FestivalInfo, Tr } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'
import { Generator } from './generator'
import { Button, ButtonLink } from './ui/button'
import { IconTile, type AppIcon } from './ui/primitives'

const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']

/** A campaign task or a pack task. */
export interface TaskLike { tool: CampaignTool; ai_kind?: AiKind | ''; topic?: Tr | null; message?: Tr | null; festival?: number | null; done?: boolean }

/** After saving on a tool screen, tick the campaign or pack task it was opened from. */
export async function tickTask(params: URLSearchParams) {
  const task = params.get('task')
  const pack = params.get('pack')
  const ptask = params.get('ptask')
  if (task) await api.post('campaign/done', { key: task, done: true }).catch(() => undefined)
  if (pack && ptask) await api.post(`packs/${pack}/done`, { task: ptask, done: true }).catch(() => undefined)
  const mission = params.get('mission')
  const mstep = params.get('mstep')
  if (mission && mstep) await api.post(`missions/${mission}/done`, { step: mstep, done: true }).catch(() => undefined)
}

/** Which "Back" label fits the screen the tool was opened from. */
export function backLabel(params: URLSearchParams) {
  return params.get('mission') ? 'missions.back' : params.get('pack') ? 'packs.back' : 'campaign.back'
}

/** Where "Back" goes from a tool screen opened from a task. */
export function backTo(params: URLSearchParams) {
  if (params.get('mission')) return `/app/missions/${params.get('mission')}`
  if (params.get('pack')) return `/app/packs/${params.get('pack')}`
  return params.get('task') ? '/app/campaign' : null
}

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

/** What a task opens: a tool screen, a fixed message to copy, or an AI helper inline.
 * `params` tells the tool screen which task to tick when the owner saves (campaign or pack). */
export function TaskAction({ item, params, source }: { item: TaskLike; params: string; source: string }) {
  const { t, pick } = useT()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const topic = item.topic ? pick(item.topic) : ''
  if (item.done && item.tool !== 'message') return null
  if (item.tool === 'posters') {
    return <ButtonLink size="sm" className="mt-3" to={`/app/studio/posters?${params}${topic ? `&product=${encodeURIComponent(topic)}` : ''}`}>{t('campaign.open.posters')} <ArrowRight className="h-4 w-4" /></ButtonLink>
  }
  if (item.tool === 'pack') {
    return <ButtonLink size="sm" className="mt-3" to={`/app/studio/pack?${params}${item.festival ? `&festival=${item.festival}` : ''}`}>{t('campaign.open.pack')} <ArrowRight className="h-4 w-4" /></ButtonLink>
  }
  if (item.tool === 'numbers') return <ButtonLink size="sm" variant="soft" className="mt-3" to="/app/checkin">{t('campaign.open.numbers')}</ButtonLink>
  if (item.tool === 'campaign') return <ButtonLink size="sm" className="mt-3" to="/app/campaign">{t('campaign.open.campaign')} <ArrowRight className="h-4 w-4" /></ButtonLink>
  if (item.tool === 'review') return <ButtonLink size="sm" variant="soft" className="mt-3" to="/app/month">{t('campaign.open.review')}</ButtonLink>
  if (item.tool === 'message' && item.message) {
    const text = pick(item.message)
    return (
      <div className="mt-3 rounded-2xl bg-surface-2 p-3">
        <p className="whitespace-pre-line text-sm leading-relaxed text-fg">{text}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={async () => { if (await copyText(text)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } }}>
            {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('studio.copy')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => shareOnWhatsApp(text)}><MessageCircle className="h-4 w-4 text-[#1F9D55]" /> {t('studio.shareWa')}</Button>
        </div>
        <p className="mt-2 text-xs text-muted">{t('campaign.messageHint')}</p>
      </div>
    )
  }
  const kind = item.ai_kind as AiKind | ''
  if (!kind) return null
  return (
    <>
      <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 inline-flex h-9 items-center gap-1.5 text-sm font-semibold text-primary">
        <PSparkle weight="fill" className="h-4 w-4" /> {t('campaign.useAi')}
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="mt-3 border-t border-line pt-4">
          <Generator kind={kind} source={source} placeholder={t(`studio.kinds.${kind}.p`)} optional={OPTIONAL_TOPIC.includes(kind)} initialTopic={topic} />
        </div>
      )}
    </>
  )
}
