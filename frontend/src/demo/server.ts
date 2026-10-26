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

type Tr = Record<string, string>
type Tier = 'free' | 'sprint' | 'growth' | 'pro'
type Lang = 'en' | 'ta' | 'hi'
type Answer = { values: string[]; text: string }

const C = raw as any
const AREA_KEYS = ['online_presence', 'social_media', 'customer_followup', 'offers_promotions', 'repeat_business', 'ai_usage']
const TIER_RANK: Record<Tier, number> = { free: 0, sprint: 1, growth: 2, pro: 3 }
const DEFAULT_AREA_SCORE = 30
const ACTIVE_EVENTS = ['interview_completed', 'challenge_day_completed', 'lesson_completed', 'content_saved', 'coach_message', 'ai_generate', 'checkin_completed', 'plan_task_completed', 'campaign_task_done']
const DAY = 86_400_000
const KEY = 'ingage.demo.v1'

// --- State --------------------------------------------------------------------

interface Ent { plan: string; tier: Tier; starts_at: string; ends_at: string; revoked: boolean; order_id: number }
interface Order { id: number; plan: string; amount_inr: number; status: 'created' | 'paid' | 'refunded'; paid_at: string | null; refund: { status: string; reason: string } | null; sub?: boolean; next?: boolean }
interface Sub { plan: string; status: 'created' | 'active' | 'cancelled'; current_end: string | null; cancel_at_period_end: boolean; starts_at?: string | null }
type Numbers = { enquiries: number | null; sales: number | null; repeat_customers: number | null }
interface Camp { id: number; start: string; goal: string; festival: number | null; weeks: any[][]; orders_inr: number | null; reviewed_at: string | null }
interface State {
  nextId: number
  user: { id: number; phone: string; name: string; language: Lang; date_joined: string } | null
  loggedIn: boolean
  otp: { phone: string; code: string } | null
  biz: { answers: Record<string, Answer>; followup_question: string; notes: string; fields: Record<string, string>; segment: string | null; completed_at: string | null }
  scores: { overall: number; areas: Record<string, number>; created_at: string; source: string }[]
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
}

const EDITABLE_FIELDS = ['shop_name', 'city', 'products', 'customers', 'price_range', 'best_sellers', 'slow_movers', 'channels', 'posting_frequency', 'brand_voice', 'goal', 'notes']

function fresh(): State {
  return {
    nextId: 1, user: null, loggedIn: false, otp: null,
    biz: { answers: {}, followup_question: '', notes: '', fields: Object.fromEntries(EDITABLE_FIELDS.map((f) => [f, ''])), segment: null, completed_at: null },
    scores: [], ents: [], orders: [], events: [], lessons: {}, run: null, content: [], messages: [], usage: [],
    sub: null, campaigns: [], results: {}, level: '',
    nextSub: null, packsOwned: [], packDone: {}, credits: 0, imageJobs: [], services: [],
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
    challenge_unlocked: hasPlan(), has_plan: hasPlan(), support: C.support,
  }
}

function quota(feature: 'coach' | 'generate') {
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
  for (const v of vals) if (valid.get(v)?.reaction) return valid.get(v).reaction
  return null
}

function computeAreas() {
  const per: Record<string, number[]> = {}
  for (const q of questions()) {
    if (!q.is_scored) continue
    const a = S.biz.answers[q.key]
    if (!a) continue
    const best: Record<string, number> = {}
    for (const v of a.values) {
      const pts = q.options.find((o: any) => o.value === v)?.points ?? {}
      for (const [area, p] of Object.entries(pts)) best[area] = Math.max(best[area] ?? 0, Number(p))
    }
    for (const [area, p] of Object.entries(best)) (per[area] ??= []).push(p)
  }
  const areas = Object.fromEntries(AREA_KEYS.map((k) => [k, per[k]?.length ? pyRound(mean(per[k])) : DEFAULT_AREA_SCORE]))
  return { overall: pyRound(mean(Object.values(areas))), areas }
}

