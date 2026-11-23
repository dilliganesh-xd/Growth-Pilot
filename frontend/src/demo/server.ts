/**
 * Backend-free demo: the Django API re-implemented in the browser, for static hosting.
 *
 * Same endpoints, same rules (scoring, focus, projection, plans, daily tasks, limits) and same
 * response shapes as the real backend. Content comes from `content.json`
 * (`python manage.py export_demo`). Everything the owner does is kept in localStorage on
 * this device. OTP codes are shown on screen, payments are test payments, and AI answers
 * are the backend's template ("mock") answers.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ApiError } from '@/lib/api'
import raw from './content.json'
import { ANY_PRODUCT, FESTIVAL_DAYS, LAYOUT, READY_WORDS, REWRITES, THEME_NAME, WEEK } from './ready-words'

type Tr = Record<string, string>
type Tier = 'free' | 'trial' | 'sprint' | 'growth' | 'pro'
type Lang = 'en' | 'ta' | 'hi'
type Answer = { values: string[]; text: string }

const C = raw as any
const AREA_KEYS = ['conversion', 'discovery', 'repeat_business', 'reactivation', 'consistency', 'engagement']
const TIER_RANK: Record<Tier, number> = { free: 0, trial: 1, sprint: 1, growth: 2, pro: 3 }
const DEFAULT_AREA_SCORE = 30
const ACTIVE_EVENTS = ['interview_completed', 'challenge_day_completed', 'lesson_completed', 'content_saved', 'coach_message', 'ai_generate', 'checkin_completed', 'plan_task_completed', 'campaign_task_done']
const DAY = 86_400_000
const KEY = 'ingage.demo.v1'

// --- State --------------------------------------------------------------------

interface Ent { plan: string; tier: Tier; starts_at: string; ends_at: string; revoked: boolean; order_id: number }
interface Order { id: number; plan: string; amount_inr: number; status: 'created' | 'paid' | 'refunded'; paid_at: string | null; refund: { status: string; reason: string } | null; sub?: boolean; next?: boolean }
interface Sub { plan: string; status: 'created' | 'active' | 'cancelled'; current_end: string | null; cancel_at_period_end: boolean; starts_at?: string | null }
type Numbers = { enquiries: number | null; sales: number | null; repeat_customers: number | null; reactivated?: number | null; revenue?: number | null }
interface Camp { id: number; start: string; goal: string; festival: number | null; weeks: any[][]; orders_inr: number | null; reviewed_at: string | null }
interface State {
  nextId: number
  user: { id: number; phone: string; name: string; language: Lang; date_joined: string } | null
  loggedIn: boolean
  otp: { phone: string; code: string } | null
  biz: { answers: Record<string, Answer>; followup_question: string; notes: string; fields: Record<string, string>; segment: string | null; completed_at: string | null; order_value?: number | null }
  scores: { overall: number; areas: Record<string, number>; created_at: string; source: string; opportunity?: any }[]
  ents: Ent[]
  orders: Order[]
  events: { name: string; at: string }[]
  lessons: Record<string, { step: number; quiz_correct: number; completed_at: string | null }>
  run: { started_at: string; completed_at: string | null; done: Record<number, { note: string; done_at: string }> } | null
  content: { id: number; kind: string; label: string; text: string; source: string; planned_for: string | null; done: boolean; worked?: boolean; created_at: string }[]
  messages: { id: number; role: 'user' | 'assistant'; content: string; created_at: string }[]
  usage: { feature: string; at: string }[]
  sub: Sub | null
  campaigns: Camp[]
  results: Record<string, Numbers>
  level: '' | 'beginner' | 'intermediate'
  nextSub: Sub | null
  packsOwned: string[]
  packDone: Record<string, string[]>
  credits: number
  imageJobs: { id: number; style: string; variant: number; paid_with: 'allowance' | 'credit'; at: string }[]
  services: { id: number; kind: string; status: string; created_at: string; note: string }[]
  missions: Record<number, { learned: boolean; checked: boolean; done: string[]; skipped: string[]; started_at: string; completed_at: string | null }>
  daily: Record<number, { learned_at: string | null; posted_at: string | null; check_correct?: boolean | null }>
  dailyTasks: Record<string, { made_at: string | null; posted_at: string | null; made: any }>
  goal: { key: string; target: number } | null
  brand: { primary: string; secondary: string; tagline: string; logo: string; theme?: string; phone?: string; email?: string; instagram?: string }
  path?: { topics: string[]; goal: string; level: string } | null
  reminder?: { enabled: boolean; time: string; evening: boolean } | null
  weekPlans?: Record<string, { tier: string; items: any[] }>
  ready?: Record<string, ReadyPackS>
}

interface ReadyPackS { language: Lang; theme: string; product: string; festival: number | null; words: Record<string, string>; shared: string[]; rewrites: number }

const EDITABLE_FIELDS = ['shop_name', 'city', 'stage', 'products', 'customers', 'price_range', 'best_sellers', 'slow_movers', 'channels', 'posting_frequency', 'skill_level', 'interests', 'brand_voice', 'goal', 'notes']

function fresh(): State {
  return {
    nextId: 1, user: null, loggedIn: false, otp: null,
    biz: { answers: {}, followup_question: '', notes: '', fields: Object.fromEntries(EDITABLE_FIELDS.map((f) => [f, ''])), segment: null, completed_at: null },
    scores: [], ents: [], orders: [], events: [], lessons: {}, run: null, content: [], messages: [], usage: [],
    sub: null, campaigns: [], results: {}, level: '',
    nextSub: null, packsOwned: [], packDone: {}, credits: 0, imageJobs: [], services: [], missions: {}, daily: {}, dailyTasks: {}, goal: null,
    brand: { primary: '', secondary: '', tagline: '', logo: '' },
  }
}

let S: State = load()
function load(): State {
  try {
    const s = localStorage.getItem(KEY)
    return s ? { ...fresh(), ...JSON.parse(s) } : fresh()
  } catch {
    return fresh()
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S))
  } catch {
    // Storage full or blocked: the demo still works for this visit.
  }
}
const id = () => S.nextId++

// --- Helpers ------------------------------------------------------------------

const now = () => new Date()
const iso = (d = now()) => d.toISOString()
const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const daysBetween = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / DAY)
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
// Python's round() rounds halves to even; match it so demo scores equal the real ones.
const pyRound = (x: number) => {
  const f = Math.floor(x)
  const diff = x - f
  if (Math.abs(diff - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1
  return Math.round(x)
}
const pick = (t: Tr | undefined, lang: string) => (t ? t[lang] || t.en || '' : '')
const lang = (): Lang => S.user?.language ?? 'en'

function err(status: number, code: string, message: string, data: Record<string, unknown> = {}): never {
  throw new ApiError(status, code, message, { code, message, ...data })
}

function track(name: string) {
  S.events.push({ name, at: iso() })
}

const questions = (): any[] => C.questions
const question = (key: string) => questions().find((q) => q.key === key)

// --- Access -------------------------------------------------------------------

function activeEnt(): Ent | null {
  const t = now().getTime()
  const live = S.ents.filter((e) => !e.revoked && Date.parse(e.starts_at) <= t && Date.parse(e.ends_at) > t)
  return live.sort((a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier] || Date.parse(b.ends_at) - Date.parse(a.ends_at))[0] ?? null
}
const tier = (): Tier => activeEnt()?.tier ?? 'free'
const hasTier = (needed: Tier) => TIER_RANK[tier()] >= TIER_RANK[needed]
const hasPlan = () => hasTier('sprint')

function requireUser() {
  if (!S.user || !S.loggedIn) err(403, 'not_authenticated', 'Please sign in.')
  return S.user
}
function requireInterview() {
  requireUser()
  if (!S.biz.completed_at) err(409, 'interview_required', 'Please finish the business interview first.')
}
function requirePlan() {
  requireInterview()
  if (!hasPlan()) err(402, 'plan_required', 'Choose a plan to use this.')
}

function mePayload() {
  const u = S.user!
  const ent = activeEnt()
  return {
    id: u.id, name: u.name, first_name: u.name.split(' ')[0], phone: u.phone, language: u.language, arm: 'paywall',
    tier: ent?.tier ?? 'free', plan_ends_at: ent?.ends_at ?? null, interview_completed: !!S.biz.completed_at,
    challenge_unlocked: hasPlan(), has_plan: hasPlan(), member: isMember(), trial: trialState(), support: C.support,
  }
}

// --- The 7-day free skilling trial (apps/billing/access.py) ---

function trialEnt() {
  return S.ents.filter((e) => e.tier === 'trial').sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))[0] ?? null
}

function trialState() {
  const ent = trialEnt()
  if (!ent) return { active: false, used: false, ends_at: null, days_left: 0 }
  const t = now().getTime()
  const active = !ent.revoked && Date.parse(ent.starts_at) <= t && t < Date.parse(ent.ends_at)
  const left = Math.round((startOfDay(new Date(ent.ends_at)).getTime() - startOfDay(now()).getTime()) / DAY)
  return { active, used: true, ends_at: ent.ends_at, days_left: active ? Math.max(1, left) : 0 }
}

const isMember = () => hasPlan() || S.ents.length > 0

function requireMember() {
  requireInterview()
  if (!isMember()) err(402, 'plan_required', 'Start your free trial or choose a plan.')
}

function quota(feature: 'coach' | 'generate' | 'daily') {
  const limit = C.limits[feature][tier()]
  const today = startOfDay(now()).getTime()
  const used = S.usage.filter((u) => u.feature === feature && Date.parse(u.at) >= today).length
  return { limit, used, left: Math.max(0, limit - used) }
}

// --- Interview and scoring -------------------------------------------------------

function questionPayload(q: any) {
  const { is_scored: _s, ...rest } = q
  return { ...rest, options: q.options.map(({ points: _p, ...o }: any) => o) }
}

function saveAnswer(q: any, values: unknown, text: unknown) {
  let vals = (Array.isArray(values) ? values : [values]).map(String)
  let txt = String(text ?? '').trim().slice(0, 500)
  const valid = new Map<string, any>(q.options.map((o: any) => [o.value, o]))
  if (q.kind !== 'text') {
    vals = vals.filter((v) => valid.has(v) && valid.get(v).is_open)
    if (!vals.length && !txt) err(400, 'answer_required', 'Please pick an answer.', { question: q.key })
    if (q.kind === 'single') vals = vals.slice(0, 1)
  } else if (!txt) err(400, 'answer_required', 'Please type an answer.', { question: q.key })
  if (!vals.includes('other') && q.kind !== 'text') txt = ''
  S.biz.answers[q.key] = { values: vals, text: txt }
  if (q.key === 'segment' && vals.length) S.biz.segment = vals[0]
  if (q.key === 'shop' && txt) S.biz.fields.shop_name = txt.slice(0, 120)
  if (q.key === 'language' && ['en', 'ta', 'hi'].includes(vals[0]) && S.user) S.user.language = vals[0] as Lang
  if (q.key === 'goal' && vals.length) goalFromAnswer(vals[0])
  for (const v of vals) if (valid.get(v)?.reaction) return valid.get(v).reaction
  return null
}

function computeAreas(answers: Record<string, Answer> = S.biz.answers) {
  const per: Record<string, number[]> = {}
  for (const q of questions()) {
    if (!q.is_scored) continue
    const a = answers[q.key]
    if (!a) continue
    const best: Record<string, number> = {}
    for (const v of a.values) {
      const pts = q.options.find((o: any) => o.value === v)?.points ?? {}
      for (const [area, p] of Object.entries(pts)) best[area] = Math.max(best[area] ?? 0, Number(p))
    }
    for (const [area, p] of Object.entries(best)) (per[area] ??= []).push(p)
  }
  const areas = Object.fromEntries(AREA_KEYS.map((k) => [k, per[k]?.length ? pyRound(mean(per[k])) : DEFAULT_AREA_SCORE]))
  return { overall: weighted(areas), areas }
}

function snapshot(source: string) {
  const sc = computeAreas()
  S.scores.unshift({ ...sc, created_at: iso(), source, opportunity: ownerOpportunity(sc.areas) })
}

const scoreLabel = (o: number) => (o < 35 ? 'just_starting' : o < 55 ? 'getting_traction' : o < 75 ? 'growing_well' : 'strong')

function scorePayload() {
  const snaps = S.scores.slice(0, 12)
  if (!snaps.length) return null
  const [cur, prev] = snaps
  return {
    overall: cur.overall, areas: cur.areas, label: scoreLabel(cur.overall), created_at: cur.created_at,
    previous: prev ? { overall: prev.overall, areas: prev.areas, created_at: prev.created_at } : null,
    history: [...snaps].reverse().map((s) => ({ overall: s.overall, date: localDate(new Date(s.created_at)) })),
  }
}

function focusItems(areas: Record<string, number>, limit = 3) {
  const challenge = S.biz.answers.challenge?.values[0] ?? ''
  const ranked: [number, any][] = []
  for (const it of C.focus) {
    const score = areas[it.area] ?? DEFAULT_AREA_SCORE
    const matches = !!challenge && it.challenges.includes(challenge)
    if (score >= it.threshold && !matches) continue
    ranked.push([it.threshold - score + (matches ? 40 : 0) + it.priority, it])
  }
  ranked.sort((a, b) => b[0] - a[0])
  return ranked.slice(0, limit).map(([, it]) => ({ key: it.key, area: it.area, title: it.title, body: it.body }))
}

const basicsReady = (a: Record<string, number>) => (a.consistency ?? 0) >= 60 && (a.conversion ?? 0) >= 60

function labels(key: string, a: Answer | undefined) {
  if (!a) return ''
  const q = question(key)
  const out = a.values.filter((v) => v !== 'other').map((v) => pick(q?.options.find((o: any) => o.value === v)?.label, lang())).filter(Boolean)
  if (a.text) out.push(a.text)
  const joined = out.join(', ')
  return joined.length <= 200 ? joined : `${joined.slice(0, 199).replace(/[, ]+$/, '')}…`
}

function fillProfile() {
  const f = S.biz.fields
  const lab = (k: string) => labels(k, S.biz.answers[k])
  f.products ||= lab('products')
  f.customers ||= lab('customers')
  f.channels = lab('channels') || f.channels
  f.posting_frequency = lab('posting') || f.posting_frequency
  f.goal ||= lab('challenge')
  f.city = lab('city') || f.city
  f.stage = lab('stage') || f.stage
  f.skill_level = lab('skill') || f.skill_level
  f.interests = lab('interests') || f.interests
  f.shop_name ||= S.biz.answers.shop?.text ?? ''
}

function projection(areas: Record<string, number>, focusAreas: Set<string>, weeks = 4) {
  const target = Object.fromEntries(AREA_KEYS.map((k) => {
    const gain = focusAreas.has(k) ? 25 : 8
    return [k, Math.min(95, (areas[k] ?? 0) + gain)]
  }))
  const points = []
  for (let w = 0; w <= weeks; w++) {
    const p = 1 - (1 - w / weeks) ** 2
    const wa = Object.fromEntries(AREA_KEYS.map((k) => [k, pyRound((areas[k] ?? 0) + (target[k] - (areas[k] ?? 0)) * p)]))
    points.push({ week: w, overall: weighted(wa) })
  }
  return { points, areas: target }
}

function tiles() {
  const out = []
  for (const [key, icon] of [['enquiries', 'inbox'], ['posting', 'megaphone'], ['followup', 'reply'], ['repeat', 'repeat']]) {
    const a = S.biz.answers[key]
    const opt = a?.values.length ? question(key)?.options.find((o: any) => o.value === a.values[0]) : null
    if (!opt) continue
    const pts = Math.max(0, ...Object.values(opt.points ?? {}).map(Number))
    out.push({ key, icon, value: opt.label, tone: pts >= 65 ? 'good' : pts >= 40 ? 'warn' : 'bad' })
  }
  return out
}

// --- Your Revenue Opportunity (apps/growth/report.py opportunities; same rules and numbers) ---
const TYPICAL_ORDER: Record<string, number> = { boutique: 1500, cafe: 250, salon: 700, home_insta: 800, retail: 600 }
const ORDER_BANDS: Record<string, number> = { lt500: 350, '500_1000': 750, '1000_2500': 1750, '2500_5000': 3750, '5000plus': 6500 }
const ENQUIRIES_PER_WEEK: Record<string, number> = { lt5: 4, '5_15': 10, '15_30': 22, '30plus': 35 }
const CUSTOMERS_PER_MONTH: Record<string, number> = { lt20: 12, '20_50': 35, '50_100': 75, '100plus': 130 }
const SAVED_NUMBERS: Record<string, number> = { none: 0, lt50: 25, '50_200': 125, '200plus': 300 }
const POSTS_PER_WEEK: Record<string, number> = { daily: 6, '2_3_week': 2.5, weekly: 1, '8_10_days': 0.75, rarely: 0.25 }
const CONVERSION_NOW: Record<string, number> = { always: 30, sometimes: 22, rarely: 15, never: 10 }
const FOLLOWUP_LIFT: Record<string, number> = { always: 4, sometimes: 8, rarely: 12, never: 14 }
const OFFER_LIFT: Record<string, number> = { never: 4, rarely: 3, festivals: 2, monthly: 1 }
const REPEAT_NOW: Record<string, number> = { most: 60, half: 45, few: 20, not_sure: 25 }
const REACTIVATION_NOW: Record<string, number> = { monthly: 6, sometimes: 3, rarely: 1, never: 0 }
const RANGE: Record<string, number> = { high: 0, medium: 0.25, low: 0.4 }
const AREA_WEIGHTS: Record<string, number> = { discovery: 0.2, conversion: 0.25, repeat_business: 0.15, reactivation: 0.15, consistency: 0.15, engagement: 0.1 }

const weighted = (areas: Record<string, number>) => pyRound(Object.entries(AREA_WEIGHTS).reduce((s, [k, w]) => s + (areas[k] ?? DEFAULT_AREA_SCORE) * w, 0))
const rnd = (v: number, step = 100) => pyRound(v / step) * step
function money(monthly: number, conf: string) {
  const spread = RANGE[conf]
  const step = spread ? 500 : 100
  const m = { value: rnd(monthly), low: rnd(monthly * (1 - spread), step), high: rnd(monthly * (1 + spread), step) }
  return [m, { value: m.value * 12, low: m.low * 12, high: m.high * 12 }]
}
function confidence(sources: string[]) {
  if (sources.includes('typical') || sources.includes('default')) return 'low'
  if (sources.every((s) => ['numbers', 'owner', 'model'].includes(s))) return 'high'
  return 'medium'
}
const priorityOf = (score: number) => (score < 40 ? 'high' : score < 65 ? 'medium' : 'low')

function orderValueOf(a: Record<string, string>, slug: string, own?: number | null): [number, string] {
  if (own) return [own, 'owner']
  if (a.order_value in ORDER_BANDS) return [ORDER_BANDS[a.order_value], 'answer']
  return [TYPICAL_ORDER[slug] ?? 800, 'typical']
}

function opportunities(a: Record<string, string>, slug: string, areas: Record<string, number>, own?: number | null, actualWeek?: number | null) {
  const [aov, aovSrc] = orderValueOf(a, slug, own)
  const items: any[] = []
  const fu = a.followup
  const off = a.offers
  let perWeek: number
  let enqSrc: string
  if (actualWeek != null) [perWeek, enqSrc] = [actualWeek, 'numbers']
  else if (a.enquiries in ENQUIRIES_PER_WEEK) [perWeek, enqSrc] = [ENQUIRIES_PER_WEEK[a.enquiries], 'answer']
  else [perWeek, enqSrc] = [10, 'default']
  const now = CONVERSION_NOW[fu] ?? 18
  const target = Math.min(40, now + (FOLLOWUP_LIFT[fu] ?? 10) + (OFFER_LIFT[off] ?? 2))
  const enquiries = pyRound(perWeek * 4)
  let extra = (enquiries * (target - now)) / 100
  let conf = confidence([enqSrc, aovSrc, fu ? 'model' : 'default'])
  let [monthly, yearly] = money(extra * aov, conf)
  items.push({
    key: 'conversion', monetized: extra > 0, confidence: conf, finding: { followup: fu ?? '', offers: off ?? '' },
    metric: { unit: '%', now, potential: target }, extra: { kind: 'orders', value: Math.round(extra * 10) / 10 }, monthly, yearly,
    assumptions: [
      { key: 'enquiries_month', value: enquiries, source: enqSrc }, { key: 'conversion_now', value: now, source: 'model' },
      { key: 'conversion_potential', value: target, source: 'model' }, { key: 'order_value', value: aov, source: aovSrc },
    ],
    missing: [],
  })

  const rp = a.repeat
  const base = CUSTOMERS_PER_MONTH[a.monthly_customers]
  if (base && rp) {
    const rNow = REPEAT_NOW[rp] ?? 25
    const rTarget = Math.min(70, rNow + 10)
    extra = (base * (rTarget - rNow)) / 100
    conf = confidence(['answer', aovSrc, 'model', ...(rp === 'not_sure' ? ['default'] : [])]);
    [monthly, yearly] = money(extra * aov, conf)
    items.push({
      key: 'repeat_business', monetized: extra > 0, confidence: conf, finding: { repeat: rp },
      metric: { unit: '%', now: rNow, potential: rTarget }, extra: { kind: 'orders', value: Math.round(extra * 10) / 10 }, monthly, yearly,
      assumptions: [
        { key: 'customers_month', value: base, source: 'answer' }, { key: 'repeat_now', value: rNow, source: 'model' },
        { key: 'repeat_potential', value: rTarget, source: 'model' }, { key: 'order_value', value: aov, source: aovSrc },
      ],
      missing: [],
    })
  } else {
    items.push({ key: 'repeat_business', monetized: false, confidence: 'low', finding: { repeat: rp ?? '' }, metric: null, extra: null, monthly: null, yearly: null,
      assumptions: [], missing: ['monthly_customers', 'repeat'].filter((k) => !a[k]) })
  }

  const saved = SAVED_NUMBERS[a.customer_list]
  const ra = a.reactivation
  if (saved && ra) {
    const inactive = pyRound(saved * 0.5)
    const aNow = REACTIVATION_NOW[ra] ?? 0
    const aTarget = Math.min(8, aNow + 4)
    extra = (inactive * (aTarget - aNow)) / 100
    conf = confidence(['answer', aovSrc, 'model']);
    [monthly, yearly] = money(extra * aov, conf)
    items.push({
      key: 'reactivation', monetized: extra > 0, confidence: conf, finding: { reactivation: ra, customer_list: a.customer_list },
      metric: { unit: '%', now: aNow, potential: aTarget }, extra: { kind: 'customers', value: Math.round(extra * 10) / 10 }, monthly, yearly,
      assumptions: [
        { key: 'saved_numbers', value: saved, source: 'answer' }, { key: 'inactive_customers', value: inactive, source: 'model' },
        { key: 'reactivation_now', value: aNow, source: 'model' }, { key: 'reactivation_potential', value: aTarget, source: 'model' },
        { key: 'order_value', value: aov, source: aovSrc },
      ],
      missing: [],
    })
  } else {
    const noList = a.customer_list === 'none'
    items.push({ key: 'reactivation', monetized: false, confidence: 'low', finding: { reactivation: ra ?? '', customer_list: a.customer_list ?? '' },
      metric: null, extra: null, monthly: null, yearly: null, assumptions: [], missing: noList ? [] : ['customer_list', 'reactivation'].filter((k) => !a[k]) })
  }

  const posts = POSTS_PER_WEEK[a.posting]
  if ((areas.discovery ?? 100) < 70 || (posts != null && posts < 3)) {
    items.push({ key: 'discovery', monetized: false, confidence: 'low', finding: { posting: a.posting ?? '', google_profile: a.google_profile ?? '' },
      metric: posts != null ? { unit: 'posts', now: posts, potential: Math.max(3, posts) } : null, extra: null, monthly: null, yearly: null, assumptions: [], missing: [] })
  }
  for (const it of items) {
    it.dimension = it.key
    it.score = areas[it.key] ?? null
    it.priority = priorityOf(it.score ?? 50)
  }
  items.sort((x, y) => Number(!x.monetized) - Number(!y.monetized) || (y.monetized ? y.monthly.value : 0) - (x.monetized ? x.monthly.value : 0))
  const mon = items.filter((it) => it.monetized)
  if (mon.length) mon[0].priority = 'high'

  let total: Record<string, number> = Object.fromEntries(['value', 'low', 'high'].map((k) => [k, mon.reduce((s, it) => s + it.monthly[k], 0)]))
  const keys = new Set(mon.map((it) => it.key))
  const overlap = keys.has('conversion') && keys.has('repeat_business')
  if (overlap) total = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, v * 0.85]))
  const customers = CUSTOMERS_PER_MONTH[a.monthly_customers]
  const currentSales = customers ? customers * aov : null
  let capped = false
  if (currentSales && total.value > currentSales * 0.5) {
    const cap = currentSales * 0.5
    total = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, Math.min(v, cap)]))
    capped = true
  }
  const spread = mon.some((it) => it.confidence !== 'high')
  const m = { value: rnd(total.value), low: rnd(total.low, spread ? 500 : 100), high: rnd(total.high, spread ? 500 : 100) }
  const ranked = [...AREA_KEYS].sort((x, y) => (areas[x] ?? 0) - (areas[y] ?? 0))
  const strongestTop = [...ranked].reverse().filter((k) => (areas[k] ?? 0) >= 50).slice(0, 2)
  const strongest = strongestTop.length ? strongestTop : [ranked[ranked.length - 1]]
  const gaps = AREA_KEYS.filter((k) => !strongest.includes(k)).sort((x, y) => (100 - (areas[y] ?? 0)) * AREA_WEIGHTS[y] - (100 - (areas[x] ?? 0)) * AREA_WEIGHTS[x])
  return {
    items,
    combined: {
      monthly: m, yearly: { value: m.value * 12, low: m.low * 12, high: m.high * 12 }, drivers: mon.map((it) => it.key).slice(0, 3),
      overlap_adjusted: overlap, capped, current_sales: currentSales ? rnd(currentSales) : null, range: spread,
    },
    order_value: aov, order_value_source: aovSrc,
    strongest, weakest: ranked.slice(0, 3), priorities: gaps.slice(0, 3),
  }
}

const firstValues = (answers: Record<string, Answer>) => Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v.values[0] ?? '']))

function actualEnquiriesWeek() {
  const rows = Object.entries(S.results).sort((x, y) => (x[0] < y[0] ? 1 : -1)).map(([, r]) => r.enquiries).filter((v): v is number => v != null).slice(0, 4)
  return rows.length ? Math.round((rows.reduce((s, v) => s + v, 0) / rows.length) * 10) / 10 : null
}

function ownerOpportunity(areas: Record<string, number>) {
  return opportunities(firstValues(S.biz.answers), S.biz.segment ?? '', areas, S.biz.order_value, actualEnquiriesWeek())
}

/** {dimension: first day in the owner's own plan that works on it}. */
function gapDays() {
  const out: Record<string, { day: number; title: Tr }> = {}
  userPath().forEach((key, i) => {
    const tp = D().topics.find((x: any) => x.key === key)
    if (tp?.area && !out[tp.area]) out[tp.area] = { day: i + 1, title: fillTr(tp.title) }
  })
  return out
}

