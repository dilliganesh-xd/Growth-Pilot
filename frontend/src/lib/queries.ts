import { QueryClient, useQuery } from '@tanstack/react-query'
import { api, ApiError } from './api'
import type { AdActionRow, ApprovalData, CalendarMonthData, OpsData, UsageData, WeekResults, AreaKey, Brand, CampaignData, SiteData, DailyData, DailyDayData, DailyGoalsData, CampaignGoal, CampaignItem, ContentItem, DayLesson, DayStatus, FestivalInfo, ImageQuota, LessonRow, Level, Me, MissionDetail, MissionsData, PackRow, ServicesData, PathData, Plan, Quota, ReadyData, AdData, DashboardData, MetaState, ProductPhotoData, LeadsData, LinkData, PageData, Results, ReviewData, Score, Tier, Tr, TrList, WeekNumbers, WeekRow } from './types'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
      refetchOnWindowFocus: false,
    },
  },
})

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<Me>('me')
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null
        throw e
      }
    },
    staleTime: 60_000,
  })
}

export const useResults = () => useQuery({ queryKey: ['results'], queryFn: () => api.get<Results>('results') })

export interface HomeData {
  name: string
  tier: Tier
  /** The one thing to do now: the next day of the path, a wait, an upgrade, or a tip from the report. */
  today:
    | { kind: 'day'; day: number; week: number; title: Tr; minutes: number; lesson: DayLesson | null }
    | { kind: 'tomorrow'; day: number; title: Tr }
    | { kind: 'upgrade' }
    | { kind: 'campaign' }
    | { kind: 'focus'; focus: Results['focus'][number] | null }
  path: Pick<PathData, 'done_count' | 'total' | 'current' | 'week1_done' | 'growth'> & {
    weeks: { number: number; unlocked: boolean; days: { day: number; status: DayStatus }[] }[]
  }
  lessons_done: number
  lessons_total: number
  score: Score | null
  checkin_due: boolean
  focus: Results['focus'][number] | null
  pending_content: number
  streak: Streak
  weeks_available: number
  level: Level
  /** After the first success, monthly owners are offered the yearly plan. */
  upsell: { code: string; price_inr: number; per_month_inr: number; save_inr: number } | null
  /** AI backgrounds left this month (Growth and up). */
  images: ImageQuota | null
  /** Growth only: this campaign's progress and next task, or an invitation to plan one. */
  campaign:
    | { planned: false; festival: FestivalInfo | null }
    | { planned: true; goal: CampaignGoal; week_now: number; done: number; total: number; next: CampaignItem | null; festival: FestivalInfo | null; end: string }
    | null
  /** Growth only: this week's mission, or all 8 done. */
  mission:
    | { all_done: false; done_count: number; total: number; number: number; icon: string; title: Tr; outcome: Tr; steps_done: number; steps_total: number; minutes: number }
    | { all_done: true; done_count: number; total: number }
    | null
}

export interface Streak { count: number; active_today: boolean; week: { date: string; active: boolean; today: boolean }[] }

export interface WeeklyReport {
  number: number; start: string; end: string; weeks_available: number
  active_days: number; active_dates: string[]
  challenge_days: { day: number; title: Tr; done_at: string; note: string }[]
  lessons: { slug: string; title: Tr; completed_at: string }[]
  content_created: number; content_used: number; ai_drafts: number; coach_questions: number
  score_start: number | null; score_end: number | null
  areas: Partial<Record<AreaKey, number>>; areas_start: Partial<Record<AreaKey, number>>
  numbers: WeekNumbers | null
}
export const useWeeklyReport = (week?: number) =>
  useQuery({ queryKey: ['weekly', week ?? 'latest'], queryFn: () => api.get<WeeklyReport>(`reports/weekly${week ? `?week=${week}` : ''}`) })