function snapshot(source: string) {
  S.scores.unshift({ ...computeAreas(), created_at: iso(), source })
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

const basicsReady = (a: Record<string, number>) => (a.social_media ?? 0) >= 60 && (a.customer_followup ?? 0) >= 60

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
}

function projection(areas: Record<string, number>, focusAreas: Set<string>, weeks = 4) {
  const target = Object.fromEntries(AREA_KEYS.map((k) => {
    const gain = k === 'ai_usage' ? 35 : focusAreas.has(k) ? 25 : 8
    return [k, Math.min(95, (areas[k] ?? 0) + gain)]
  }))
  const points = []
  for (let w = 0; w <= weeks; w++) {
    const p = 1 - (1 - w / weeks) ** 2
    const wa = AREA_KEYS.map((k) => pyRound((areas[k] ?? 0) + (target[k] - (areas[k] ?? 0)) * p))
    points.push({ week: w, overall: pyRound(mean(wa)) })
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
      strength: ranked[ranked.length - 1], weakness: ranked[0], opportunity: focus[0]?.title ?? null,
    },
    score, focus, level: level(),
    avoid_ads: !ready,
    tools: S.biz.segment ? C.tools.map((t: any) => ({
      name: t.name, icon: t.icon, url: t.url, best_for: t.best_for, description: t.description, status: t.is_later && !ready ? 'later' : 'start',
    })) : [],
    plan: { weeks: C.weeks, lessons: lessonRows() },
    challenge_days: C.days.filter((d: any) => d.week === 1).map((d: any) => ({ day: d.day, title: d.title })),
    challenge_unlocked: hasPlan(),
    benchmark: { source: 'estimate', owners: 0, areas: bench, overall: pyRound(mean(Object.values(bench) as number[])) },
    projection: projection(areas, new Set(focus.map((x) => x.area))),
    tiles: tiles(),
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
  }
  return {
    fields: S.biz.fields, segment: S.biz.segment ? C.segments[S.biz.segment] : null,
    memory_summary: '', score: scorePayload(), checkin_due: checkinDue(), level: level(), level_choice: S.level,
  }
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
    level: level(), campaign: homeCampaign(), upsell: homeUpsell(), images: hasTier('growth') ? imageQuota() : null,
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
  const base = { available: campaignsOn(), level: level(), festival: nextFestival() }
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
    const created = (b.items ?? []).slice(0, 10).map((it: any, i: number) => String(it.text ?? '').trim() ? {
      id: id(), kind, label: String(it.label ?? '').slice(0, 60), text: String(it.text).trim().slice(0, 4000), source: String(b.source || 'studio').slice(0, 60),
      planned_for: ['posts', 'caption'].includes(kind) ? localDate(new Date(start.getTime() + i * 2 * DAY)) : null, done: false, created_at: iso(),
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
  if ('planned_for' in b) item.planned_for = b.planned_for || null
  return item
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
    plans: plansFor(), name: S.user!.name.split(' ')[0], score: S.scores[0]?.overall ?? null, tier: tier(), mode: 'mock',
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

// --- Expert help and Do-it-for-me (apps/core/views.services) ---

on('services', (m, b) => {
  requirePlan()
  const open = firstSuccess()
  if (m === 'POST') {
    const kinds = ['expert_review', 'expert_call', 'expert_setup', 'difm']
    if (!kinds.includes(b.kind)) err(400, 'bad_kind', 'Please pick what you need.')
    if (b.kind !== 'difm' && !open) err(409, 'expert_later', 'Expert help opens after your first week of results.')
    if (!S.services.some((r) => r.kind === b.kind && ['new', 'contacted'].includes(r.status))) {
      S.services.unshift({ id: id(), kind: b.kind, status: 'new', created_at: iso(), note: String(b.note ?? '').slice(0, 500) })
      track('service_requested')
    }
  }
  return { expert_open: open, requests: S.services.slice(0, 20).map(({ id: rid, kind, status, created_at }) => ({ id: rid, kind, status, created_at })) }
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