function opportunityPayload(areas: Record<string, number>) {
  const opp: any = ownerOpportunity(areas)
  const days = gapDays()
  for (const it of opp.items) it.day = days[it.key] ?? null
  opp.priority_days = Object.fromEntries(opp.priorities.map((k: string) => [k, days[k] ?? null]))
  return opp
}

/** Plans page headline: potential revenue growth in a year from the owner's own estimate (billing/views.py revenue_growth). */
function revenueGrowth() {
  const snap = S.scores[0]
  if (!snap) return null
  const c = (snap.opportunity ?? ownerOpportunity(snap.areas)).combined
  const month = c?.monthly?.value ?? 0
  if (month <= 0) return null
  return { percent: c.current_sales ? pyRound((100 * month) / c.current_sales) : null, year: month * 12 }
}

function progressPayload() {
  if (!S.scores.length) return null
  const start = S.scores[S.scores.length - 1]
  const cur = S.scores[0]
  const est: any = start.opportunity ?? {}
  const conv = est.items?.find((it: any) => it.key === 'conversion')
  const as = Object.fromEntries((conv?.assumptions ?? []).map((x: any) => [x.key, x.value]))
  const baseWeek = (as.enquiries_month ?? 0) / 4
  const baseRate = as.conversion_now ?? null
  const aov = est.order_value ?? orderValueOf(firstValues(S.biz.answers), S.biz.segment ?? '', S.biz.order_value)[0]
  const logged = Object.values(S.results).filter((w) => w.enquiries != null || w.sales != null)
  const n = logged.length
  let actual = null
  if (n) {
    const enq = logged.reduce((s, w) => s + (w.enquiries ?? 0), 0)
    const sales = logged.reduce((s, w) => s + (w.sales ?? 0), 0)
    const extraOrders = sales - (baseWeek * (baseRate ?? 0) / 100) * n
    const react = logged.reduce((s, w) => s + (w.reactivated ?? 0), 0)
    const revenue = logged.reduce((s, w) => s + (w.revenue ?? 0), 0)
    actual = {
      weeks: n, enquiries: enq, orders: sales, enquiries_week: Math.round((enq / n) * 10) / 10,
      extra_enquiries_week: Math.round((enq / n - baseWeek) * 10) / 10, conversion: enq ? pyRound((100 * sales) / enq) : null,
      conversion_start: baseRate, extra_orders: Math.round(extraOrders * 10) / 10,
      repeat_customers: logged.reduce((s, w) => s + (w.repeat_customers ?? 0), 0), reactivated: react, revenue: revenue || null,
      realized: rnd(Math.max(0, extraOrders) * aov + react * aov),
    }
  }
  const months = Math.max(1, pyRound((now().getTime() - new Date(start.created_at).getTime()) / 86400000 / 30))
  const worked = est.combined?.monthly?.value ?? null
  return {
    start: { overall: start.overall, areas: start.areas, date: localDate(new Date(start.created_at)) },
    current: { overall: cur.overall, areas: cur.areas, date: localDate(new Date(cur.created_at)) },
    estimate_month: worked, estimate_to_date: worked ? worked * months : null, months, actual,
  }
}

function lessonRows() {
  const days = hasPlan() ? pathDays() : []
  return C.lessons.map((l: any) => {
    const p = S.lessons[l.slug]
    const [state, day] = lessonAccess(l, days)
    return {
      slug: l.slug, order: l.order, title: l.title, summary: l.summary, minutes: l.minutes, min_tier: l.min_tier, week: l.week,
      day, locked: state !== 'open', lock: state === 'open' ? null : state, completed: !!p?.completed_at, started: !!p,
    }
  })
}

function resultsPayload() {
  requireInterview()
  const score = scorePayload()!
  const areas = score.areas
  const focus = focusItems(areas)
  const ranked = [...AREA_KEYS].sort((a, b) => (areas[a] ?? 0) - (areas[b] ?? 0))
  const f = S.biz.fields
  const ready = basicsReady(areas)
  const bench = C.benchmark
  return {
    profile: {
      name: S.user!.name.split(' ')[0], segment: S.biz.segment ? C.segments[S.biz.segment] : null, city: f.city,
      products: f.products, customers: f.customers, channels: f.channels, posting_frequency: f.posting_frequency, goal: f.goal,
      shop_name: f.shop_name, stage: f.stage, skill_level: f.skill_level, interests: f.interests, language: S.user!.language,
      strength: ranked[ranked.length - 1], weakness: ranked[0], opportunity: focus[0]?.title ?? null,
    },
    score, focus, level: level(),
    avoid_ads: !ready,
    tools: S.biz.segment ? C.tools.map((t: any) => ({
      name: t.name, icon: t.icon, url: t.url, best_for: t.best_for, description: t.description, status: t.is_later && !ready ? 'later' : 'start',
    })) : [],
    plan: { weeks: C.weeks, lessons: lessonRows() },
    challenge_days: firstWeek(),
    challenge_unlocked: hasPlan(),
    trial: trialState(), daily_goal: goalPayload(),
    benchmark: { source: 'estimate', owners: 0, areas: bench, overall: weighted(bench) },
    projection: projection(areas, new Set(focus.map((x) => x.area))),
    tiles: tiles(),
    opportunity: opportunityPayload(areas),
    progress: progressPayload(),
    generated_at: iso(),
    phone_last4: S.user!.phone.slice(-4),
  }
}

// The demo lets people try the weekly check-in once, without waiting a week.
const checkinDue = () => S.scores.length > 0 && !S.scores.some((s) => s.source === 'checkin')