export const useHome = () => useQuery({ queryKey: ['home'], queryFn: () => api.get<HomeData>('home') })
export const useSite = () => useQuery({ queryKey: ['site'], queryFn: () => api.get<SiteData>('site'), staleTime: 300_000 })
// v2 marketing (apps/marketing)
export const useUsage = () => useQuery({ queryKey: ['usage'], queryFn: () => api.get<UsageData>('usage'), staleTime: 0 })
export const useWeek = (start = '') => useQuery({ queryKey: ['week', start], queryFn: () => api.get<WeekResults>(`results/week${start ? `?start=${start}` : ''}`) })
export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<DashboardData>('dashboard') })
export const useAds = () => useQuery({ queryKey: ['ads'], queryFn: () => api.get<{ ads: AdData[]; interests: string[] }>('ads') })
export const useAd = (id: number) => useQuery({ queryKey: ['ads', id], queryFn: () => api.get<AdData>(`ads/${id}`) })
export const useLeads = (qs = '') => useQuery({ queryKey: ['leads', qs], queryFn: () => api.get<LeadsData>(`leads${qs ? `?${qs}` : ''}`) })
export const useLinks = () => useQuery({ queryKey: ['links'], queryFn: () => api.get<{ links: LinkData[] }>('links') })
export const usePage = () => useQuery({ queryKey: ['page'], queryFn: () => api.get<PageData>('page') })
export const useCalendar = (month = '') => useQuery({ queryKey: ['calendar', month], queryFn: () => api.get<CalendarMonthData>(`calendar/month${month ? `?month=${month}` : ''}`) })
export const useApprovals = () => useQuery({ queryKey: ['approvals'], queryFn: () => api.get<{ approvals: ApprovalData[] }>('approvals') })
export const useAdActivity = () => useQuery({ queryKey: ['meta', 'activity'], queryFn: () => api.get<{ activity: AdActionRow[] }>('meta/activity') })
export const useOps = () => useQuery({ queryKey: ['ops'], queryFn: () => api.get<OpsData>('ops/ads'), refetchInterval: 60_000 })
export const useMeta = (choices = false) => useQuery({ queryKey: ['meta', choices], queryFn: () => api.get<MetaState>(`meta${choices ? '?choices=1' : ''}`) })
export const usePhotos = () => useQuery({ queryKey: ['photos'], queryFn: () => api.get<{ photos: ProductPhotoData[] }>('photos') })
export const useReady = () => useQuery({ queryKey: ['ready'], queryFn: () => api.get<ReadyData>('ready') })
export const useDaily = () => useQuery({ queryKey: ['daily'], queryFn: () => api.get<DailyData>('daily') })
export const useDailyDay = (n: number) => useQuery({ queryKey: ['daily', n], queryFn: () => api.get<DailyDayData>(`daily/${n}`) })
export const useDailyGoals = () => useQuery({ queryKey: ['daily-goals'], queryFn: () => api.get<DailyGoalsData>('daily/goals') })
export const usePath = () => useQuery({ queryKey: ['path'], queryFn: () => api.get<PathData>('path') })
export const useCampaign = () => useQuery({ queryKey: ['campaign'], queryFn: () => api.get<CampaignData>('campaign') })
export const useReview = () => useQuery({ queryKey: ['review'], queryFn: () => api.get<ReviewData>('campaign/review') })

export interface ChallengeDayData {
  day: number; minutes: number; title: Tr; why: Tr; steps: TrList; ai_kind: string; ai_label: Tr; result: Tr
  status: DayStatus; note: string; unlocked: boolean
  /** The short lesson to do before the task, if this day has one. */
  lesson: DayLesson | null
  /** Position and total are within the week; total_days is the whole path. */
  week: number; position: number; total: number; total_days: number; next_day: number | null
}
export const useChallengeDay = (day: number) =>
  useQuery({ queryKey: ['challenge', day], queryFn: () => api.get<ChallengeDayData>(`challenge/${day}`) })

export const useLearn = () =>
  useQuery({ queryKey: ['learn'], queryFn: () => api.get<{ weeks: WeekRow[]; lessons: LessonRow[]; tier: Tier }>('learn') })

export interface LessonData {
  slug: string; order: number; minutes: number; title: Tr; why: Tr; idea: Tr; points: TrList
  /** The path day this lesson belongs to. */
  day: number | null
  /** Optional picture (Learn step) and video link (See step), set in the admin. */
  image: string; image_alt: Tr; video_url: string
  examples: { tag: Tr; text: Tr }[]; try_prompt: Tr; try_choices: TrList
  quiz: { text: Tr; correct: number; explanation: Tr }[]
  ai_kind: string; use_prompt: Tr; use_input_label: Tr; use_input_placeholder: Tr; save_text: Tr
  progress: { step: number; completed: boolean }; next_slug: string | null
}
export const useLesson = (slug: string, enabled = true) =>
  useQuery({ queryKey: ['lesson', slug], queryFn: () => api.get<LessonData>(`learn/${slug}`), enabled: enabled && !!slug })

