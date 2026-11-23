import {
  BookOpenText as PBook, ChartLineUp as PChart, ChatCircleText as PChat, ChatsCircle as PChats, FilmSlate as PFilm, GoogleLogo as PGoogle,
  Heart as PHeart, IdentificationCard as PId, Image as PImage, InstagramLogo as PInstagram, MagicWand as PWand, Megaphone as PMegaphone,
  NotePencil as PNote, Package as PPackage, PaperPlaneTilt as PSend, ShoppingBag as PBag, Sparkle as PSparkle, Storefront as PStore,
  Tag as PTag, TextAa as PText, VideoCamera as PVideo, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { Check, Flame } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useBusiness } from '@/lib/queries'
import type { DailyAiKind, DailyChannel, DailyMake, DailyModule, DailyStreak, Question } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { AppIcon } from './ui/primitives'

export const GOAL_ICONS: Record<string, AppIcon> = { bag: PBag, megaphone: PMegaphone, heart: PHeart, storefront: PStore }

export const CHANNEL_ICONS: Record<DailyChannel, AppIcon> = {
  instagram: PInstagram, reel: PFilm, status: PWhatsapp, whatsapp: PWhatsapp, catalog: PPackage, profile: PId, google: PGoogle,
  quick: PChats, ads: PMegaphone, save: PNote, numbers: PChart,
}
export const CHANNEL_COLOR: Record<DailyChannel, string> = {
  instagram: '#D6336C', reel: '#D6336C', status: '#1F9D55', whatsapp: '#1F9D55', catalog: '#1F9D55', profile: '#4F46E5',
  google: '#1A73E8', quick: '#1F9D55', ads: '#E8590C', save: '#7C3AED', numbers: '#0E7490',
}
export const MAKE_ICONS: Record<DailyMake, AppIcon> = { poster: PImage, video: PVideo, message: PChat, text: PText, numbers: PChart }
/** The 8 syllabus modules' icons (Module.icon in the admin). */
export const MODULE_ICONS: Record<string, AppIcon> = {
  storefront: PStore, image: PImage, film: PFilm, whatsapp: PWhatsapp, tag: PTag, heart: PHeart, sparkle: PSparkle, chart: PChart,
}
export const LEARN_ICON = PBook
/** Icons for the three steps every day has: Learn, Do, Run. */
export const STEP_ICONS = { learn: PBook, do: PWand, run: PSend } as const

/** "Poster for Instagram", "Message on WhatsApp": a task's name, built from what it makes and where it goes. */
export function useTaskLabel() {
  const { t } = useT()
  return (task: { make: DailyMake; channel: DailyChannel; ai_kind?: DailyAiKind }) => {
    if (task.make === 'numbers') return t('daily.taskLabel.numbers')
    if (task.make === 'text') {
      const what = t(`daily.textKind.${task.ai_kind || 'caption'}`)
      return task.channel === 'save' ? what : t('daily.taskLabel.text', { what, where: t(`daily.run.where.${task.channel}`) })
    }
    return t(`daily.taskLabel.${task.make}`, { where: t(`daily.run.where.${task.channel}`) })
  }
}

/** Short name of a task for tabs: Poster, Video, Message, or the AI text's own name. */
export function useTaskShort() {
  const { t } = useT()
  return (task: { make: DailyMake; ai_kind?: DailyAiKind }) =>
    task.make === 'text' ? t(`daily.textShort.${task.ai_kind || 'caption'}`) : t(`daily.taskShort.${task.make}`)
}

export interface RailItem { key: string; label: string; icon: AppIcon; done: boolean; reachable: boolean }

/**
 * The day as pills joined by a line: Learn, then one pill per task. Done ones get a tick.
 * On the day screen the pills are tabs: the owner can open anything they have reached, never ahead.
 */