// --- The path: one step a day for 4 weeks. A day = its short lesson (if any), then its task. ---
// Week 1 comes with every plan; weeks 2-4 need the Growth plan. One-a-day unlock is off in the demo.

const dayUnlocked = (week: number) => (week === 1 ? hasPlan() : hasTier('growth'))
const lessonMinutes = (les: any) => Math.max(2, les.minutes - 3)
const lessonOf = (slug: string | null) => (slug ? C.lessons.find((l: any) => l.slug === slug) : null)

function pathDays() {
  const done = S.run?.done ?? {}
  const optional = !!S.biz.completed_at && level() === 'intermediate'
  return C.days.map((d: any) => {
    const les = lessonOf(d.lesson)
    const item: any = {
      day: d.day, week: d.week, title: d.title, minutes: d.minutes + (les ? lessonMinutes(les) : 0),
      lesson: les ? { slug: les.slug, title: les.title, minutes: lessonMinutes(les), completed: !!S.lessons[les.slug]?.completed_at, optional } : null,
    }
    if (done[d.day]) item.status = 'done'
    else if (d.day === 1 || done[d.day - 1]) item.status = 'open'
    else item.status = 'locked'
    if (item.status !== 'done' && !dayUnlocked(d.week)) {
      item.status = 'locked'
      item.plan_locked = true
    }
    return item
  })
}

/** ['open' | 'plan' | 'day', day]: a lesson opens with its day in the path. */
function lessonAccess(les: any, days?: any[]): [string, number | null] {
  const first = C.days.find((d: any) => d.lesson === les.slug)
  if (tier() === 'trial') return ['open', first?.day ?? null]
  if (!hasTier(les.min_tier)) return ['plan', first?.day ?? null]
  if (!first) return ['open', null]
  const status = (days ?? pathDays()).find((d: any) => d.day === first.day)?.status
  return [status === 'open' || status === 'done' ? 'open' : 'day', first.day]
}

function pathPayload() {
  requirePlan()
  const days = pathDays()
  const week1 = days.filter((d: any) => d.week === 1)
  return {
    started: !!S.run,
    done_count: days.filter((d: any) => d.status === 'done').length, total: days.length,
    current: days.find((d: any) => d.status === 'open' || d.status === 'tomorrow') ?? null,
    week1_done: week1.length > 0 && week1.every((d: any) => d.status === 'done'),
    all_done: days.length > 0 && days.every((d: any) => d.status === 'done'),
    growth: hasTier('growth'),
    weeks: C.weeks.map((w: any) => ({ ...w, unlocked: dayUnlocked(w.number), days: days.filter((d: any) => d.week === w.number) })),
  }
}

// --- Activity ---------------------------------------------------------------------

function activeDates(since?: Date) {
  return new Set(S.events.filter((e) => ACTIVE_EVENTS.includes(e.name) && (!since || Date.parse(e.at) >= since.getTime())).map((e) => localDate(new Date(e.at))))
}

function streak() {
  const today = startOfDay(now())
  const dates = activeDates(new Date(today.getTime() - 120 * DAY))
  let day = dates.has(localDate(today)) ? today : new Date(today.getTime() - DAY)
  let count = 0
  while (dates.has(localDate(day))) {
    count++
    day = new Date(day.getTime() - DAY)
  }
  const weekStart = new Date(today.getTime() - ((today.getDay() + 6) % 7) * DAY)
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = localDate(new Date(weekStart.getTime() + i * DAY))
    return { date: d, active: dates.has(d), today: d === localDate(today) }
  })
  return { count, active_today: dates.has(localDate(today)), week }
}

function weekBounds(n: number) {
  const start = startOfDay(new Date(S.biz.completed_at ?? S.user!.date_joined))
  const s = new Date(start.getTime() + 7 * (n - 1) * DAY)
  return [s, new Date(s.getTime() + 6 * DAY)] as const
}
const weeksAvailable = () => Math.max(1, Math.floor(daysBetween(weekBounds(1)[0], startOfDay(now())) / 7) + 1)

function weeklyReport(n: number) {
  const [start, end] = weekBounds(n)
  const s = start.getTime()
  const e = end.getTime() + DAY - 1
  const inWeek = (at: string | null) => !!at && Date.parse(at) >= s && Date.parse(at) <= e
  const titles = new Map(C.days.map((d: any) => [d.day, d.title]))
  const snaps = [...S.scores].reverse().filter((x) => Date.parse(x.created_at) <= e)
  const endSnap = snaps[snaps.length - 1] ?? null
  const before = snaps.filter((x) => Date.parse(x.created_at) < s)
  const startSnap = before[before.length - 1] ?? snaps[0] ?? null
  const active = [...activeDates(start)].filter((d) => d >= localDate(start) && d <= localDate(end)).sort()
  const content = S.content.filter((c) => inWeek(c.created_at))
  return {
    number: n, start: localDate(start), end: localDate(end), weeks_available: weeksAvailable(),
    active_days: active.length, active_dates: active,
    challenge_days: Object.entries(S.run?.done ?? {}).filter(([, v]) => inWeek(v.done_at)).map(([day, v]) => ({ day: Number(day), title: titles.get(Number(day)), done_at: v.done_at, note: v.note })),
    lessons: Object.entries(S.lessons).filter(([, p]) => inWeek(p.completed_at)).map(([slug, p]) => ({ slug, title: C.lessons.find((l: any) => l.slug === slug)?.title, completed_at: p.completed_at })),
    content_created: content.length, content_used: content.filter((c) => c.done).length,
    ai_drafts: S.usage.filter((u) => u.feature === 'generate' && inWeek(u.at)).length,
    coach_questions: S.usage.filter((u) => u.feature === 'coach' && inWeek(u.at)).length,
    score_start: startSnap?.overall ?? null, score_end: endSnap?.overall ?? null,
    areas: endSnap?.areas ?? {}, areas_start: startSnap?.areas ?? {}, current_score: scorePayload(),
    numbers: Object.entries(S.results).find(([wk]) => wk >= localDate(start) && wk <= localDate(end))?.[1] ?? null,
  }
}

// --- AI (template answers) ----------------------------------------------------------

function generateItems(kind: string, topic: string, language: string) {
  const p = (topic || S.biz.fields.products.split(',')[0] || 'new collection').trim()
  const byLang = C.mock.generate[kind] ?? C.mock.generate.posts
  const rows: [string, string][] = byLang[language] ?? byLang.en
  // Same as the backend: a typed topic is used as typed; a product from the answers reads lower-case mid-sentence.
  const cap = p.charAt(0).toUpperCase() + p.slice(1)
  const lower = p.charAt(0).toLowerCase() + p.slice(1)
  const fill = (t: string) => (topic ? t.replaceAll('{p}', p) : t.replace(/(^|[.!?]\s+|\n)\{p\}/g, `$1${cap}`).replaceAll('{p}', lower))
  const photos: string[] = C.mock.photo[kind]?.[language] ?? C.mock.photo[kind]?.en ?? []
  return rows.map(([label, text], i) => ({ label, text: fill(text), photo: photos[i] ? fill(photos[i]) : '' }))
}

function coachReply(message: string) {
  const asksAds = /\bads?\b/.test(message.toLowerCase()) || message.includes('விளம்பர') || message.includes('विज्ञापन')
  const t = C.mock.coach[asksAds ? 'ads' : 'default']
  return `(Demo reply) ${(t[lang()] || t.en).replaceAll('{name}', S.user!.name.split(' ')[0])}`
}

// --- Router -------------------------------------------------------------------------

type Handler = (m: string, body: any, q: URLSearchParams, params: string[]) => unknown
const routes: [RegExp, Handler][] = []
const on = (pattern: string, h: Handler) => routes.push([new RegExp(`^${pattern}$`), h])

on('auth/csrf', () => ({ ok: true }))

// Beta (apps/core/beta.py): the demo is open sign-up; feedback and waitlist are kept with the demo data.
on('beta/waitlist', (_m, b) => {
  const phone = String(b.phone ?? '').replace(/\D/g, '')
  if (!/^[6-9]\d{9}$/.test(phone)) err(400, 'invalid_phone', 'Enter a valid 10-digit mobile number.')
  if (String(b.name ?? '').trim().length < 2) err(400, 'name_required', 'Please tell us your name.')
  return { ok: true }
})
on('feedback', (_m, b) => {
  requireUser()
  if (!String(b.text ?? '').trim() && !b.rating) err(400, 'feedback_empty', 'Tell us what you think, or pick a face.')
  track('feedback_sent')
  return { ok: true }
})
on('health', () => ({ ok: true }))

on('auth/otp/request', (_m, b) => {
  const phone = String(b.phone ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
  if (!/^[6-9]\d{9}$/.test(phone)) err(400, 'invalid_phone', 'Enter a valid 10-digit mobile number.')
  const code = String(Math.floor(100000 + Math.random() * 900000))
  S.otp = { phone, code }
  return { sent: true, is_new: S.user?.phone !== phone, resend_after: 30, expires_in: 600, dev_code: code }
})

on('auth/otp/verify', (_m, b) => {
  const phone = String(b.phone ?? '').replace(/\D/g, '')
  const name = String(b.name ?? '').trim().slice(0, 80)
  if (!S.otp || S.otp.phone !== phone) err(400, 'otp_expired', 'This code has expired. Ask for a new one.')
  const existing = S.user?.phone === phone
  if (!existing) {
    if (name.length < 2) err(400, 'name_required', 'Please tell us your name.')
    if (!b.consent) err(400, 'consent_required', 'Please accept the terms to continue.')
  }
  if (String(b.code ?? '').replace(/\D/g, '') !== S.otp.code) err(400, 'otp_wrong', 'That code is not right. Please check and try again.', { attempts_left: 4 })
  if (!existing) {
    // One owner per device in the demo: a new number starts a new demo account.
    S = fresh()
    S.user = { id: 1, phone, name, language: ['en', 'ta', 'hi'].includes(b.language) ? b.language : 'en', date_joined: iso() }
  }
  S.otp = null
  S.loggedIn = true
  track(existing ? 'login' : 'signup')
  return { created: !existing, me: mePayload() }
})

on('auth/logout', () => {
  S.loggedIn = false
  return { ok: true }
})

on('me', (m, b) => {
  requireUser()
  if (m === 'PATCH') {
    if (['en', 'ta', 'hi'].includes(b.language)) S.user!.language = b.language
    if ('name' in b) {
      const name = String(b.name ?? '').trim().slice(0, 80)
      if (name.length < 2) err(400, 'name_required', 'Please tell us your name.')
      S.user!.name = name
    }
  }
  return mePayload()
})

on('me/delete', (_m, b) => {
  requireUser()
  if (b.confirm !== 'DELETE') err(400, 'confirm_required', 'Type DELETE to confirm.')
  S = fresh()
  return { deleted: true }
})

on('events', () => ({ ok: true }))

on('stories', () => {
  const rows = (C.stories ?? []).map(({ kind: _k, ...s }: any) => s)
  const founder = (C.stories ?? []).findIndex((s: any) => s.kind === 'founder')
  return { founder: founder >= 0 ? rows[founder] : null, stories: rows.filter((_: any, i: number) => (C.stories[i].kind === 'owner')).slice(0, 6) }
})

on('onboarding/questions', () => ({ questions: questions().map(questionPayload) }))

// Questions, then marks, then OTP: the score from answers given before sign-up (apps/growth/views.py onboarding_score).
on('onboarding/score', (_m, b) => {
  const data = b.answers ?? {}
  const answers: Record<string, Answer> = {}
  for (const q of questions()) {
    const item = data[q.key]
    const valid = new Set(q.options.map((o: any) => o.value))
    const values = (item?.values ?? []).map(String).filter((v: string) => valid.has(v))
    if (values.length) answers[q.key] = { values, text: '' }
  }
  if (!questions().some((q) => q.is_scored && answers[q.key])) err(400, 'interview_incomplete', 'A few questions are still unanswered.')
  const sc = computeAreas(answers)
  return { score: { ...sc, label: scoreLabel(sc.overall) }, opportunity: opportunities(firstValues(answers), answers.segment?.values[0] ?? '', sc.areas) }
})

on('interview', () => {
  requireUser()
  return {
    questions: questions().map(questionPayload), answers: S.biz.answers,
    followup: { question: S.biz.followup_question, answer: S.biz.notes }, completed: !!S.biz.completed_at,
  }
})

on('interview/answer', (_m, b) => {
  requireUser()
  const q = question(b.key)
  if (!q) err(400, 'unknown_question', 'Unknown question.')
  const reaction = saveAnswer(q, b.values ?? [], b.text)
  if (q.key === questions()[0].key && !S.biz.completed_at) track('interview_started')
  return { saved: true, reaction }
})

on('interview/bulk', (_m, b) => {
  requireUser()
  const data = b.answers ?? {}
  for (const key of Object.keys(data).sort((a, c) => (a === 'segment' ? -1 : c === 'segment' ? 1 : 0))) {
    const q = question(key)
    if (q && data[key]) saveAnswer(q, data[key].values ?? [], data[key].text)
  }
  if (!S.biz.completed_at) track('interview_started')
  return { saved: true, missing: questions().filter((q) => q.kind !== 'text' && !S.biz.answers[q.key]).map((q) => q.key) }
})

on('interview/followup', () => {
  requireUser()
  if (!S.biz.followup_question) {
    const table = S.biz.answers.challenge?.values[0] === 'enquire_no_buy' ? C.mock.followup_q : C.mock.followup_generic
    S.biz.followup_question = table[lang()] || table.en
  }
  return { question: S.biz.followup_question }
})

on('interview/followup/answer', (_m, b) => {
  requireUser()
  S.biz.notes = String(b.text ?? '').trim().slice(0, 1000)
  return { saved: true }
})

on('interview/complete', () => {
  requireUser()
  const missing = questions().filter((q) => q.kind !== 'text' && !S.biz.answers[q.key])
  if (missing.length) err(400, 'interview_incomplete', 'A few questions are still unanswered.', { missing: missing.length })
  fillProfile()
  const first = !S.biz.completed_at
  S.biz.completed_at ||= iso()
  if (first || !S.scores.length) snapshot('interview')
  if (first) track('interview_completed')
  return resultsPayload()
})

on('results', () => resultsPayload())

on('checkin', (m, b) => {
  requirePlan()
  const qs = questions().filter((q) => q.in_checkin)
  if (m === 'GET') {
    return { due: checkinDue(), questions: qs.map(questionPayload), answers: Object.fromEntries(Object.entries(S.biz.answers).map(([k, v]) => [k, v.values])) }
  }
  for (const q of qs) {
    let vals = b.answers?.[q.key]
    if (!vals) continue
    vals = (Array.isArray(vals) ? vals : [vals]).filter((v: string) => q.options.some((o: any) => o.value === v))
    if (q.kind === 'single') vals = vals.slice(0, 1)
    if (vals.length) S.biz.answers[q.key] = { values: vals, text: S.biz.answers[q.key]?.text ?? '' }
  }
  fillProfile()
  snapshot('checkin')
  if (b.numbers && typeof b.numbers === 'object') {
    const num = (v: unknown) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Math.max(0, Math.min(Number(v), 100000)))
    S.results[monday()] = { enquiries: num(b.numbers.enquiries), sales: num(b.numbers.sales), repeat_customers: num(b.numbers.repeat_customers) }
  }
  track('checkin_completed')
  return scorePayload()
})

on('business', (m, b) => {
  requireInterview()
  if (m === 'PATCH') {
    for (const f of EDITABLE_FIELDS) if (f in b) S.biz.fields[f] = String(b[f] ?? '').trim().slice(0, 1000)
    if (['', 'beginner', 'intermediate'].includes(b.level)) S.level = b.level
    if ('order_value' in b) {
      const raw = String(b.order_value ?? '').replace(/,/g, '').trim()
      if (raw && !(/^\d+$/.test(raw) && +raw >= 10 && +raw <= 1_000_000)) err(400, 'bad_order_value', 'Type your usual order in rupees, like 1500.')
      S.biz.order_value = raw ? +raw : null
    }
    const kit = [['brand_primary', 'primary'], ['brand_secondary', 'secondary'], ['brand_tagline', 'tagline'], ['brand_theme', 'theme'],
      ['contact_phone', 'phone'], ['contact_email', 'email'], ['instagram_handle', 'instagram']] as const
    for (const [field, key] of kit) {
      if (!(field in b)) continue
      S.brand[key] = brandValue(key, b[field])
    }
  }
  return {
    fields: S.biz.fields, segment: S.biz.segment ? C.segments[S.biz.segment] : null,
    memory_summary: '', score: scorePayload(), checkin_due: checkinDue(), level: level(), level_choice: S.level, brand: brandPayload(),
  }
})

