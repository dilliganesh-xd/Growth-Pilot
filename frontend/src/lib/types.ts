export type Lang = 'en' | 'ta' | 'hi'
export type Tr = Record<Lang, string>
export type TrList = Record<Lang, string[]>
export type Tier = 'free' | 'trial' | 'sprint' | 'growth' | 'pro'
export type Arm = 'paywall' | ''

/** The six Growth Score dimensions (apps/growth/models.py AREAS) and their weights in the overall score. */
export type AreaKey = 'discovery' | 'conversion' | 'repeat_business' | 'reactivation' | 'consistency' | 'engagement'
export const AREA_KEYS: AreaKey[] = ['conversion', 'discovery', 'repeat_business', 'reactivation', 'consistency', 'engagement']
export const AREA_WEIGHTS: Record<AreaKey, number> = {
  discovery: 0.2, conversion: 0.25, repeat_business: 0.15, reactivation: 0.15, consistency: 0.15, engagement: 0.1,
}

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
  /** Paying now, or had the free trial: can open the app (new work needs a plan once the trial is over). */
  member: boolean
  trial: TrialState
  support: { whatsapp: string; email: string }
  /** Joined the beta with an invite code: its plan is free until ends_at. */
  beta?: { invited: boolean; ends_at: string | null }
}

/** The 7-day free skilling trial. `used`: it has started at some point. */
export interface TrialState { active: boolean; used: boolean; ends_at: string | null; days_left: number }

/** Public info for the landing page. */
export interface SiteData { trial_days: number; plans: Plan[]; support: { whatsapp: string; email: string }; beta?: { invite_only: boolean } }

/** Brand identity from the central business profile, used on posters and videos. */
export type BrandTheme = '' | 'elegant' | 'bold' | 'minimal' | 'festive'
export interface Brand {
  primary: string; secondary: string; tagline: string; logo: string
  theme?: BrandTheme; phone?: string; email?: string; instagram?: string; account_phone?: string; complete?: boolean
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
    shop_name: string; stage: string; skill_level: string; interests: string; language: Lang
  }
  trial: TrialState
  daily_goal: DailyGoal | null
  score: Score
  level: Level
  focus: FocusItem[]
  avoid_ads: boolean
  tools: ToolItem[]
  plan: { weeks: WeekRow[]; lessons: LessonRow[] }
  challenge_days: { day: number; title: Tr }[]
  challenge_unlocked: boolean
  benchmark: { source: 'pilot' | 'estimate'; owners: number; areas: Record<AreaKey, number>; overall: number }
  projection: { points: { week: number; overall: number }[]; areas: Record<AreaKey, number> }
  opportunity: Opportunity
  progress: Progress | null
  tiles: { key: 'enquiries' | 'posting' | 'followup' | 'repeat'; icon: string; value: Tr; tone: 'good' | 'warn' | 'bad' }[]
  generated_at: string
}

export type DayStatus = 'done' | 'open' | 'tomorrow' | 'locked'
/** The short lesson done first on a day of the path. */
/** `optional`: intermediate owners may skip the lesson and go straight to the task. */
export interface DayLesson { slug: string; title: Tr; minutes: number; completed: boolean; optional?: boolean }
export interface PathDay {
  day: number; week: number; title: Tr; minutes: number; status: DayStatus; lesson: DayLesson | null
  /** Locked because the owner's plan doesn't include this week. */
  plan_locked?: boolean
}
export interface PathWeek { number: number; title: Tr; goal: Tr; unlocked: boolean; days: PathDay[] }
/** One step a day for 4 weeks: each day is its lesson (if any), then its task. */
export interface PathData {
  started: boolean; done_count: number; total: number; current: PathDay | null
  week1_done: boolean; all_done?: boolean; growth: boolean; weeks: PathWeek[]
}