export function DayRail({ items, active, onPick, className }: { items: RailItem[]; active?: string; onPick?: (key: string) => void; className?: string }) {
  // Three or more pills: tighter, without the joining lines, so every name fits on a phone.
  const tight = items.length > 2
  return (
    <ol className={cn('flex items-center', tight && 'gap-1.5', className)} role={onPick ? 'tablist' : undefined}>
      {items.map((it, i) => {
        const current = active === it.key
        const Icon = it.icon
        const inner = (
          <>
            <span className={cn('grid shrink-0 place-items-center rounded-full text-xs font-bold transition-colors', tight ? 'h-6 w-6' : 'h-7 w-7',
              it.done && !current ? 'bg-success text-white' : current ? 'bg-white/25 text-white' : 'bg-surface-3 text-muted')}>
              {it.done ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon weight="fill" className="h-3.5 w-3.5" />}
            </span>
            <span className="truncate">{it.label}</span>
          </>
        )
        const pill = cn('flex h-11 min-w-0 flex-1 items-center justify-center rounded-full font-bold transition-colors',
          tight ? 'gap-1 px-1.5 text-[14px]' : 'gap-1.5 px-2 text-[14.5px]',
          current ? 'bg-primary text-white shadow-primary' : it.done ? 'bg-success-soft text-success' : 'border border-line bg-surface text-muted')
        return (
          <li key={it.key} className="flex min-w-0 flex-1 items-center">
            {onPick ? (
              <button type="button" role="tab" aria-selected={current} disabled={!it.reachable} onClick={() => onPick(it.key)}
                className={cn(pill, 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-60')}>{inner}</button>
            ) : <span className={pill}>{inner}</span>}
            {!tight && i < items.length - 1 && <span className={cn('mx-1 h-0.5 w-3 shrink-0 rounded-full sm:w-6', it.done ? 'bg-success' : 'bg-line')} aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

/** "Module 2 · Posters that sell": which part of the syllabus a day belongs to. */
export function ModuleChip({ module, review, className }: { module: DailyModule; review?: boolean; className?: string }) {
  const { t, pick } = useT()
  const Icon = review ? PChart : MODULE_ICONS[module.icon] ?? PBook
  return (
    <span className={cn('inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-primary-soft px-2.5 text-xs font-bold text-primary', className)}>
      <Icon weight="fill" className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{review ? t('daily.review') : t('daily.moduleN', { n: module.place ?? module.number, title: pick(module.title) })}</span>
    </span>
  )
}

export function StreakChip({ streak, className }: { streak: DailyStreak; className?: string }) {
  const { t } = useT()
  const on = streak.count > 0
  return (
    <span className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold',
      on ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted', className)}>
      <Flame className={cn('h-4 w-4', on && 'fill-current')} />
      {on ? t('daily.streak', { count: streak.count }) : t('daily.streakStart')}
      {streak.saver_used && <span className="font-semibold opacity-80">· {t('daily.saverUsed')}</span>}
    </span>
  )
}

/** Product names from the business profile, for one-tap choice. */
export function useProductChoices() {
  const { data: biz } = useBusiness()
  const { lang } = useT()
  // The profile keeps products as text in the language the owner answered in; show them in today's language.
  const q = useQuery({ queryKey: ['onboarding-questions'], queryFn: () => api.get<{ questions: Question[] }>('onboarding/questions'), staleTime: Infinity })
  return useMemo(() => {
    // Wait for the names, so nothing is filled in the old language first.
    if (!q.data) return []
    const names = new Map<string, string>()
    for (const qq of q.data?.questions ?? []) {
      if (qq.key !== 'products') continue
      for (const o of qq.options) {
        const here = o.label[lang] || o.label.en
        for (const v of Object.values(o.label)) if (v) names.set(String(v).trim().toLowerCase(), here)
      }
    }
    const raw = `${biz?.fields.best_sellers ?? ''},${biz?.fields.products ?? ''}`
    const seen = new Set<string>()
    return raw.split(',').map((x) => x.trim()).filter(Boolean).map((x) => names.get(x.toLowerCase()) ?? x)
      .filter((x) => !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 4)
  }, [biz, q.data, lang])
}

/**
 * The one big button of a step, pinned to the bottom of the screen like an app.
 * Rendered on <body>: page animations leave a transform behind, which would pin it to the page instead.
 */
export function BottomBar({ children }: { children: ReactNode }) {
  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/92 px-4 pt-3 backdrop-blur"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
      <div className="mx-auto max-w-3xl">{children}</div>
    </div>,
    document.body,
  )
}