function brandValue(key: string, raw: unknown) {
  const v = String(raw ?? '').trim()
  if (!v) return ''
  if (key === 'primary' || key === 'secondary') {
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) err(400, 'bad_colour', 'Pick a colour.')
    return v.toUpperCase()
  }
  if (key === 'theme') {
    if (!['elegant', 'bold', 'minimal', 'festive'].includes(v)) err(400, 'bad_theme', 'Pick a style.')
    return v
  }
  if (key === 'phone') {
    let d = v.replace(/\D/g, '')
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
    if (!/^[6-9]\d{9}$/.test(d)) err(400, 'bad_phone', 'Type a 10-digit mobile number.')
    return d
  }
  if (key === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) err(400, 'bad_email', 'Type a valid email.')
    return v.toLowerCase().slice(0, 120)
  }
  if (key === 'instagram') {
    const h = v.includes('instagram.com') ? v.replace(/\/+$/, '').split('/').pop()! : v.replace(/^@/, '')
    if (!/^[A-Za-z0-9._]{1,30}$/.test(h)) err(400, 'bad_handle', 'Type your Instagram name, like @meenaboutique.')
    return h
  }
  return v.slice(0, 80)
}

/** The brand kit: everything a poster needs. `complete` gates the poster and video makers. */
function brandPayload() {
  const b = S.brand
  const out: any = {
    primary: b.primary, secondary: b.secondary, tagline: b.tagline, logo: b.logo, theme: b.theme ?? '', phone: b.phone ?? '',
    email: b.email ?? '', instagram: b.instagram ?? '', account_phone: S.user?.phone ?? '',
  }
  out.theme ||= 'elegant'
  out.complete = ['logo', 'phone', 'email'].every((k) => !!out[k])
  return out
}

on('business/logo', (m, b) => {
  requireInterview()
  if (m === 'DELETE') S.brand.logo = ''
  else {
    const url = String(b.data_url ?? '')
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(url) || url.length > 2_900_000) err(400, 'bad_logo', 'Use a PNG, JPG or WebP picture under 2 MB.')
    S.brand.logo = url
  }
  return brandPayload()
})

on('trial/start', () => {
  requireInterview()
  if (!S.ents.length) {
    const start = now()
    const days = C.site?.trial_days ?? 7
    S.ents.push({ plan: 'trial', tier: 'trial', starts_at: iso(start), ends_at: iso(new Date(start.getTime() + days * DAY)), revoked: false, order_id: 0 })
    track('trial_started')
  }
  return mePayload()
})

on('site', () => {
  let plans = C.plans.filter((p: any) => p.kind === 'access' && !p.after_success)
  const cheap = new Set(plans.filter((p: any) => p.launch_price).map((p: any) => p.tier))
  plans = plans.filter((p: any) => !(p.billing === 'monthly' && !p.launch_price && cheap.has(p.tier)))
  return { trial_days: C.site?.trial_days ?? 7, plans, support: C.support }
})

on('home', () => {
  requirePlan()
  const p = pathPayload()
  const lessons = lessonRows()
  const score = scorePayload()
  const focus = focusItems(score?.areas ?? {}, 1)
  const cur = p.current
  let today: any
  if (cur?.status === 'open') today = { kind: 'day', day: cur.day, week: cur.week, title: cur.title, minutes: cur.minutes, lesson: cur.lesson }
  else if (cur?.status === 'tomorrow') today = { kind: 'tomorrow', day: cur.day, title: cur.title }
  else if (p.week1_done && !p.growth) today = { kind: 'upgrade' }
  else if (p.all_done && p.growth) today = { kind: 'campaign' }
  else today = { kind: 'focus', focus: focus[0] ?? null }
  return {
    streak: streak(), weeks_available: weeksAvailable(), name: S.user!.name.split(' ')[0], tier: tier(), today,
    level: level(), campaign: homeCampaign(), mission: homeMission(), upsell: homeUpsell(), images: hasTier('growth') ? imageQuota() : null,
    path: {
      done_count: p.done_count, total: p.total, current: p.current, week1_done: p.week1_done, growth: p.growth,
      weeks: p.weeks.map((w: any) => ({ number: w.number, unlocked: w.unlocked, days: w.days.map((d: any) => ({ day: d.day, status: d.status })) })),
    },
    lessons_done: lessons.filter((l: any) => l.completed).length, lessons_total: lessons.length,
    score, checkin_due: checkinDue(), focus: focus[0] ?? null, pending_content: S.content.filter((c) => !c.done).length,
  }
})

on('reports/weekly', (_m, _b, q) => {
  requirePlan()
  const avail = weeksAvailable()
  const n = Math.max(1, Math.min(Number(q.get('week')) || avail, avail))
  return weeklyReport(n)
})

on('learn', () => {
  requirePlan()
  return { weeks: C.weeks, lessons: lessonRows(), tier: tier() }
})

function lessonBySlug(slug: string) {
  requirePlan()
  const les = C.lessons.find((l: any) => l.slug === slug)
  if (!les) err(404, 'not_found', 'Lesson not found.')
  const [state, day] = lessonAccess(les)
  if (state === 'plan') err(402, 'plan_required', 'This lesson is part of a paid plan.', { min_tier: les.min_tier })
  if (state === 'day') err(409, 'lesson_not_open', `This lesson opens on Day ${day}.`, { day })
  return les
}

on('learn/([\\w-]+)', (_m, _b, _q, [slug]) => {
  const les = lessonBySlug(slug)
  const idx = C.lessons.indexOf(les)
  const p = S.lessons[slug]
  const { min_tier: _t, week: _w, summary: _s, ...rest } = les
  const day = C.days.find((d: any) => d.lesson === slug)?.day ?? null
  return { ...rest, day, progress: { step: p?.step ?? 0, completed: !!p?.completed_at }, next_slug: C.lessons[idx + 1]?.slug ?? null }
})

on('learn/([\\w-]+)/progress', (_m, b, _q, [slug]) => {
  lessonBySlug(slug)
  const p = (S.lessons[slug] ??= { step: 0, quiz_correct: 0, completed_at: null })
  p.step = Math.max(p.step, Math.min(Number(b.step ?? p.step), 4))
  if ('quiz_correct' in b) p.quiz_correct = Number(b.quiz_correct)
  if (b.complete && !p.completed_at) {
    p.completed_at = iso()
    track('lesson_completed')
  }
  return { step: p.step, completed: !!p.completed_at }
})

on('path', () => pathPayload())

on('challenge/(\\d+)', (_m, _b, _q, [dayS]) => {
  requirePlan()
  const day = Number(dayS)
  const days = pathDays()
  const idx = C.days.findIndex((d: any) => d.day === day)
  if (idx < 0) err(404, 'not_found', 'Day not found.')
  const d = C.days[idx]
  const sameWeek = C.days.filter((x: any) => x.week === d.week).map((x: any) => x.day)
  return {
    day: d.day, week: d.week, minutes: days[idx].minutes, title: d.title, why: d.why, steps: d.steps, ai_kind: d.ai_kind, ai_label: d.ai_label,
    result: d.result, lesson: days[idx].lesson, status: days[idx].status, note: S.run?.done[day]?.note ?? '', unlocked: dayUnlocked(d.week),
    total: sameWeek.length, position: sameWeek.indexOf(day) + 1, total_days: days.length, next_day: C.days[idx + 1]?.day ?? null,
  }
})

on('challenge/(\\d+)/done', (_m, b, _q, [dayS]) => {
  requirePlan()
  const day = Number(dayS)
  const state = pathDays().find((d: any) => d.day === day)
  if (!state) err(404, 'not_found', 'Day not found.')
  if (!dayUnlocked(state.week)) err(402, 'plan_required', 'This task is part of a paid plan.')
  if (!['open', 'done'].includes(state.status)) err(409, 'day_locked', 'Finish the earlier days first.')
  if (state.lesson && !state.lesson.completed && !state.lesson.optional) err(409, 'lesson_first', "Do today's short lesson first.", { slug: state.lesson.slug })
  S.run ??= { started_at: iso(), completed_at: null, done: {} }
  S.run.done[day] ??= { note: String(b.note ?? '').slice(0, 300), done_at: iso() }
  track(state.week === 1 ? 'challenge_day_completed' : 'plan_task_completed')
  if (!S.run.completed_at && C.days.filter((d: any) => d.week === 1).every((d: any) => S.run!.done[d.day])) {
    S.run.completed_at = iso()
    track('challenge_completed')
  }
  return pathPayload()
})

const KINDS = ['posts', 'caption', 'offer', 'followup', 'replies', 'reel', 'description', 'complaint', 'profile', 'plan']

// --- Campaign Studio: one campaign every 4 weeks (same rules as apps/learning/campaign.py) ---

const MONTHS: Record<string, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ta: ['ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'],
  hi: ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'],
}
const GOALS = ['orders', 'walkins', 'slow_stock']
const KEEP = new Set(['numbers', 'pack'])

function monday(d = now()) {
  const day = startOfDay(d)
  return localDate(new Date(day.getTime() - ((day.getDay() + 6) % 7) * DAY))
}
const dateOf = (s: string) => new Date(`${s}T00:00:00`)
const addDays = (s: string, n: number) => localDate(new Date(dateOf(s).getTime() + n * DAY))
const shortDate = (s: string) => Object.fromEntries(Object.entries(MONTHS).map(([l, m]) => [l, `${dateOf(s).getDate()} ${m[dateOf(s).getMonth()]}`]))
const same = (t: string) => ({ en: t, ta: t, hi: t })
const endOf = (c: Camp) => addDays(c.start, 27)
const today = () => localDate(now())

function level(): 'beginner' | 'intermediate' {
  if (S.level) return S.level
  return (S.scores[0]?.overall ?? 0) >= C.campaign.intermediate_from ? 'intermediate' : 'beginner'
}

function productTopic(goal: string) {
  const first = (s: string) => (s || '').split(',')[0].trim()
  const f = S.biz.fields
  return goal === 'slow_stock' ? first(f.slow_movers) || first(f.products) : first(f.best_sellers) || first(f.products)
}

function task(a: any, week: number, goal: string) {
  let topic = a.topic ?? null
  if (a.tool === 'posters' || a.key === 'slow-stock') {
    const p = productTopic(goal)
    if (p) topic = same(p)
  }
  return { key: `w${week}-${a.key}`, action: a.key, tool: a.tool, ai_kind: a.ai_kind, title: a.title, why: a.why, topic, message: a.message ?? null, done: false }
}

function festivalTask(f: any, week: number) {
  const n = f.name
  const date = shortDate(f.date)
  return {
    key: `w${week}-festival-${f.id}`, action: 'festival', tool: 'pack', ai_kind: 'offer', festival: f.id, topic: f.offer_topic, message: null, done: false,
    title: { en: `Make your ${n.en} campaign pack`, ta: `உங்கள் ${n.ta} campaign pack தயார் செய்யுங்கள்`, hi: `अपना ${n.hi} campaign pack बनाएँ` },
    why: {
      en: `${n.en} is on ${date.en}. Posts, a poster, a WhatsApp broadcast and a greeting, ready a week early.`,
      ta: `${n.ta} ${date.ta} அன்று. Posts, poster, WhatsApp broadcast, வாழ்த்து: ஒரு வாரம் முன்பே தயார்.`,
      hi: `${n.hi} ${date.hi} को है। Posts, poster, WhatsApp broadcast और बधाई, एक हफ्ता पहले तैयार।`,
    },
  }
}

const festivalFor = (start: string, end: string) => C.festivals.find((f: any) => f.date >= addDays(start, 3) && f.date <= addDays(end, 10))

function wantedFromNumbers() {
  const res = Object.entries(S.results).sort().at(-1)?.[1]
  if (!res) return null
  if (res.enquiries != null && res.enquiries < 5) return 'reel-1'
  if (res.enquiries && res.sales != null && res.sales / res.enquiries < 0.3) return 'followup-5'
  if (res.repeat_customers === 0) return 'old-buyers'
  return null
}

function buildWeeks(goal: string, start: string) {
  const byKey = Object.fromEntries(C.actions.map((a: any) => [a.key, a]))
  const size = C.campaign.size[level()]
  const layout: string[][] = C.campaign.layouts[goal].map((w: string[]) => [...w])
  const wanted = wantedFromNumbers()
  if (wanted && ![...layout[0], ...layout[1]].includes(wanted)) layout[1][layout[1].length - 1] = wanted
  const weeks: any[][] = [...layout, C.campaign.review_week].map((keys: string[], i: number) => keys.filter((k) => byKey[k]).map((k) => task(byKey[k], i + 1, goal)))
  const fest = festivalFor(start, addDays(start, 27))
  if (fest) {
    const w = Math.min(3, Math.max(1, Math.floor(daysBetween(dateOf(start), dateOf(addDays(fest.date, -7))) / 7) + 1))
    weeks[w - 1].unshift(festivalTask(fest, w))
  }
  for (const items of weeks.slice(0, 3)) {
    while (items.length > size) {
      let i = items.length - 1
      while (KEEP.has(items[i].tool)) i--
      items.splice(i, 1)
    }
  }
  return { weeks, festival: fest?.id ?? null }
}

const campaignsOn = () => hasTier('growth')
const currentCamp = () => S.campaigns.filter((c) => c.start <= today()).sort((a, b) => b.start.localeCompare(a.start))[0]
const current = () => {
  const c = currentCamp()
  return c && endOf(c) >= today() ? c : null
}
const upcoming = () => S.campaigns.filter((c) => c.start > today()).sort((a, b) => a.start.localeCompare(b.start))[0] ?? null

function createCamp(goal: string, start = monday()) {
  const { weeks, festival } = buildWeeks(goal, start)
  const c: Camp = { id: id(), start, goal, festival, weeks, orders_inr: null, reviewed_at: null }
  S.campaigns.push(c)
  return c
}

function changeGoal(c: Camp, goal: string) {
  Object.assign(c, buildWeeks(goal, c.start), { goal })
  return c
}

function derivedDone(c: Camp, item: any, weekStart: string) {
  if (item.tool === 'numbers') return !!S.results[weekStart]
  if (item.action === 'mark-worked') return S.content.some((p) => p.worked && localDate(new Date(p.created_at)) >= c.start)
  if (item.action === 'month-review') return !!c.reviewed_at
  return false
}

function campRow(c: Camp) {
  const t = today()
  const weeks = c.weeks.map((items, i) => {
    const ws = addDays(c.start, 7 * i)
    return { number: i + 1, start: ws, end: addDays(ws, 6), items: items.map((it) => ({ ...it, done: it.done || derivedDone(c, it, ws) })) }
  })
  const flat = weeks.flatMap((w) => w.items)
  const f = C.festivals.find((x: any) => x.id === c.festival)
  return {
    id: c.id, goal: c.goal, start: c.start, end: endOf(c),
    week_now: c.start <= t && t <= endOf(c) ? Math.floor(daysBetween(dateOf(c.start), dateOf(t)) / 7) + 1 : 0,
    festival: f ? { id: f.id, name: f.name, date: f.date, days: daysBetween(dateOf(t), dateOf(f.date)) } : null,
    weeks, done_count: flat.filter((i) => i.done).length, total: flat.length, reviewed: !!c.reviewed_at,
  }
}

function nextFestival() {
  const t = today()
  const f = C.festivals.find((x: any) => x.date >= addDays(t, 4) && x.date <= addDays(t, 30))
  return f ? { id: f.id, name: f.name, date: f.date, days: daysBetween(dateOf(t), dateOf(f.date)), topic: f.offer_topic } : null
}

function campaignPayload() {
  const t = today()
  const festivals = C.festivals.filter((f: any) => f.date >= t && f.date <= addDays(t, 120))
    .map((f: any) => ({ id: f.id, name: f.name, date: f.date, days: daysBetween(dateOf(t), dateOf(f.date)), topic: f.offer_topic }))
  const base = { available: campaignsOn(), level: level(), festival: nextFestival(), festivals }
  if (!base.available) return { ...base, current: null, next: null, last: null }
  const cur = current()
  const nxt = upcoming()
  const last = cur ? null : currentCamp()
  return {
    ...base, current: cur ? campRow(cur) : null, next: nxt ? campRow(nxt) : null,
    last: last ? { id: last.id, goal: last.goal, start: last.start, end: endOf(last), reviewed: !!last.reviewed_at } : null,
  }
}