export interface Plan {
  code: string; tier: Tier | ''; name: Tr; tagline: Tr; features: TrList; badge: Tr | null
  /** "access" gives a tier; "pack" is a Business Pack; "credits" adds AI backgrounds. */
  kind: 'access' | 'pack' | 'credits'; images: number; launch_price: boolean
  price_inr: number; compare_at_inr: number | null; duration_days: number; per_day_inr: number; is_default: boolean
  /** "once": one-time (the 7-day challenge); "monthly" / "yearly": renews by itself until cancelled. */
  billing: 'once' | 'monthly' | 'yearly'; per_month_inr: number
}

/** Improve: the owner's own numbers for one week, from the check-in. */
export interface WeekNumbers { enquiries: number | null; sales: number | null; repeat_customers: number | null }

export type Level = 'beginner' | 'intermediate'
export type CampaignGoal = 'orders' | 'walkins' | 'slow_stock'
/** posters / pack open their own screen; message is a fixed text to copy; numbers and review link to Improve. */
export type CampaignTool = '' | 'posters' | 'pack' | 'message' | 'numbers' | 'review' | 'campaign'
export interface CampaignItem {
  key: string; action: string; tool: CampaignTool; ai_kind: AiKind | ''; title: Tr; why: Tr
  topic: Tr | null; message: Tr | null; done: boolean; festival?: number
}
export interface FestivalInfo { id: number; name: Tr; date: string; days: number; topic?: Tr }
export interface CampaignRow {
  id: number; goal: CampaignGoal; start: string; end: string
  /** 1-4 while it runs, 0 before it starts. */
  week_now: number
  festival: FestivalInfo | null
  weeks: { number: number; start: string; end: string; items: CampaignItem[] }[]
  done_count: number; total: number; reviewed: boolean
}
export interface CampaignData {
  available: boolean; level: Level; festival: FestivalInfo | null
  /** Festivals in the next 120 days, for a pack opened from a mission or pack task. */
  festivals: FestivalInfo[]
  current: CampaignRow | null; next: CampaignRow | null
  last: { id: number; goal: CampaignGoal; start: string; end: string; reviewed: boolean } | null
}
export type Insight =
  | { key: 'worked'; kind: AiKind; label: string; n: number }
  | { key: 'follow_up'; asked: number; bought: number }
  | { key: 'enquiries_up'; from: number; to: number }
  | { key: 'add_numbers' | 'be_seen' | 'keep_going' }
export interface ReviewData {
  campaign: Pick<CampaignRow, 'id' | 'goal' | 'start' | 'end' | 'week_now' | 'done_count' | 'total' | 'reviewed' | 'festival'>
  weeks: { number: number; start: string; numbers: WeekNumbers | null }[]
  totals: { enquiries: number; sales: number; repeat_customers: number } | null
  prev_totals: { enquiries: number; sales: number; repeat_customers: number } | null
  orders_inr: number | null; prev_orders_inr: number | null
  score: { now: number; before: number } | null
  posts: { id: number; kind: AiKind; label: string; text: string; worked: boolean; done: boolean }[]
  insight: Insight
  next: CampaignRow | null
}
export interface PosterWords { headline: string; cta: string; caption: string }

/** `photo`: for posts, captions and offers, what photo to take. */
export interface GenItem { label: string; text: string; photo?: string }
export interface Quota { limit: number; used: number; left: number }

export type AiKind = 'posts' | 'caption' | 'offer' | 'followup' | 'replies' | 'reel' | 'description' | 'complaint' | 'profile' | 'plan'

export interface ContentItem {
  id: number; kind: AiKind; label: string; text: string; source: string
  planned_for: string | null; done: boolean; worked?: boolean; created_at: string
}

/** AI poster backgrounds: monthly allowance (20 Growth, 75 Pro) plus bought credits. */
export interface ImageQuota { allowance: number; used: number; credits: number; left: number; warn: boolean }
export interface BackgroundJob { id: number; style: string; status: 'queued' | 'done' | 'failed'; url: string; quota: ImageQuota }

export type PackState = 'included' | 'owned' | 'buy' | 'soon'
export interface PackTaskRow {
  id: string; tool: CampaignTool; title: Tr; done?: boolean
  ai_kind?: AiKind | ''; why?: Tr; topic?: Tr | null; message?: Tr | null; festival?: number
}
export interface PackRow {
  code: string; icon: string; name: Tr; summary: Tr; price_inr: number | null; state: PackState; included_in: Tier | ''; tasks_count: number
  tasks?: PackTaskRow[]; done_count?: number
}

