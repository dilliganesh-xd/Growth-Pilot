import { BellRinging, CalendarDots, ChatsCircle, FilmSlate, HandHeart, Images, Scroll, SealPercent, Storefront, Subtitles } from '@phosphor-icons/react'
import type { AppIcon } from '@/components/ui/primitives'
import type { AiKind } from './types'

/** One icon and colour per AI helper, shared by Home, AI Studio and anywhere a helper is shown. */
export const AI_KIND_META: Record<AiKind, { icon: AppIcon; color: string }> = {
  posts: { icon: Images, color: 'var(--a-social)' },
  replies: { icon: ChatsCircle, color: 'var(--a-followup)' },
  offer: { icon: SealPercent, color: 'var(--a-offers)' },
  followup: { icon: BellRinging, color: 'var(--a-repeat)' },
  caption: { icon: Subtitles, color: 'var(--a-ai)' },
  reel: { icon: FilmSlate, color: 'var(--accent)' },
  description: { icon: Scroll, color: 'var(--a-online)' },
  complaint: { icon: HandHeart, color: 'var(--pink)' },
  profile: { icon: Storefront, color: 'var(--a-online)' },
  plan: { icon: CalendarDots, color: 'var(--primary)' },
}