function homeCampaign() {
  if (!campaignsOn()) return null
  const cur = current()
  if (!cur) return { planned: false, festival: nextFestival() }
  const r = campRow(cur)
  const flat = r.weeks.flatMap((w) => w.items)
  const nxt = r.weeks.filter((w) => w.number >= r.week_now).flatMap((w) => w.items).find((i) => !i.done) ?? flat.find((i) => !i.done) ?? null
  return { planned: true, goal: r.goal, week_now: r.week_now, done: r.done_count, total: r.total, next: nxt, festival: r.festival, end: r.end }
}

function requireCampaigns() {
  requirePlan()
  if (!campaignsOn()) err(402, 'plan_required', 'Monthly campaigns are part of the Growth plan.', { min_tier: 'growth' })
}

on('campaign', (m, b) => {
  if (m === 'GET') {
    requirePlan()
    return campaignPayload()
  }
  requireCampaigns()
  if (!GOALS.includes(b.goal)) err(400, 'bad_goal', 'Please pick a goal.')
  const cur = current()
  if (!cur) {
    createCamp(b.goal)
    track('campaign_planned')
  } else if (campRow(cur).done_count === 0) changeGoal(cur, b.goal)
  else err(409, 'campaign_started', 'This campaign has started. Choose a new goal for next month.')
  return campaignPayload()
})

on('campaign/done', (_m, b) => {
  requireCampaigns()
  const cur = current()
  if (!cur) err(409, 'no_campaign', "Plan this month's campaign first.")
  const item = cur.weeks.flat().find((i) => i.key === b.key)
  if (!item) err(404, 'not_found', 'This task is not in this campaign.')
  item.done = b.done ?? true
  if (item.done) track('campaign_task_done')
  return campaignPayload()
})

const sumNumbers = (rows: Numbers[]) => (rows.length
  ? { enquiries: rows.reduce((a, r) => a + (r.enquiries ?? 0), 0), sales: rows.reduce((a, r) => a + (r.sales ?? 0), 0), repeat_customers: rows.reduce((a, r) => a + (r.repeat_customers ?? 0), 0) }
  : null)
const resultsIn = (c: Camp) => Object.entries(S.results).filter(([wk]) => wk >= c.start && wk <= endOf(c)).sort().map(([, v]) => v)

function insight(posts: State['content'], now: any, before: any, weeksReported: number) {
  const worked = posts.filter((p) => p.worked)
  if (worked.length) {
    const counts: Record<string, number> = {}
    worked.forEach((p) => { counts[p.kind] = (counts[p.kind] ?? 0) + 1 })
    const kind = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
    return { key: 'worked', kind, label: worked[0].label || worked[0].text.split('\n')[0].slice(0, 40), n: worked.length }
  }
  if (!now) return { key: 'add_numbers' }
  if (now.enquiries && now.sales / now.enquiries < 0.3) return { key: 'follow_up', asked: now.enquiries, bought: now.sales }
  if (before && now.enquiries > before.enquiries) return { key: 'enquiries_up', from: before.enquiries, to: now.enquiries }
  if (now.enquiries < 5 * Math.max(1, weeksReported)) return { key: 'be_seen' }
  return { key: 'keep_going' }
}

function reviewPayload(c: Camp) {
  const prev = S.campaigns.filter((x) => x.start < c.start).sort((a, b) => b.start.localeCompare(a.start))[0]
  const rows = resultsIn(c)
  const nowT = sumNumbers(rows)
  const before = prev ? sumNumbers(resultsIn(prev)) : null
  const then = S.scores.find((s) => localDate(new Date(s.created_at)) < c.start) ?? S.scores.at(-1)
  const posts = S.content.filter((p) => { const d = localDate(new Date(p.created_at)); return d >= c.start && d <= endOf(c) })
    .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 30)
  const r = campRow(c)
  const nxt = upcoming()
  return {
    campaign: { id: r.id, goal: r.goal, start: r.start, end: r.end, week_now: r.week_now, done_count: r.done_count, total: r.total, reviewed: r.reviewed, festival: r.festival },
    weeks: [0, 1, 2, 3].map((n) => ({ number: n + 1, start: addDays(c.start, 7 * n), numbers: S.results[addDays(c.start, 7 * n)] ?? null })),
    totals: nowT, prev_totals: before, orders_inr: c.orders_inr, prev_orders_inr: prev?.orders_inr ?? null,
    score: S.scores[0] && then ? { now: S.scores[0].overall, before: then.overall } : null,
    posts: posts.map((p) => ({ id: p.id, kind: p.kind, label: p.label, text: p.text, worked: !!p.worked, done: p.done })),
    insight: insight(posts, nowT, before, rows.length),
    next: nxt ? campRow(nxt) : null,
  }
}

on('campaign/review', (m, b) => {
  requireCampaigns()
  const c = current() ?? currentCamp()
  if (!c) err(409, 'no_campaign', "Plan this month's campaign first.")
  if (m === 'POST') {
    if ('orders_inr' in b) c.orders_inr = b.orders_inr === '' || b.orders_inr == null ? null : Math.max(0, Math.min(Number(b.orders_inr) || 0, 100_000_000))
    for (const [pk, w] of Object.entries(b.worked ?? {})) {
      const p = S.content.find((x) => x.id === Number(pk))
      if (p) p.worked = !!w
    }
    if (b.reviewed && !c.reviewed_at) {
      c.reviewed_at = iso()
      track('campaign_reviewed')
    }
  }
  return reviewPayload(c)
})

on('campaign/next', (_m, b) => {
  requireCampaigns()
  if (!GOALS.includes(b.goal)) err(400, 'bad_goal', 'Please pick a goal.')
  const cur = current()
  const start = cur ? addDays(endOf(cur), 1) : monday()
  let c = S.campaigns.find((x) => x.start === start)
  if (c) { if (campRow(c).done_count === 0) changeGoal(c, b.goal) } else c = createCamp(b.goal, start)
  track('campaign_next_planned')
  return { ...campaignPayload(), planned: campRow(c) }
})

// Poster words and festival packs: the backend's template answers (the live product writes them with AI).
function fillProduct(product: string, t: string) {
  const p = (product || productTopic('orders') || 'new collection').trim()
  const names = `${S.biz.fields.products},${S.biz.fields.best_sellers},${S.biz.fields.slow_movers}`.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
  const typed = product && !names.includes(product.trim().toLowerCase())
  if (typed) return t.replaceAll('{p}', p)
  const cap = p.charAt(0).toUpperCase() + p.slice(1)
  return t.replace(/(^|[.!?]\s+|\n)\{p\}/g, `$1${cap}`).replaceAll('{p}', p.charAt(0).toLowerCase() + p.slice(1))
}

function useGenerate() {
  requirePlan()
  const q = quota('generate')
  if (q.left <= 0) err(429, 'limit_reached', "You have used today's AI drafts. They reset at midnight.", { quota: q })
  S.usage.push({ feature: 'generate', at: iso() })
  track('ai_generate')
}

on('ai/posters', (_m, b) => {
  useGenerate()
  const l = b.language || lang()
  const product = String(b.product ?? '').trim().slice(0, 80)
  const offer = String(b.offer ?? '').trim().slice(0, 60) || C.mock.no_offer[l] || C.mock.no_offer.en
  const rows: [string, string, string][] = C.mock.posters[l] ?? C.mock.posters.en
  return { posters: rows.map(([headline, cta, cap]) => ({ headline, cta, caption: fillProduct(product, cap).replaceAll('{o}', offer) })), quota: quota('generate') }
})

on('ai/pack', (_m, b) => {
  const f = C.festivals.find((x: any) => x.id === Number(b.festival))
  if (!f) err(404, 'not_found', 'Festival not found.')
  useGenerate()
  const l = b.language || lang()
  const product = String(b.product ?? '').trim().slice(0, 80)
  const offer = String(b.offer ?? '').trim().slice(0, 60) || C.mock.pack_no_offer[l] || C.mock.pack_no_offer.en
  const name = f.name[l] || f.name.en
  const rows: [string, string, string][] = C.mock.pack[l] ?? C.mock.pack.en
  const fill = (t: string) => fillProduct(product, t).replaceAll('{f}', name).replaceAll('{o}', offer)
  return { items: rows.map(([label, text, photo]) => ({ label, text: fill(text), photo: fill(photo) })), quota: quota('generate') }
})

// One product photo -> a week of marketing. The demo cannot see the photo: it uses the template answers.
on('ai/photo', (_m, b) => {
  requirePlan()
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(String(b.image ?? ''))) err(400, 'bad_photo', 'Please choose a JPG, PNG or WEBP photo.')
  const q = quota('generate')
  if (q.left <= 0) err(429, 'limit_reached', "You have used today's AI drafts. They reset at midnight.", { quota: q })
  const items = generateItems('photo', String(b.note ?? '').trim().slice(0, 120), b.language || lang())
  S.usage.push({ feature: 'generate', at: iso() })
  track('ai_generate')
  return { items, quota: quota('generate') }
})

on('content', (m, b) => {
  requirePlan()
  if (m === 'POST') {
    const kind = b.kind || 'posts'
    if (!KINDS.includes(kind)) err(400, 'bad_kind', 'Unknown content type.')
    const start = startOfDay(now())
    const day = b.planned_for ? validDay(b.planned_for) : null
    const created = (b.items ?? []).slice(0, 10).map((it: any, i: number) => String(it.text ?? '').trim() ? {
      id: id(), kind, label: String(it.label ?? '').slice(0, 60), text: String(it.text).trim().slice(0, 4000), source: String(b.source || 'studio').slice(0, 60),
      planned_for: day ?? (['posts', 'caption'].includes(kind) ? localDate(new Date(start.getTime() + i * 2 * DAY)) : null), done: false, created_at: iso(),
    } : null).filter(Boolean)
    S.content.push(...created)
    track('content_saved')
    return { items: created }
  }
  const items = [...S.content].sort((a, c) => Number(a.done) - Number(c.done) || (a.planned_for ?? '9').localeCompare(c.planned_for ?? '9') || c.created_at.localeCompare(a.created_at))
  return { items: items.slice(0, 100) }
})

on('content/(\\d+)', (m, b, _q, [idS]) => {
  requirePlan()
  const item = S.content.find((c) => c.id === Number(idS))
  if (!item) err(404, 'not_found', 'Not found.')
  if (m === 'DELETE') {
    S.content = S.content.filter((c) => c !== item)
    return { deleted: true }
  }
  if ('done' in b) item.done = !!b.done
  if ('text' in b) item.text = String(b.text).slice(0, 4000)
  if ('planned_for' in b) item.planned_for = b.planned_for ? validDay(b.planned_for) : null
  return item
})

/** A YYYY-MM-DD date from the app (apps/learning/calendar.py parse_day). */
function validDay(v: unknown): string {
  const s = String(v ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(dateOf(s).getTime())) err(400, 'bad_date', 'Pick a valid date.')
  return s
}

// Ready every morning (apps/learning/ready.py): today's post, Status and customer message.
const readyLang = (): Lang => (S.user?.language === 'ta' || S.user?.language === 'hi' ? S.user.language : 'en')
const listOf = (s?: string) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean)
function readyPool(theme: string) {
  const f = S.biz.fields
  const best = listOf(f.best_sellers)
  const main = listOf(f.products)
  const slow = listOf(f.slow_movers)
  const pool = theme === 'weekend' ? [...slow, ...main, ...best] : theme === 'best' || theme === 'festival' ? [...best, ...main, ...slow] : [...main, ...best, ...slow]
  return [...new Set(pool)]
}
function readyPlan(day: string) {
  const fest = C.festivals.find((f: any) => f.date >= day && f.date <= addDays(day, FESTIVAL_DAYS)) ?? null
  const theme: string = fest ? 'festival' : WEEK[(dateOf(day).getDay() + 6) % 7]
  const pool = readyPool(theme)
  const week = Math.floor(dateOf(day).getTime() / DAY / 7)
  return { theme, product: pool.length ? pool[week % pool.length] : ANY_PRODUCT[readyLang()], fest }
}
function readyWords(theme: string, product: string, fest: any, lang: Lang) {
  const w = (READY_WORDS as any)[lang][theme]
  const fname = fest ? (fest.name[lang] || fest.name.en) : ''
  // "Sarees" reads better mid-sentence as "sarees" in English (ready.in_sentence).
  const p = lang === 'en' && /^[A-Z][^A-Z]*$/.test(product) ? product[0].toLowerCase() + product.slice(1) : product
  const fill = (s: string) => s.replaceAll('{p}', p).replaceAll('{f}', fname)
  return { headline: fill(w.headline).slice(0, 40), cta: fill(w.cta).slice(0, 40), caption: fill(w.caption), status: fill(w.status), message: fill(w.message), tip: w.tip }
}
function readyPack(): [string, ReadyPackS] {
  requirePlan()
  const day = localDate(now())
  S.ready ??= {}
  const lang = readyLang()
  const old = S.ready[day]
  if (old && (old.language === lang || old.shared.length)) return [day, old]
  const plan = old ? { theme: old.theme, product: old.product, fest: C.festivals.find((f: any) => f.id === old.festival) ?? null } : readyPlan(day)
  const p: ReadyPackS = {
    language: lang, theme: plan.theme, product: plan.product, festival: plan.fest?.id ?? null,
    words: readyWords(plan.theme, plan.product, plan.fest, lang), shared: old?.shared ?? [], rewrites: old?.rewrites ?? 0,
  }
  S.ready[day] = p
  save()
  return [day, p]
}
function readyStreak(day: string) {
  const has = (d: string) => !!S.ready?.[d]?.shared.length
  let d = has(day) ? day : addDays(day, -1)
  let n = 0
  while (has(d)) {
    n += 1
    d = addDays(d, -1)
  }
  return n
}
function readyPayload(day: string, p: ReadyPackS) {
  const fest = C.festivals.find((f: any) => f.id === p.festival) ?? null
  const names = (THEME_NAME as any)[p.theme]
  const theme_name = Object.fromEntries((['en', 'ta', 'hi'] as Lang[]).map((l) => [l, String(names[l]).replace('{f}', fest ? (fest.name[l] || fest.name.en) : '').trim()]))
  const f = S.biz.fields
  return {
    date: day, theme: p.theme, theme_name, layout: (LAYOUT as any)[p.theme], product: p.product,
    festival: fest ? { id: fest.id, name: fest.name, date: fest.date } : null, language: p.language, ...p.words,
    shared: p.shared, again_left: Math.max(0, REWRITES - p.rewrites), streak: readyStreak(day),
    has_products: !!(f.products || f.best_sellers || f.slow_movers),
  }
}
on('ready', () => {
  const [day, p] = readyPack()
  return readyPayload(day, p)
})
on('ready/again', () => {
  const [day, p] = readyPack()
  if (p.rewrites >= REWRITES) err(429, 'limit_reached', "You have written today's post again a few times. Tomorrow's will be ready in the morning.")
  const pool = [...new Set([...listOf(S.biz.fields.best_sellers), ...listOf(S.biz.fields.products), ...listOf(S.biz.fields.slow_movers)])]
  const product = pool.length > 1 && pool.includes(p.product) ? pool[(pool.indexOf(p.product) + 1) % pool.length] : p.product
  const fest = C.festivals.find((f: any) => f.id === p.festival) ?? null
  Object.assign(p, { product, language: readyLang(), rewrites: p.rewrites + 1, words: readyWords(p.theme, product, fest, readyLang()) })
  save()
  return readyPayload(day, p)
})
on('ready/shared', (_m, b) => {
  const [day, p] = readyPack()
  const item = String(b.item)
  if (!['post', 'status', 'message'].includes(item)) err(400, 'bad_item', 'Unknown item.')
  if (!p.shared.includes(item)) {
    p.shared = [...p.shared, item]
    track('ready_shared')
    save()
  }
  return readyPayload(day, p)
})