/** Weekly Missions: 8 weeks, one finished result and an asset pack each (Growth). */
export type MissionState = 'done' | 'open' | 'locked'
export interface MissionRow {
  number: number; icon: string; minutes: number; title: Tr; subtitle: Tr | null; goal: Tr; outcome: Tr
  state: MissionState; steps_total: number; steps_done: number; asset_titles: Tr[]
}
export interface MissionsData { available: boolean; level: Level; missions: MissionRow[]; current: number | null; done_count: number; total: number }
export interface MissionStep {
  id: string; phase: 'do' | 'run'; extra: boolean; tool: CampaignTool; ai_kind: AiKind | ''; title: Tr; why: Tr
  topic: Tr | null; message: Tr | null; have: Tr | null; festival: number | null; done: boolean; skipped: boolean
}
export interface MissionAsset {
  id: string; kind: 'doc' | 'scripts' | 'prompts' | 'tracker' | 'festivals' | 'link'; icon: string; title: Tr; summary: Tr | null
  link: 'posters' | 'campaign' | 'month' | 'checkin' | 'content' | null; body: Tr | null; festivals?: FestivalInfo[]
}
export interface MissionDetail extends MissionRow {
  level: Level; available: boolean; total: number; next: number | null
  /** What the owner does first: beginners read the Learn points, intermediate owners answer the check. */
  needs: 'learn' | 'check' | null
  learn: TrList | null; lesson: { slug: string; title: Tr; minutes: number; completed: boolean; lock_day: number | null } | null
  learned?: boolean; checked?: boolean; steps: MissionStep[]; assets: MissionAsset[]; completed_at?: string | null
  just_completed?: boolean
}

export type ServiceKind = 'expert_review' | 'expert_call' | 'expert_setup' | 'difm'
export interface ServicesData { expert_open: boolean; requests: { id: number; kind: ServiceKind; status: string; created_at: string }[] }

// --- The daily plan: the owner's syllabus, one topic a day: Learn, then 3-4 tasks (each Do -> Run) --------
export type DailyMake = 'poster' | 'video' | 'message' | 'text' | 'numbers'
export type DailyChannel = 'instagram' | 'reel' | 'status' | 'whatsapp' | 'catalog' | 'profile' | 'google' | 'quick' | 'ads' | 'save' | 'numbers'
export type DailyAiKind = '' | 'posts' | 'caption' | 'offer' | 'followup' | 'replies' | 'reel' | 'description' | 'complaint' | 'profile' | 'plan'
export type DailyStage = 'learn' | 'tasks' | 'done'
export type DailyTaskStage = 'do' | 'run' | 'done'
export type DailyStatus = 'done' | 'open' | 'tomorrow' | 'locked'
export interface DailyGoalOption { key: string; icon: string; title: Tr; sub: Tr; unit: Tr; target: number }
export interface DailyGoal { key: string; target: number; icon: string; title: Tr; unit: Tr }
export interface DailyTaskRow { n: number; make: DailyMake; channel: DailyChannel; ai_kind: DailyAiKind; minutes: number; stage: DailyTaskStage; done: boolean }
export interface DailyModule { number: number; place?: number; icon: string; title: Tr }
export interface DailyRow {
  day: number; week: number; key: string; review: boolean; module: DailyModule
  title: Tr; minutes: number; stage: DailyStage; status: DailyStatus; plan_locked: boolean
  tasks: DailyTaskRow[]; tasks_done: number; tasks_total: number
}
export interface DailyStreak { count: number; today: boolean; saver_used?: boolean }
export interface DailyHabit {
  badges: { days: number; reached: boolean }[]
  proof: { posts: number; messages: number; texts: number; enquiries: number; orders: number }
  week: { days: number; tasks: number; minutes: number }
}
export interface DailySyllabusModule extends DailyModule {
  topics: { day: number; title: Tr; status: DailyStatus }[]; done: number; total: number
}
export interface DailyData {
  goal: DailyGoal | null; tier: Tier; growth: boolean; level: Level; plan_days: number; total: number; done_count: number
  current: DailyRow | null; upgrade: boolean; all_done: boolean; streak: DailyStreak; days: DailyRow[]
  trial: TrialState; paid: boolean; habit: DailyHabit; syllabus: DailySyllabusModule[]
}
export interface DailyWords { headline: string; cta: string; caption: string }
export interface DailyMade extends DailyWords { kind: DailyMake; enquiries?: number; orders?: number }
export interface DailyTask {
  n: number; make: DailyMake; layout: 'new' | 'style' | 'offer' | ''; channel: DailyChannel; ai_kind: DailyAiKind; minutes: number
  words: { headline: Tr; cta: Tr; caption: Tr }; stage: DailyTaskStage; made: DailyMade | null
}
export interface DailyCheck { question: Tr; options: TrList; answer: number }
export interface DailyDayData extends DailyRow {
  idea: Tr; points: TrList; video_url: Tr; learn_minutes: number; check: DailyCheck | null; check_correct: boolean | null
  learned: boolean; task_list: DailyTask[]
  next: { day: number; title: Tr; status: DailyStatus; plan_locked: boolean } | null
  plan_days: number; total: number; streak: DailyStreak; shop: string; just_done?: boolean
}
export interface DailyGoalsData { goals: DailyGoalOption[]; goal: DailyGoal | null; plan_days: number }

