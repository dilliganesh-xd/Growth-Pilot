export type Lang = 'en' | 'ta' | 'hi'
export type Tr = Record<Lang, string>
export type TrList = Record<Lang, string[]>
export type Tier = 'free' | 'sprint' | 'growth'
export type Arm = 'paywall' | ''

export type AreaKey = 'online_presence' | 'social_media' | 'customer_followup' | 'offers_promotions' | 'repeat_business' | 'ai_usage'
export const AREA_KEYS: AreaKey[] = ['online_presence', 'social_media', 'customer_followup', 'offers_promotions', 'repeat_business', 'ai_usage']

export interface Me {
  id: number
  name: string
  first_name: string
  phone: string
  language: Lang
  arm: Arm
  tier: Tier
  plan_ends_at: string | null
  interview_completed: boolean
  challenge_unlocked: boolean
  /** No free plan: the app needs a paid plan, the report does not. */
  has_plan: boolean
  support: { whatsapp: string; email: string }
}

export interface Option { value: string; label: Tr; reaction: Tr | null; is_open: boolean }
export interface Question {
  key: string
  kind: 'single' | 'multi' | 'text'
  text: Tr
  hint: Tr
  allow_other_text: boolean
  in_checkin: boolean
  options: Option[]
}

export interface Score {
  overall: number
  areas: Record<AreaKey, number>
  label: 'just_starting' | 'getting_traction' | 'growing_well' | 'strong'
  created_at: string
  previous: { overall: number; areas: Record<AreaKey, number>; created_at: string } | null
  history: { overall: number; date: string }[]
}

export interface FocusItem { key: string; area: AreaKey; title: Tr; body: Tr }
export interface ToolItem { name: string; icon: string; url: string; best_for: Tr; description: Tr; status: 'start' | 'later' }
export interface LessonRow {
  slug: string; order: number; title: Tr; summary: Tr; minutes: number; min_tier: Tier; week: number | null
  /** Day of the path the lesson opens on; `lock` says why it is closed: not on the plan, or day not reached. */
  day: number | null; lock: 'plan' | 'day' | null
  locked: boolean; completed: boolean; started: boolean
}
export interface WeekRow { number: number; title: Tr; goal: Tr }

export interface Results {
  profile: {
    name: string; segment: Tr | null; city: string; products: string; customers: string; channels: string
    posting_frequency: string; goal: string; strength: AreaKey | null; weakness: AreaKey | null; opportunity: Tr | null
  }
  score: Score
  focus: FocusItem[]
  avoid_ads: boolean
  tools: ToolItem[]
  plan: { weeks: WeekRow[]; lessons: LessonRow[] }
  challenge_days: { day: number; title: Tr }[]
  challenge_unlocked: boolean
  benchmark: { source: 'pilot' | 'estimate'; owners: number; areas: Record<AreaKey, number>; overall: number }
  projection: { points: { week: number; overall: number }[]; areas: Record<AreaKey, number> }
  tiles: { key: 'enquiries' | 'posting' | 'followup' | 'repeat'; icon: string; value: Tr; tone: 'good' | 'warn' | 'bad' }[]
  generated_at: string
}

export type DayStatus = 'done' | 'open' | 'tomorrow' | 'locked'
/** The short lesson done first on a day of the path. */
export interface DayLesson { slug: string; title: Tr; minutes: number; completed: boolean }
export interface PathDay {
  day: number; week: number; title: Tr; minutes: number; status: DayStatus; lesson: DayLesson | null
  /** Locked because the owner's plan doesn't include this week. */
  plan_locked?: boolean
}
export interface PathWeek { number: number; title: Tr; goal: Tr; unlocked: boolean; days: PathDay[] }
/** One step a day for 4 weeks: each day is its lesson (if any), then its task. */
export interface PathData {
  started: boolean; done_count: number; total: number; current: PathDay | null
  week1_done: boolean; growth: boolean; weeks: PathWeek[]
}

export interface Plan {
  code: string; tier: Tier; name: Tr; tagline: Tr; features: TrList; badge: Tr | null
  price_inr: number; compare_at_inr: number | null; duration_days: number; per_day_inr: number; is_default: boolean
  /** "once": one-time (the 7-day challenge); "monthly" / "yearly": renews by itself until cancelled. */
  billing: 'once' | 'monthly' | 'yearly'; per_month_inr: number
}

/** Run: one step of this week's plan (after the 4-week path). */
export interface WeekItem { key: string; area: AreaKey; ai_kind: AiKind | ''; title: Tr; why: Tr; topic: Tr | null; done: boolean }
/** Improve: the owner's own numbers for the last 7 days. */
export interface WeekNumbers { enquiries: number | null; sales: number | null; repeat_customers: number | null }
export interface WeekData {
  available: boolean; reason: 'plan' | 'path' | null; week_start: string; week_end?: string
  items: WeekItem[]; done_count: number; total: number; numbers: WeekNumbers | null; last_numbers: WeekNumbers | null
}

/** `photo`: for posts, captions and offers, what photo to take. */
export interface GenItem { label: string; text: string; photo?: string }
export interface Quota { limit: number; used: number; left: number }

export type AiKind = 'posts' | 'caption' | 'offer' | 'followup' | 'replies' | 'reel' | 'description' | 'complaint' | 'profile' | 'plan'

export interface ContentItem {
  id: number; kind: AiKind; label: string; text: string; source: string
  planned_for: string | null; done: boolean; created_at: string
}