// Content calendar: one week with plan tasks, scheduled posts and festivals (apps/learning/calendar.py).
on('calendar', (_m, _b, q) => {
  requirePlan()
  const thisWeek = monday()
  const start = q.get('start') ? monday(dateOf(validDay(q.get('start')))) : thisWeek
  const end = addDays(start, 6)
  let items: any[] = []
  if (start === thisWeek) items = weekPlanPayload().items
  else items = S.weekPlans?.[start]?.items ?? []
  const row = (c: any) => c
  return {
    start, end, today: localDate(now()), this_week: thisWeek, plan_soon: start > thisWeek,
    days: [0, 1, 2, 3, 4, 5, 6].map((n) => {
      const date = addDays(start, n)
      return {
        date, weekday: n, plan: items.filter((i) => i.weekday === n),
        posts: S.content.filter((c) => c.planned_for === date).map(row),
        festivals: C.festivals.filter((f: any) => f.date === date).map((f: any) => ({ id: f.id, date: f.date, name: f.name })),
      }
    }),
    unscheduled: S.content.filter((c) => !c.planned_for && !c.done).sort((a, c) => c.created_at.localeCompare(a.created_at)).slice(0, 50).map(row),
  }
})

// --- Plans, switches, Business Packs and image credits (same rules as apps/billing/views.py) ---

/** A switch becomes the running plan once its start date has come. */
function rollSubs() {
  if (S.nextSub && S.nextSub.starts_at && new Date(S.nextSub.starts_at) <= now()) {
    S.sub = { ...S.nextSub }
    S.nextSub = null
  }
}
const livePlan = () => {
  rollSubs()
  return S.sub && S.sub.status === 'active' ? S.sub : null
}
const planOf = (code: string) => C.plans.find((p: any) => p.code === code)

function firstSuccess() {
  if (S.run?.completed_at) return true
  return S.campaigns.some((c) => !!c.reviewed_at || campRow(c).done_count >= 4)
}

function plansFor() {
  const live = livePlan()
  if (S.nextSub) return []
  let plans = C.plans.filter((p: any) => p.kind === 'access')
  const boughtChallenge = S.ents.some((e) => e.tier === 'sprint' && planOf(e.plan)?.billing === 'once')
  if (live || boughtChallenge || hasTier('growth')) plans = plans.filter((p: any) => p.billing !== 'once')
  // The demo runs with the launch offer on: a tier's launch price replaces its normal monthly plan.
  const cheap = new Set(plans.filter((p: any) => p.launch_price).map((p: any) => p.tier))
  plans = plans.filter((p: any) => !(p.billing === 'monthly' && !p.launch_price && cheap.has(p.tier) && p.code !== live?.plan))
  if (!(firstSuccess() || (live && planOf(live.plan).billing === 'yearly'))) plans = plans.filter((p: any) => !p.after_success)
  if (live) {
    const cur = planOf(live.plan)
    plans = plans.filter((p: any) => p.tier !== cur.tier || p.billing !== cur.billing)
  }
  return plans
}

function extrasFor() {
  if (!hasTier('sprint')) return []
  return C.plans.filter((p: any) => (p.kind === 'credits' && hasTier('growth')) || (p.kind === 'pack' && packState(p.code) === 'buy'))
}

on('plans', () => {
  requireUser()
  const all = C.packs.filter((p: any) => !p.coming_soon)
  const facts = (t: Tier) => ({
    lessons: C.lessons.filter((l: any) => TIER_RANK[l.min_tier as Tier] <= TIER_RANK[t]).length, lessons_total: C.lessons.length,
    challenge: true, weekly_tasks: TIER_RANK[t] >= TIER_RANK.growth ? C.days.filter((d: any) => d.week >= 2).length : 0,
    coach_per_day: C.limits.coach[t], helpers_per_day: C.limits.generate[t], images_per_month: C.images.allowance[t] ?? 0,
    packs_included: t === 'pro' ? all.length : all.filter((p: any) => p.included_in && TIER_RANK[p.included_in as Tier] <= TIER_RANK[t]).length,
  })
  track('paywall_viewed')
  const live = livePlan()
  return {
    plans: plansFor(), name: S.user!.name.split(' ')[0], score: S.scores[0]?.overall ?? null, growth: revenueGrowth(), tier: tier(), mode: 'mock',
    refund_days: C.refund_days, tiers: { sprint: facts('sprint'), growth: facts('growth'), pro: facts('pro') },
    current: live ? { code: live.plan, name: planOf(live.plan).name, renews_at: live.current_end, cancel_at_period_end: live.cancel_at_period_end } : null,
    scheduled: S.nextSub ? { code: S.nextSub.plan, name: planOf(S.nextSub.plan).name, starts_at: S.nextSub.starts_at } : null,
    launch: true,
  }
})

on('checkout', (_m, b) => {
  requireUser()
  const plan = [...plansFor(), ...extrasFor()].find((p: any) => p.code === b.plan)
  if (!plan) err(400, 'plan_unavailable', 'This plan is not available.')
  const recurring = plan.billing !== 'once'
  const live = livePlan()
  const startsAt = recurring && live?.current_end ? live.current_end : null
  const order: Order = { id: id(), plan: plan.code, amount_inr: plan.price_inr, status: 'created', paid_at: null, refund: null, sub: recurring, next: !!startsAt }
  S.orders.push(order)
  track('checkout_started')
  return { order_id: order.id, mode: 'mock', amount_inr: plan.price_inr, recurring, starts_at: startsAt }
})

on('checkout/verify', (_m, b) => {
  requireUser()
  const order = S.orders.find((o) => o.id === Number(b.order_id))
  if (!order) err(404, 'not_found', 'Order not found.')
  const plan = planOf(order.plan)
  let startsAt: string | null = null
  if (order.status !== 'paid') {
    order.status = 'paid'
    order.paid_at = iso()
    if (plan.kind === 'pack') {
      if (!S.packsOwned.includes(plan.code)) S.packsOwned.push(plan.code)
    } else if (plan.kind === 'credits') {
      S.credits += plan.images
    } else {
      const live = livePlan()
      const start = order.next && live?.current_end ? new Date(live.current_end) : now()
      const ends = new Date(start.getTime() + plan.duration_days * DAY)
      S.ents.push({ plan: plan.code, tier: plan.tier, starts_at: iso(start), ends_at: iso(ends), revoked: false, order_id: order.id })
      const sub: Sub = { plan: plan.code, status: 'active', current_end: iso(ends), cancel_at_period_end: false, starts_at: order.next ? iso(start) : null }
      if (order.next && live) {
        // A switch: the running plan stops renewing; the new one starts when it ends.
        live.cancel_at_period_end = true
        S.nextSub = sub
        startsAt = sub.starts_at ?? null
      } else if (order.sub) S.sub = sub
    }
    track('payment_success')
  }
  return { paid: true, tier: tier(), plan: order.plan, kind: plan.kind, starts_at: startsAt }
})

on('billing/subscription/cancel', () => {
  requireUser()
  const sub = livePlan()
  if (!sub) err(404, 'no_subscription', "You don't have a plan that renews.")
  sub.cancel_at_period_end = true
  S.nextSub = null // cancelling also drops a switch that has not started
  return { subscription: subRow(sub) }
})

function subRow(sub: Sub | null) {
  if (!sub) return null
  const plan = planOf(sub.plan)
  return {
    plan: plan.name, code: plan.code, billing: plan.billing, price_inr: plan.price_inr, tier: plan.tier, status: sub.status,
    current_end: sub.current_end, cancel_at_period_end: sub.cancel_at_period_end, starts_at: sub.starts_at ?? null,
  }
}

on('checkout/failed', () => ({ ok: true }))

on('billing', () => {
  requireUser()
  const ent = activeEnt()
  const planName = (code: string) => planOf(code)?.name
  return {
    tier: tier(),
    current: ent ? { plan: planName(ent.plan), tier: ent.tier, ends_at: ent.ends_at } : null,
    orders: S.orders.filter((o) => o.status !== 'created').reverse().map((o) => ({
      id: o.id, plan: planName(o.plan), amount_inr: o.amount_inr, status: o.status, paid_at: o.paid_at, refund_status: o.refund?.status ?? null,
      refund_eligible: o.status === 'paid' && !!o.paid_at && daysBetween(new Date(o.paid_at), now()) < C.refund_days && !o.refund,
    })),
    refund_days: C.refund_days,
    subscription: subRow(livePlan()),
    scheduled: subRow(S.nextSub),
  }
})

function homeUpsell() {
  const live = livePlan()
  if (!live || planOf(live.plan).billing !== 'monthly' || S.nextSub || !firstSuccess()) return null
  const cur = planOf(live.plan)
  const yearly = plansFor().find((p: any) => p.billing === 'yearly' && p.tier === cur.tier)
  return yearly ? { code: yearly.code, price_inr: yearly.price_inr, per_month_inr: yearly.per_month_inr, save_inr: Math.max(0, cur.price_inr * 12 - yearly.price_inr) } : null
}

// --- Business Packs (apps/learning/packs.py) ---

function packState(code: string) {
  const pack = C.packs.find((p: any) => p.code === code)
  if (!pack || pack.coming_soon) return 'soon'
  if ((pack.included_in && hasTier(pack.included_in)) || hasTier('pro')) return 'included'
  return S.packsOwned.includes(code) ? 'owned' : 'buy'
}

function packTasks(pack: any) {
  if (!pack.festivals) return pack.tasks
  const t = today()
  const fest = C.festivals.filter((f: any) => f.date >= t && f.date <= addDays(t, 120)).map((f: any) => {
    const n = f.name
    const d = shortDate(f.date)
    return {
      id: `festival-${f.id}`, tool: 'pack', ai_kind: 'offer', festival: f.id, topic: f.offer_topic, message: null,
      title: { en: `${n.en} campaign pack`, ta: `${n.ta} campaign pack`, hi: `${n.hi} campaign pack` },
      why: { en: `${n.en} is on ${d.en}. Make it a week or two before.`, ta: `${n.ta} ${d.ta} அன்று. ஒன்று அல்லது இரண்டு வாரம் முன்பே தயார் செய்யுங்கள்.`, hi: `${n.hi} ${d.hi} को है। एक-दो हफ्ते पहले बना लें।` },
    }
  })
  return [...fest, ...pack.tasks]
}

function packRow(pack: any, detail = false) {
  const state = packState(pack.code)
  const tasks = packTasks(pack)
  const row: any = {
    code: pack.code, icon: pack.icon, name: pack.name, summary: pack.summary, price_inr: planOf(pack.code)?.price_inr ?? null,
    state, included_in: pack.included_in, tasks_count: tasks.length,
  }
  if (detail) {
    const done = new Set(S.packDone[pack.code] ?? [])
    const unlocked = state === 'included' || state === 'owned'
    row.tasks = tasks.map((t: any) => (unlocked ? { ...t, done: done.has(t.id) } : { id: t.id, title: t.title, tool: t.tool }))
    row.done_count = tasks.filter((t: any) => done.has(t.id)).length
  }
  return row
}

const packBy = (code: string) => {
  requirePlan()
  const pack = C.packs.find((p: any) => p.code === code)
  if (!pack) err(404, 'not_found', 'Pack not found.')
  return pack
}

on('packs', () => {
  requirePlan()
  return { packs: C.packs.map((p: any) => packRow(p)) }
})

on('packs/([a-z0-9_-]+)', (_m, _b, _q, [code]) => packRow(packBy(code), true))

on('packs/([a-z0-9_-]+)/done', (_m, b, _q, [code]) => {
  const pack = packBy(code)
  if (!['included', 'owned'].includes(packState(code))) err(402, 'pack_locked', 'Get this pack to use it.')
  const task = String(b.task ?? '')
  if (!packTasks(pack).some((t: any) => t.id === task)) err(404, 'not_found', 'This task is not in the pack.')
  const done = new Set(S.packDone[code] ?? [])
  if (b.done ?? true) done.add(task)
  else done.delete(task)
  S.packDone[code] = [...done].sort()
  return packRow(pack, true)
})

// --- Weekly Missions (apps/learning/missions.py) ---

function fillMission(text: string, lang: string) {
  const F = C.mission_fill
  for (const [key, field] of Object.entries(F.fields as Record<string, string>)) {
    const tag = `[${key}]`
    if (!text.includes(tag)) continue
    let value = (S.biz.fields[field] || '').trim()
    if (F.first_only.includes(key)) value = value.split(',')[0].trim() || (S.biz.fields.products || '').split(',')[0].trim()
    text = text.split(tag).join(value || F.fallback[key][lang])
  }
  return text
}
const fillTr = (t: Tr) => Object.fromEntries(Object.entries(t).map(([l, v]) => [l, fillMission(v as string, l)])) as Tr

const missionSteps = (m: any) => m.steps.filter((s: any) => !s.level || s.level === level())

function missionDerived(step: any, prog: State['missions'][number] | undefined) {
  const since = prog ? localDate(new Date(prog.started_at)) : today()
  if (step.tool === 'numbers') return Object.keys(S.results).some((w) => w >= monday(dateOf(since)))
  if (step.tool === 'campaign') return !!(current() || upcoming())
  if (step.tool === 'review') return S.campaigns.some((c) => c.reviewed_at && localDate(new Date(c.reviewed_at)) >= since)
  return false
}

function missionStates(m: any) {
  const prog = S.missions[m.number]
  return missionSteps(m).map((s: any) => ({ s, done: !!prog?.done.includes(s.id) || missionDerived(s, prog), skipped: !!prog?.skipped.includes(s.id) }))
}
const missionComplete = (states: any[]) => states.length > 0 && states.every((x) => x.done || x.skipped)

function syncMission(m: any) {
  const prog = S.missions[m.number]
  if (!prog || prog.completed_at || !missionComplete(missionStates(m))) return false
  prog.completed_at = iso()
  track('mission_completed')
  return true
}

function missionRows() {
  const open0 = hasTier('growth')
  let prevDone = true
  return C.missions.map((m: any) => {
    const open = open0 && prevDone
    if (open) syncMission(m)
    const prog = S.missions[m.number]
    const states = open ? missionStates(m) : []
    prevDone = !!prog?.completed_at
    return {
      number: m.number, icon: m.icon, minutes: m.minutes, title: m.title, subtitle: m.subtitle, goal: m.goal, outcome: m.outcome,
      state: prog?.completed_at ? 'done' : open ? 'open' : 'locked',
      steps_total: states.length || missionSteps(m).length, steps_done: states.filter((x: any) => x.done || x.skipped).length,
      asset_titles: m.assets.map((a: any) => a.title),
    }
  })
}

function missionLesson(m: any) {
  const les = m.lesson && C.lessons.find((l: any) => l.slug === m.lesson)
  if (!les) return null
  const [state, day] = lessonAccess(les)
  return { slug: les.slug, title: les.title, minutes: les.minutes, completed: !!S.lessons[les.slug]?.completed_at, lock_day: state === 'day' ? day : null }
}

function missionDetail(n: number) {
  const rows = missionRows()
  const idx = C.missions.findIndex((m: any) => m.number === n)
  if (idx < 0) err(404, 'not_found', 'Mission not found.')
  const m = C.missions[idx]
  const row = rows[idx]
  const base = { ...row, level: level(), available: hasTier('growth'), total: C.missions.length, next: C.missions[idx + 1]?.number ?? null }
  if (row.state === 'locked') return { ...base, steps: [], assets: [], learn: null, lesson: null, needs: null }
  const prog = S.missions[n]
  const t = today()
  const fest = nextFestival()?.id ?? C.festivals.find((f: any) => f.date >= addDays(t, 4) && f.date <= addDays(t, 120))?.id ?? null
  const steps = missionStates(m).map(({ s, done, skipped }: any) => ({
    id: s.id, phase: s.phase, extra: s.level === 'intermediate', tool: s.tool, ai_kind: s.ai_kind, title: fillTr(s.title), why: fillTr(s.why),
    topic: s.topic ? fillTr(s.topic) : null, message: s.message ? fillTr(s.message) : null, have: s.have, festival: s.tool === 'pack' ? fest : null, done, skipped,
  }))
  const assets = m.assets.map((a: any) => ({
    ...a, body: a.body ? fillTr(a.body) : null,
    ...(a.kind === 'festivals'
      ? { festivals: C.festivals.filter((f: any) => f.date >= t && f.date <= addDays(t, 365)).map((f: any) => ({ id: f.id, name: f.name, date: f.date, days: daysBetween(dateOf(t), dateOf(f.date)), topic: f.offer_topic })) }
      : {}),
  }))
  const learned = !!prog?.learned
  const checked = !!prog?.checked
  const needs = level() === 'beginner' && !learned ? 'learn' : level() === 'intermediate' && !checked && steps.some((s: any) => s.have) ? 'check' : null
  return { ...base, learn: m.learn, lesson: missionLesson(m), learned, checked, needs, steps, assets, completed_at: prog?.completed_at ?? null }
}