/** Your Revenue Opportunity (apps/growth/report.py opportunities): one item per gap, each from its own business inputs. */
export type Confidence = 'high' | 'medium' | 'low'
export type AssumptionSource = 'answer' | 'numbers' | 'owner' | 'typical' | 'model' | 'default'
export interface Money { value: number; low: number; high: number }
export interface OpportunityItem {
  key: 'conversion' | 'repeat_business' | 'reactivation' | 'discovery'
  dimension: AreaKey
  monetized: boolean
  confidence: Confidence
  priority: 'high' | 'medium' | 'low'
  score: number | null
  finding: Record<string, string>
  metric: { unit: '%' | 'posts'; now: number | null; potential: number } | null
  extra: { kind: 'orders' | 'customers'; value: number } | null
  monthly: Money | null
  yearly: Money | null
  assumptions: { key: string; value: number; source: AssumptionSource }[]
  missing: string[]
  day?: { day: number; title: Tr } | null
}
export interface Opportunity {
  items: OpportunityItem[]
  combined: {
    monthly: Money; yearly: Money; drivers: OpportunityItem['key'][]; overlap_adjusted: boolean; capped: boolean
    current_sales: number | null; range: boolean
  }
  order_value: number
  order_value_source: AssumptionSource
  strongest: AreaKey[]
  weakest: AreaKey[]
  priorities: AreaKey[]
  priority_days?: Partial<Record<AreaKey, { day: number; title: Tr } | null>>
}
/** Starting estimate vs what actually happened (spec section 11). */
export interface Progress {
  start: { overall: number; areas: Record<AreaKey, number>; date: string }
  current: { overall: number; areas: Record<AreaKey, number>; date: string }
  estimate_month: number | null
  estimate_to_date: number | null
  months: number
  actual: {
    weeks: number; enquiries: number; orders: number; enquiries_week: number; extra_enquiries_week: number
    conversion: number | null; conversion_start: number | null; extra_orders: number; repeat_customers: number
    reactivated: number; revenue: number | null; realized: number
  } | null
}

/** Ready every morning (apps/learning/ready.py): today's post, Status and customer message. */
export type ReadyItem = 'post' | 'status' | 'message'
export interface ReadyData {
  date: string; theme: string; theme_name: Tr; layout: 'new' | 'style' | 'offer'; product: string
  festival: { id: number; name: Tr; date: string } | null; language: Lang
  headline: string; cta: string; caption: string; status: string; message: string; tip: string
  shared: ReadyItem[]; again_left: number; streak: number; has_products: boolean
}