export interface TierFacts {
  lessons: number; lessons_total: number; challenge: boolean; weekly_tasks: number; coach_per_day: number; helpers_per_day: number
  images_per_month: number; packs_included: number; ads_per_month: number; creatives_per_month: number; videos_per_month: number
}
export interface PlansData {
  plans: Plan[]; name: string; score: number | null; growth: { percent: number | null; year: number } | null; tier: Tier; mode: 'mock' | 'razorpay'; refund_days: number
  tiers: Record<Exclude<Tier, 'free'>, TierFacts>
  /** The running plan (switches start when it ends) and a switch already made. */
  current: { code: string; name: Tr; renews_at: string | null; cancel_at_period_end: boolean } | null
  scheduled: { code: string; name: Tr; starts_at: string } | null
  launch: boolean
}
export const usePlans = () => useQuery({ queryKey: ['plans'], queryFn: () => api.get<PlansData>('plans'), staleTime: 0 })

export interface BillingData {
  tier: Tier
  current: { plan: Tr; tier: Tier; ends_at: string } | null
  orders: { id: number; plan: Tr; amount_inr: number; status: string; paid_at: string | null; refund_status: string | null; refund_eligible: boolean }[]
  refund_days: number
  /** The running monthly/yearly plan, if any. */
  subscription: SubscriptionRow | null
  /** A plan switch that starts when the running plan ends. */
  scheduled: SubscriptionRow | null
}
export interface SubscriptionRow {
  plan: Tr; code: string; billing: 'monthly' | 'yearly'; price_inr: number; tier: Tier
  status: 'active' | 'halted' | 'created' | 'cancelled' | 'completed'; current_end: string | null; cancel_at_period_end: boolean
  starts_at: string | null
}
export const useBilling = () => useQuery({ queryKey: ['billing'], queryFn: () => api.get<BillingData>('billing') })

export interface BusinessData {
  fields: Record<string, string>; segment: Tr | null; memory_summary: string; score: Score | null; checkin_due: boolean
  /** The level in use, and the owner's own choice ('' = decided by the Growth Score). */
  level: Level; level_choice: '' | Level
  brand: Brand
}
export const useBusiness = () => useQuery({ queryKey: ['business'], queryFn: () => api.get<BusinessData>('business') })

export const usePacks = () => useQuery({ queryKey: ['packs'], queryFn: () => api.get<{ packs: PackRow[] }>('packs') })
export const usePack = (code: string) => useQuery({ queryKey: ['pack', code], queryFn: () => api.get<PackRow>(`packs/${code}`) })
export const useMissions = () => useQuery({ queryKey: ['missions'], queryFn: () => api.get<MissionsData>('missions') })
export const useMission = (n: number) => useQuery({ queryKey: ['mission', n], queryFn: () => api.get<MissionDetail>(`missions/${n}`) })
export const useServices = () => useQuery({ queryKey: ['services'], queryFn: () => api.get<ServicesData>('services') })
export const useBackgrounds = (enabled = true) =>
  useQuery({ queryKey: ['backgrounds'], queryFn: () => api.get<{ styles: string[]; quota: ImageQuota }>('ai/backgrounds'), enabled, staleTime: 0 })

export const useContent = () => useQuery({ queryKey: ['content'], queryFn: () => api.get<{ items: ContentItem[] }>('content') })

export interface CoachMessage { id: number | string; role: 'user' | 'assistant'; content: string; created_at?: string }
export const useCoach = () =>
  useQuery({ queryKey: ['coach'], queryFn: () => api.get<{ messages: CoachMessage[]; quota: Quota }>('coach') })

export const useQuota = () =>
  useQuery({ queryKey: ['quota'], queryFn: () => api.get<{ coach: Quota; generate: Quota }>('ai/quota'), staleTime: 0 })

export function track(name: string, props: Record<string, string | number> = {}) {
  api.post('events', { name, props }).catch(() => undefined)
}

/** After anything that changes access or progress. */
export function refreshAll() {
  return queryClient.invalidateQueries()
}