function homeMission() {
  if (!hasTier('growth') || !C.missions.length) return null
  const rows = missionRows()
  const cur = rows.find((r: any) => r.state === 'open')
  const done = rows.filter((r: any) => r.state === 'done').length
  if (!cur) return { all_done: true, done_count: done, total: rows.length }
  const { number, icon, title, outcome, steps_done, steps_total, minutes } = cur
  return { all_done: false, done_count: done, total: rows.length, number, icon, title, outcome, steps_done, steps_total, minutes }
}

function openMission(n: number) {
  requirePlan()
  if (!hasTier('growth')) err(402, 'plan_required', 'Weekly missions are part of the Growth plan.', { min_tier: 'growth' })
  const idx = C.missions.findIndex((m: any) => m.number === n)
  if (idx < 0) err(404, 'not_found', 'Mission not found.')
  if (missionRows()[idx].state === 'locked') err(409, 'mission_locked', 'Finish the mission before this one first.')
  S.missions[n] ??= { learned: false, checked: false, done: [], skipped: [], started_at: iso(), completed_at: null }
  return [C.missions[idx], S.missions[n]] as const
}

function afterMission(m: any) {
  const just = syncMission(m)
  return { ...missionDetail(m.number), just_completed: just }
}

on('missions', () => {
  requirePlan()
  const rows = missionRows()
  const cur = rows.find((r: any) => r.state === 'open')
  return {
    available: hasTier('growth'), level: level(), missions: rows, current: cur?.number ?? null,
    done_count: rows.filter((r: any) => r.state === 'done').length, total: rows.length,
  }
})

on('missions/(\\d+)', (_m, _b, _q, [n]) => {
  requirePlan()
  return missionDetail(Number(n))
})

on('missions/(\\d+)/learned', (_m, _b, _q, [n]) => {
  const [m, prog] = openMission(Number(n))
  prog.learned = true
  return afterMission(m)
})

on('missions/(\\d+)/check', (_m, b, _q, [n]) => {
  const [m, prog] = openMission(Number(n))
  const canSkip = new Set(missionSteps(m).filter((s: any) => s.have).map((s: any) => s.id))
  prog.skipped = (Array.isArray(b.have) ? b.have.map(String) : []).filter((x: string) => canSkip.has(x)).sort()
  prog.checked = true
  return afterMission(m)
})

on('missions/(\\d+)/done', (_m, b, _q, [n]) => {
  const [m, prog] = openMission(Number(n))
  if (level() === 'beginner' && !prog.learned) err(409, 'learn_first', "Read this week's Learn points first.")
  const step = String(b.step ?? '')
  if (!missionSteps(m).some((s: any) => s.id === step)) err(404, 'not_found', 'This step is not in the mission.')
  const done = new Set(prog.done)
  const skipped = new Set(prog.skipped)
  if (b.done ?? true) {
    done.add(step)
    track('mission_step_done')
  } else {
    done.delete(step)
    skipped.delete(step)
  }
  prog.done = [...done].sort()
  prog.skipped = [...skipped].sort()
  return afterMission(m)
})

// --- The daily plan (apps/learning/path.py + daily.py): the owner's syllabus, one topic a day, 20-40 minutes. ---
// One-a-day unlock is off in the demo.

const D = () => C.daily
const topicByKey = (k: string) => D().topics.find((t: any) => t.key === k)
const BADGES: number[] = C.daily.badges ?? [1, 3, 7, 14, 28, 60]

/** What the owner already has, from the assessment: those set-up topics can be skipped. */
function pathHave() {
  const channels: string[] = S.biz.answers.channels?.values ?? []
  const have = new Set(['instagram', 'google', 'whatsapp'].filter((c) => channels.includes(c)))
  if (['weekly', 'daily'].includes(S.biz.answers.ai?.values?.[0] ?? '')) have.add('ai')
  return have
}

function weakestArea() {
  const a = S.scores[0]?.areas
  if (!a || !Object.keys(a).length) return ''
  return Object.keys(a).reduce((x, y) => (a[y] < a[x] ? y : x))
}

function topicOrder(goal: string, lvl: string) {
  const have = lvl !== 'beginner' ? pathHave() : new Set<string>()
  const interests = new Set<string>(S.biz.answers.interests?.values ?? [])
  const topics = D().topics.filter((t: any) => !t.review)
  const byModule: Record<number, any[]> = {}
  for (const t of topics) {
    if (t.skip_if && have.has(t.skip_if)) continue
    ;(byModule[t.module] ??= []).push(t)
  }
  let order: number[] = D().goal_modules[goal] ?? D().goal_modules.orders
  order = [...order, ...Object.keys(byModule).map(Number).sort((a, b) => a - b).filter((m) => !order.includes(m))]
  const keys: string[] = []
  for (const m of order) {
    const rows = [...(byModule[m] ?? [])].sort((a, b) => (a.interest && interests.has(a.interest) ? 0 : 1) - (b.interest && interests.has(b.interest) ? 0 : 1) || a.order - b.order)
    keys.push(...rows.map((t) => t.key))
  }
  const weak = weakestArea()
  const fix = topics.find((t: any) => weak && t.area === weak && keys.includes(t.key))?.key
  if (fix && keys.indexOf(fix) > 1) {
    keys.splice(keys.indexOf(fix), 1)
    keys.splice(1, 0, fix)
  }
  return keys
}

function withReviews(start: string[], keys: string[]) {
  const review = D().topics.find((t: any) => t.review)?.key
  const every = D().review_every
  const out = [...start]
  for (const k of keys) {
    if (review && out.length % every === every - 1) out.push(review)
    out.push(k)
  }
  if (review && out.length % every === every - 1) out.push(review)
  return out
}

/** The owner's path, built once and kept. Rebuilt when the goal or level changes; started days stay put. */
function userPath(): string[] {
  const goal = S.goal?.key || 'orders'
  const lvl = level()
  const p = S.path
  if (p && p.goal === goal && p.level === lvl && p.topics.length) return p.topics
  const order = topicOrder(goal, lvl)
  if (!p) S.path = { topics: withReviews([], order), goal, level: lvl }
  else {
    const started = Math.max(0, ...Object.entries(S.daily).filter(([, v]) => v.learned_at).map(([k]) => Number(k)))
    const keep = p.topics.slice(0, started)
    S.path = { topics: withReviews(keep, order.filter((k) => !keep.includes(k))), goal, level: lvl }
  }
  return S.path!.topics
}

const tasksFor = (topic: any) => topic.tasks.filter((t: any) => !t.level || level() !== 'beginner').slice(0, D().max_tasks)
const pathTopics = (): [number, any][] => userPath().map((k, i) => [i + 1, topicByKey(k)] as [number, any]).filter(([, t]) => !!t)
const planDays = () => (hasTier('growth') ? pathTopics().length : Math.min(7, pathTopics().length))

function goalOptions() {
  return C.daily.goals
    .filter((g: any) => !(g.key === 'walkins' && C.daily.online_only.includes(S.biz.segment)))
    .map((g: any) => ({ key: g.key, icon: g.icon, title: g.title, sub: fillTr(g.sub), unit: g.unit, target: hasTier('growth') ? g.month : g.week }))
}

function goalPayload() {
  const g = S.goal && C.daily.goals.find((x: any) => x.key === S.goal!.key)
  return g ? { key: S.goal!.key, target: S.goal!.target, icon: g.icon, title: g.title, unit: g.unit } : null
}

const taskKey = (day: number, n: number) => `${day}-${n}`
function taskStage(day: number, n: number) {
  const tp = S.dailyTasks[taskKey(day, n)]
  if (!tp?.made_at) return 'do'
  if (!tp.posted_at) return 'run'
  return 'done'
}

const moduleOf = (t: any) => {
  const m = D().modules.find((x: any) => x.number === t.module)
  return { number: m.number, icon: m.icon, title: m.title }
}

function dailyRows() {
  const paid = hasPlan()
  const days = pathTopics()
  const limit = planDays()
  const out: any[] = []
  for (const [day, topic] of days) {
    const p = S.daily[day]
    const tasks = tasksFor(topic).map((t: any) => {
      const stage = taskStage(day, t.n)
      return { n: t.n, make: t.make, channel: t.channel, ai_kind: t.ai_kind, minutes: t.minutes, stage, done: stage === 'done' }
    })
    const row: any = {
      day, week: Math.floor((day - 1) / 7) + 1, key: topic.key, review: topic.review, module: moduleOf(topic),
      title: fillTr(topic.title), minutes: topic.learn_minutes + tasks.reduce((s: number, t: any) => s + t.minutes, 0),
      tasks, tasks_done: tasks.filter((t: any) => t.done).length, tasks_total: tasks.length, plan_locked: false,
      stage: p?.posted_at ? 'done' : p?.learned_at ? 'tasks' : 'learn',
    }
    const prevDone = day === 1 || out[out.length - 1]?.status === 'done'
    row.status = p?.posted_at ? 'done' : prevDone ? 'open' : 'locked'
    if (row.status !== 'done' && (!paid || day > limit)) {
      row.status = 'locked'
      row.plan_locked = true
    }
    out.push(row)
  }
  const places: Record<number, number> = {}
  for (const r of out) if (!r.review && !(r.module.number in places)) places[r.module.number] = Object.keys(places).length + 1
  for (const r of out) r.module.place = places[r.module.number] ?? r.module.number
  return out
}

/** Days in a row with the day done; one missed day a week is covered by the streak saver. */
function dailyStreak() {
  const dates = new Set(Object.values(S.daily).filter((p) => p.posted_at).map((p) => localDate(new Date(p.posted_at!))))
  const today = startOfDay(now())
  let day = dates.has(localDate(today)) ? today : new Date(today.getTime() - DAY)
  let count = 0
  const saved = new Set<string>()
  const weekOf = (d: Date) => monday(d)
  for (;;) {
    if (dates.has(localDate(day))) count++
    else if (count && !saved.has(weekOf(day)) && dates.has(localDate(new Date(day.getTime() - DAY)))) saved.add(weekOf(day))
    else break
    day = new Date(day.getTime() - DAY)
  }
  return { count, today: dates.has(localDate(today)), saver_used: saved.has(weekOf(today)) }
}

function dailyHabit(rows: any[]) {
  const doneDays = rows.filter((r) => r.status === 'done').length
  const byDay = Object.fromEntries(rows.map((r) => [r.day, r]))
  const kinds = { posts: 0, messages: 0, texts: 0 }
  const since = now().getTime() - 7 * DAY
  let weekTasks = 0
  for (const [k, tp] of Object.entries(S.dailyTasks)) {
    if (!tp.posted_at) continue
    const [day, n] = k.split('-').map(Number)
    const task = byDay[day]?.tasks.find((t: any) => t.n === n)
    if (!task) continue
    if (task.make === 'poster' || task.make === 'video') kinds.posts++
    else if (task.make === 'message' || task.channel === 'whatsapp') kinds.messages++
    else if (task.make === 'text') kinds.texts++
    if (new Date(tp.posted_at).getTime() >= since) weekTasks++
  }
  const weekDays = Object.entries(S.daily).filter(([, p]) => p.posted_at && new Date(p.posted_at).getTime() >= since).map(([d]) => Number(d))
  const results = Object.entries(S.results).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 5).map(([, r]) => r)
  return {
    badges: BADGES.map((b) => ({ days: b, reached: doneDays >= b })),
    proof: { ...kinds, enquiries: results.reduce((s, r) => s + (r.enquiries ?? 0), 0), orders: results.reduce((s, r) => s + (r.sales ?? 0), 0) },
    week: { days: weekDays.length, tasks: weekTasks, minutes: weekDays.reduce((s, d) => s + (byDay[d]?.minutes ?? 0), 0) },
  }
}

function dailySyllabus(rows: any[]) {
  const mods: any[] = []
  for (const r of rows) {
    if (r.review) continue
    let m = mods.find((x) => x.number === r.module.number)
    if (!m) mods.push((m = { ...r.module, topics: [] }))
    m.topics.push({ day: r.day, title: r.title, status: r.status })
  }
  for (const m of mods) {
    m.done = m.topics.filter((t: any) => t.status === 'done').length
    m.total = m.topics.length
  }
  return mods
}

function dailyPayload() {
  requireMember()
  const rows = dailyRows()
  const limit = planDays()
  const first = rows.slice(0, limit)
  return {
    goal: goalPayload(), tier: tier(), growth: hasTier('growth'), level: level(), plan_days: limit, total: rows.length,
    done_count: rows.filter((r) => r.status === 'done').length,
    current: rows.find((r) => r.status === 'open' || r.status === 'tomorrow') ?? null,
    upgrade: first.length > 0 && first.every((r) => r.status === 'done') && !hasTier('growth') && limit < rows.length,
    all_done: rows.length > 0 && rows.every((r) => r.status === 'done'),
    streak: dailyStreak(), habit: dailyHabit(rows), syllabus: dailySyllabus(rows), days: rows, trial: trialState(), paid: hasPlan(),
  }
}

function openDaily(n: number) {
  requirePlan()
  const row = dailyRows().find((r) => r.day === n)
  if (!row) err(404, 'not_found', 'Day not found.')
  if (row.plan_locked) err(402, 'plan_required', 'This day is part of the Growth plan.', { min_tier: 'growth' })
  if (row.status !== 'open' && row.status !== 'done') err(409, 'day_locked', 'Finish the earlier days first.')
  return pathTopics().find(([d]) => d === n)![1]
}

function openTask(n: number, t: number) {
  const topic = openDaily(n)
  const task = tasksFor(topic).find((x: any) => x.n === t)
  if (!task) err(404, 'not_found', 'Task not found.')
  if (!S.daily[n]?.learned_at) err(409, 'learn_first', 'Watch today\'s lesson first.')
  return [topic, task]
}

function taskTemplates(task: any, product = '') {
  const out: any = {}
  for (const f of ['headline', 'cta', 'caption']) {
    const v = product ? Object.fromEntries(Object.entries(task[f]).map(([l, x]) => [l, (x as string).split('[best]').join(product)])) : task[f]
    out[f] = fillTr(v as Tr)
  }
  return out
}

function dailyDetail(n: number) {
  requireMember()
  const rows = dailyRows()
  const idx = rows.findIndex((r) => r.day === n)
  if (idx < 0) err(404, 'not_found', 'Day not found.')
  const topic = pathTopics()[idx][1]
  const nx = rows[idx + 1]
  const p = S.daily[n]
  return {
    ...rows[idx], idea: fillTr(topic.idea),
    points: Object.fromEntries(Object.entries(topic.points).map(([l, xs]) => [l, (xs as string[]).map((x) => fillMission(x, l))])),
    video_url: topic.video_url, learn_minutes: topic.learn_minutes, check: topic.check, check_correct: p?.check_correct ?? null,
    learned: !!p?.learned_at,
    task_list: tasksFor(topic).map((t: any) => {
      const tp = S.dailyTasks[taskKey(n, t.n)]
      return {
        n: t.n, make: t.make, layout: t.layout, channel: t.channel, ai_kind: t.ai_kind, minutes: t.minutes,
        words: taskTemplates(t), stage: taskStage(n, t.n), made: tp?.made_at ? tp.made : null,
      }
    }),
    next: nx ? { day: nx.day, title: nx.title, status: nx.status, plan_locked: nx.plan_locked } : null,
    plan_days: planDays(), total: rows.length, streak: dailyStreak(), shop: (S.biz.fields.shop_name || '').trim(),
  }
}

/** The assessment's goal answer becomes the plan goal, sized for the plan length. */
function goalFromAnswer(key: string) {
  const g = C.daily.goals.find((x: any) => x.key === key)
  if (!g || S.goal?.key === key) return
  S.goal = { key, target: hasTier('growth') ? g.month : g.week }
}

/** The first 7 days of the owner's own path (the free trial week). */
const firstWeek = () => pathTopics().slice(0, 7).map(([day, t]) => ({ day, title: fillTr(t.title) }))

on('daily', () => dailyPayload())
on('daily/goals', () => {
  requireMember()
  return { goals: goalOptions(), goal: goalPayload(), plan_days: planDays() }
})
on('daily/goal', (_m, b) => {
  requireMember()
  const opt = goalOptions().find((g: any) => g.key === b.key)
  if (!opt) err(400, 'bad_goal', 'Pick one of the goals.')
  const target = Number.parseInt(b.target, 10)
  S.goal = { key: opt.key, target: Math.max(1, Math.min(Number.isNaN(target) ? opt.target : target, 100000)) }
  S.reminder ??= { enabled: true, time: '09:00', evening: true }
  track('goal_set')
  return dailyPayload()
})
// --- Grow mode: the weekly plan (apps/learning/weekly_plan.py) ---
const WP_KINDS: Record<string, { tool: string; link: string; minutes: number; area: string }> = {
  offer: { tool: 'write', link: '/app/marketing?kind=offer', minutes: 10, area: 'conversion' },
  poster: { tool: 'posters', link: '/app/studio/posters?from=plan', minutes: 10, area: 'discovery' },
  reel: { tool: 'video', link: '/app/studio/video?from=plan', minutes: 15, area: 'discovery' },
  posts: { tool: 'write', link: '/app/studio?kind=posts', minutes: 10, area: 'consistency' },
  followup: { tool: 'write', link: '/app/marketing?kind=followup', minutes: 10, area: 'conversion' },
  replies: { tool: 'write', link: '/app/marketing?kind=replies', minutes: 10, area: 'conversion' },
  oldcust: { tool: 'write', link: '/app/marketing?kind=offer', minutes: 10, area: 'reactivation' },
  reviews: { tool: 'write', link: '/app/marketing?kind=complaint', minutes: 10, area: 'engagement' },
  numbers: { tool: 'numbers', link: '/app/marketing#numbers', minutes: 2, area: '' },
  campaign: { tool: 'campaign', link: '/app/campaign', minutes: 15, area: 'consistency' },
  checkin: { tool: 'checkin', link: '/app/checkin', minutes: 3, area: '' },
}
const WP_WEEK: Record<string, [number, string][]> = {
  growth: [[0, 'offer'], [1, 'poster'], [3, 'followup'], [4, 'oldcust'], [6, 'numbers']],
  pro: [[0, 'offer'], [1, 'poster'], [2, 'reel'], [3, 'followup'], [4, 'oldcust'], [5, 'reviews'], [6, 'numbers']],
}

function buildWeek(week: string) {
  const lvl = tier() === 'pro' ? 'pro' : 'growth'
  const rows: Record<number, string> = Object.fromEntries(WP_WEEK[lvl])
  const reasons: Record<number, string> = {}
  const last = S.results[addDays(week, -7)]
  if (last && last.enquiries != null) {
    if (last.enquiries < 10) {
      if (lvl === 'growth') { rows[4] = 'posts'; reasons[4] = 'few_enquiries' } else { reasons[2] = 'few_enquiries'; rows[5] = 'posts'; reasons[5] = 'few_enquiries' }
    } else if ((last.sales ?? 0) / Math.max(1, last.enquiries) < 0.25) {
      reasons[3] = 'low_conversion'
      if (lvl === 'pro') { rows[5] = 'replies'; reasons[5] = 'low_conversion' }
    }
  }
  const snap = S.scores[0]
  const weak = snap ? Object.keys(snap.areas).sort((a, b) => snap.areas[a] - snap.areas[b])[0] : null
  if (weak === 'engagement' && !Object.values(rows).includes('reviews') && !(4 in reasons)) { rows[4] = 'reviews'; reasons[4] = 'weakest' }
  else if (weak === 'reactivation' && !(4 in reasons)) { rows[4] = 'oldcust'; reasons[4] = 'weakest' }
  else if (weak === 'conversion' || weak === 'discovery') { const d = weak === 'conversion' ? 3 : 1; reasons[d] ??= 'weakest' }
  const items: any[] = Object.entries(rows).map(([wd, kind]) => ({ weekday: Number(wd), kind, reason: reasons[Number(wd)] ?? null }))
    .sort((a, b) => a.weekday - b.weekday)
  if (lvl === 'pro' && Number(week.slice(8, 10)) <= 7) items.unshift({ weekday: 0, kind: 'campaign', reason: 'month' })
  if (snap && (now().getTime() - new Date(snap.created_at).getTime()) / 86400000 >= 28) items.push({ weekday: 6, kind: 'checkin', reason: 'month' })
  return { lvl, items: items.map((it, n) => ({ ...it, key: `${n}-${it.kind}`, ...WP_KINDS[it.kind], done_at: null })) }
}

function weekPlanPayload() {
  const week = monday()
  S.weekPlans ??= {}
  if (!S.weekPlans[week]) {
    const { lvl, items } = buildWeek(week)
    S.weekPlans[week] = { tier: lvl, items }
  }
  const plan = S.weekPlans[week]
  const today = (now().getDay() + 6) % 7
  const rows = dailyRows()
  return {
    mode: rows.length && rows.every((r: any) => r.status === 'done') ? 'grow' : 'learning', week_start: week, tier: plan.tier, today,
    items: plan.items, done: plan.items.filter((i: any) => i.done_at).length, total: plan.items.length,
    today_items: plan.items.filter((i: any) => i.weekday === today),
  }
}

on('weekplan', () => {
  requireMember()
  return weekPlanPayload()
})

on('weekplan/([^/]+)/done', (_m, _b, _q, [key]) => {
  requireMember()
  weekPlanPayload()
  const it = S.weekPlans![monday()].items.find((i: any) => i.key === key)
  if (!it) err(404, 'not_found', 'That task is not in this week\'s plan.')
  it.done_at = it.done_at ? null : iso()
  return weekPlanPayload()
})

on('push/key', () => ({ key: null, subscribed: false }))

on('daily/week', (m, b) => {
  requireMember()
  const wk = monday()
  if (m === 'POST') {
    const num = (v: unknown) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Math.max(0, Math.min(Math.trunc(Number(v)), 100000)))
    const enquiries = num(b.enquiries)
    const orders = num(b.orders)
    if (enquiries === null || orders === null) err(400, 'numbers_required', 'Type both numbers (0 is fine).')
    S.results[wk] = { ...(S.results[wk] ?? { repeat_customers: null }), enquiries, sales: orders }
  }
  const r = S.results[wk]
  return { week_start: wk, numbers: r && r.enquiries != null ? { enquiries: r.enquiries, orders: r.sales } : null }
})

on('daily/reminder', (m, b) => {
  requireMember()
  if (m === 'PATCH') {
    const r = (S.reminder ??= { enabled: true, time: '09:00', evening: true })
    if ('enabled' in b) r.enabled = !!b.enabled
    if ('evening' in b) r.evening = !!b.evening
    if ('time' in b) {
      const tm = String(b.time ?? '').slice(0, 5)
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(tm)) err(400, 'bad_time', 'Pick a time.')
      r.time = tm
    }
    track('reminder_set')
  }
  const r = S.reminder
  return { enabled: !!r?.enabled, time: r?.time ?? '09:00', evening: r ? r.evening : true, set: !!r }
})
on('daily/(\\d+)', (_m, _b, _q, [n]) => dailyDetail(Number(n)))
on('daily/(\\d+)/learned', (_m, b, _q, [n]) => {
  const topic = openDaily(Number(n))
  const p = (S.daily[Number(n)] ??= { learned_at: null, posted_at: null })
  if (!p.learned_at) {
    if (Number.isInteger(b?.answer) && topic.check) p.check_correct = b.answer === topic.check.answer
    p.learned_at = iso()
    track('daily_learned')
  }
  return dailyDetail(Number(n))
})
on('daily/(\\d+)/tasks/(\\d+)/words', (_m, b, _q, [n, t]) => {
  const [topic, task] = openTask(Number(n), Number(t))
  const q = quota('daily')
  if (q.left <= 0) err(429, 'limit_reached', 'You have used today\'s AI drafts. They reset at midnight.', { quota: q })
  const l = ['en', 'ta', 'hi'].includes(b.language) ? b.language : lang()
  const product = String(b.product ?? '').trim().slice(0, 80)
  const offer = String(b.offer ?? '').trim().slice(0, 60)
  if (task.make === 'numbers') err(400, 'no_words', 'This task has no words to write.')
  let options: any[]
  if (task.make === 'text') {
    const items = generateItems(task.ai_kind || 'caption', [product, offer].filter(Boolean).join(' '), l)
    options = items.slice(0, 3).map((i: any) => ({ headline: String(i.label).slice(0, 60), cta: '', caption: String(i.text).slice(0, 2000) }))
  } else {
    const base = taskTemplates(task, product)
    const fb: any = { headline: base.headline[l], cta: base.cta[l], caption: base.caption[l] }
    if (offer && task.layout === 'offer') fb.caption = `${fb.caption} ${offer}`
    options = [fb, { ...fb }, { ...fb }]
  }
  void topic
  S.usage.push({ feature: 'daily', at: iso() })
  track('ai_generate')
  return { options, quota: quota('daily') }
})
on('daily/(\\d+)/tasks/(\\d+)/made', (_m, b, _q, [n, t]) => {
  const [, task] = openTask(Number(n), Number(t))
  const tp = (S.dailyTasks[taskKey(Number(n), Number(t))] ??= { made_at: null, posted_at: null, made: {} })
  if (task.make === 'numbers') {
    const num = (v: unknown) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Math.max(0, Math.min(Math.trunc(Number(v)), 100000)))
    const enquiries = num(b.enquiries)
    const orders = num(b.orders)
    if (enquiries === null || orders === null) err(400, 'numbers_required', 'Type both numbers (0 is fine).')
    const extra = { repeat_customers: num(b.repeat_customers), reactivated: num(b.reactivated),
      revenue: b.revenue === '' || b.revenue == null || Number.isNaN(Number(b.revenue)) ? null : Math.max(0, Math.trunc(Number(b.revenue))) }
    S.results[monday()] = { ...(S.results[monday()] ?? { repeat_customers: null }), enquiries, sales: orders, ...extra }
    tp.made = { kind: 'numbers', headline: '', cta: '', caption: '', enquiries, orders }
  } else {
    tp.made = { kind: task.make, headline: String(b.headline ?? '').slice(0, 60), cta: String(b.cta ?? '').slice(0, 60), caption: String(b.caption ?? '').slice(0, 2000) }
  }
  tp.made_at ??= iso()
  track('content_saved')
  return dailyDetail(Number(n))
})
on('daily/(\\d+)/tasks/(\\d+)/posted', (_m, _b, _q, [n, t]) => {
  const [topic] = openTask(Number(n), Number(t))
  const tp = S.dailyTasks[taskKey(Number(n), Number(t))]
  if (!tp?.made_at) err(409, 'make_first', 'Make this task\'s post first.')
  tp.posted_at ??= iso()
  const p = S.daily[Number(n)]
  const allDone = tasksFor(topic).every((x: any) => S.dailyTasks[taskKey(Number(n), x.n)]?.posted_at)
  const just = allDone && !p.posted_at
  if (just) {
    p.posted_at = iso()
    track('daily_posted')
  }
  return { ...dailyDetail(Number(n)), just_done: just }
})

// --- AI poster backgrounds (apps/coach/images.py, mock provider: a drawn pattern) ---

function imageQuota() {
  const allowance = C.images.allowance[tier()] ?? 0
  const month = new Date(now().getFullYear(), now().getMonth(), 1).getTime()
  const used = S.imageJobs.filter((j) => j.paid_with === 'allowance' && new Date(j.at).getTime() >= month).length
  const credits = Math.max(0, S.credits - S.imageJobs.filter((j) => j.paid_with === 'credit').length)
  const left = Math.max(0, allowance - used) + credits
  return { allowance, used, credits, left, warn: !!allowance && used >= allowance * 0.8 && left > 0 }
}

function mockSvg(style: string, variant: number) {
  const [top, bottom, accent] = C.images.styles[style]
  const spots = [[140, 160], [930, 220], [120, 1180], [960, 1200], [540, 90], [540, 1290]]
  const rings = spots.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${60 + ((i + variant) % 4) * 45}" fill="${accent}" opacity="${(0.10 + 0.05 * ((i + variant) % 3)).toFixed(2)}"/>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="1080" height="1350" fill="url(#b)"/><circle cx="${300 + variant * 120}" cy="${420 + variant * 90}" r="420" fill="url(#g)" opacity="0.35"/>${rings}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const jobRow = (j: State['imageJobs'][number]) => ({ id: j.id, style: j.style, status: 'done', url: mockSvg(j.style, j.variant), quota: imageQuota() })

on('ai/backgrounds', (m, b) => {
  requirePlan()
  if (m === 'GET') return { styles: Object.keys(C.images.styles), quota: imageQuota() }
  if (!hasTier('growth')) err(402, 'plan_required', 'AI backgrounds are part of the Growth plan.', { min_tier: 'growth' })
  if (!C.images.styles[b.style]) err(400, 'bad_style', 'Please pick a background style.')
  const q = imageQuota()
  if (q.left <= 0) err(429, 'images_used', "You have used this month's AI backgrounds. Colour layouts are always free.", { quota: q })
  const variant = (S.imageJobs.filter((j) => j.style === b.style).length % C.images.variants) + 1
  const job = { id: id(), style: b.style, variant, paid_with: (q.allowance - q.used > 0 ? 'allowance' : 'credit') as 'allowance' | 'credit', at: iso() }
  S.imageJobs.push(job)
  track('ai_background')
  return jobRow(job)
})

on('ai/backgrounds/(\\d+)', (_m, _b, _q, [jid]) => {
  const job = S.imageJobs.find((j) => j.id === Number(jid))
  if (!job) err(404, 'not_found', 'Not found.')
  return jobRow(job)
})

on('billing/refund', (_m, b) => {
  requireUser()
  const o = S.orders.find((x) => x.id === Number(b.order_id) && x.status === 'paid')
  if (!o || !o.paid_at || daysBetween(new Date(o.paid_at), now()) >= C.refund_days) {
    err(400, 'refund_not_eligible', `Refunds are available within ${C.refund_days} days of payment.`)
  }
  o.refund ??= { status: 'pending', reason: String(b.reason ?? '').slice(0, 300) }
  return { status: o.refund.status }
})

on('coach', (m) => {
  requirePlan()
  if (m === 'DELETE') {
    S.messages = []
    return { cleared: true }
  }
  return { messages: S.messages.slice(-60), quota: quota('coach') }
})

on('ai/generate', (_m, b) => {
  requirePlan()
  if (!KINDS.includes(b.kind)) err(400, 'bad_kind', 'Unknown tool.')
  const q = quota('generate')
  if (q.left <= 0) err(429, 'limit_reached', "You have used today's AI drafts. They reset at midnight.", { quota: q })
  const items = generateItems(b.kind, String(b.topic ?? '').trim().slice(0, 200), b.language || lang())
  S.usage.push({ feature: 'generate', at: iso() })
  track('ai_generate')
  return { items, quota: quota('generate') }
})

on('ai/quota', () => {
  requirePlan()
  return { coach: quota('coach'), generate: quota('generate') }
})

// --- Entry points used by lib/api.ts ---------------------------------------------------

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function demoRequest(method: string, url: string, body: unknown) {
  await wait(120 + Math.random() * 180) // feel like a network call, so loading states still show
  const [path, query = ''] = url.split('?')
  for (const [re, h] of routes) {
    const m = path.match(re)
    if (!m) continue
    try {
      return structuredClone(h(method, body ?? {}, new URLSearchParams(query), m.slice(1)))
    } finally {
      save()
    }
  }
  err(404, 'not_found', 'Not found.')
}

/** The coach chat: same events as the server's stream (delta*, then done). */
export async function demoStream(url: string, body: any, onEvent: (event: string, data: Record<string, unknown>) => void, signal?: AbortSignal) {
  if (url !== 'coach/send') err(404, 'not_found', 'Not found.')
  await wait(300)
  requirePlan()
  const text = String(body?.message ?? '').trim().slice(0, 2000)
  if (!text) err(400, 'empty', 'Type a question first.')
  const q = quota('coach')
  if (q.left <= 0) err(429, 'limit_reached', "You have used today's coach messages.", { quota: q })
  S.messages.push({ id: id(), role: 'user', content: text, created_at: iso() })
  track('coach_message')
  save()
  const reply = coachReply(text)
  for (const word of reply.split(/(?<=\s)/)) {
    if (signal?.aborted) return
    await wait(22)
    onEvent('delta', { text: word })
  }
  const msg = { id: id(), role: 'assistant' as const, content: reply, created_at: iso() }
  S.messages.push(msg)
  S.usage.push({ feature: 'coach', at: iso() })
  save()
  onEvent('done', { id: msg.id, quota: quota('coach') })
}

