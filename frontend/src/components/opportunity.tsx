import { useMutation, useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowRight as PArrowRight, CaretDown as PCaretDown, Check as PCheck, CurrencyInr as PInr, Info as PInfo, Lightning as PLightning, MagnifyingGlass as PSearch,
  TrendUp as PTrendUp,
} from '@phosphor-icons/react'
import { EASE } from './layout'
import { useErrorText } from './generator'
import { Button } from './ui/button'
import { Card } from './ui/primitives'
import { AREA_COLOR } from './score'
import { AreaIcon } from './visual'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient } from '@/lib/queries'
import type { AreaKey, Money, Opportunity, OpportunityItem, Progress, Question } from '@/lib/types'
import { cn } from '@/lib/utils'

export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
/** 192000 -> "1.92" (lakh). */
export const lakh = (n: number) => (n / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: n >= 1000000 ? 1 : 2 })

/** ₹ with Indian grouping; lakh for 1,00,000 and up so big figures stay short: 108000 -> "₹1.08 lakh". */
export const inrShort = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(2).replace(/\.?0+$/, '')} lakh` : inr(n))
const range = (m: Money, f = inr) => (m.low !== m.high ? `${f(m.low)} – ${f(m.high)}` : f(m.value))

/** The money panel on each card: the monthly range big, "about" and the year in one short line under it. */
function MoneyPanel({ monthly, yearly }: { monthly: Money; yearly: Money }) {
  const { t } = useT()
  const isRange = monthly.low !== monthly.high
  return (
    <div className="rounded-2xl border border-success/25 bg-success-soft/60 p-4">
      <p className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.1em] text-success"><PTrendUp weight="bold" className="h-4 w-4" />{t('opp.par')}</p>
      <p className="mt-1.5 font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-fg">
        <span className="whitespace-nowrap">{inr(isRange ? monthly.low : monthly.value)}</span>
        {isRange && <><span className="mx-1.5 text-muted">–</span><span className="whitespace-nowrap">{inr(monthly.high)}</span></>}
        <span className="ml-1.5 whitespace-nowrap text-[14px] font-semibold text-muted">{t('opp.aMonth')}</span>
      </p>
      <p className="mt-1 text-[13px] text-muted">
        {isRange && <><span className="whitespace-nowrap">{t('opp.about', { v: inr(monthly.value) })}</span><span className="mx-1.5">·</span></>}
        <span className="whitespace-nowrap font-semibold text-fg">{range(yearly, inrShort)}</span> {t('opp.aYear')}
      </p>
    </div>
  )
}

/** Today vs possible as two labelled bars (not colour alone), scaled so the gap is easy to see. */
function CompareBars({ label, now, potential, unit, extra }: { label: string; now: number; potential: number; unit: '%' | 'posts'; extra?: string }) {
  const { t } = useT()
  const max = Math.max(potential, now, 1) * 1.15
  const rows = [
    { k: t('opp.today'), v: now, bar: 'bg-fg/25', text: 'text-fg' },
    { k: t('opp.possible'), v: potential, bar: 'bg-success', text: 'text-success' },
  ]
  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-subtle">{label}</p>
      <div className="mt-3 space-y-2.5">
        {rows.map((r, i) => (
          <div key={r.k} className="grid grid-cols-[4.5rem_1fr_3.25rem] items-center gap-2.5">
            <span className="text-[13px] font-semibold text-muted">{r.k}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
              <motion.div className={cn('h-full rounded-full', r.bar)} initial={{ width: 0 }} whileInView={{ width: `${Math.max(4, (r.v / max) * 100)}%` }}
                viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.1 + i * 0.15, ease: EASE }} />
            </div>
            <span className={cn('text-right font-display text-[17px] font-bold tabular', r.text)}>{fmt(r.v, unit)}</span>
          </div>
        ))}
      </div>
      {extra && <p className="mt-3 inline-flex rounded-full bg-success-soft px-2.5 py-1 text-[12.5px] font-bold text-success">{extra}</p>}
    </div>
  )
}

const PRIORITY_TONE = { high: 'bg-danger-soft text-danger', medium: 'bg-warning-soft text-warning', low: 'bg-surface-3 text-muted' } as const

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-bold', className)}>{children}</span>
}

/** Percentages as they are; posts (sent as a week's average) as whole posts a month, e.g. 0.25 a week -> 1. */
function fmt(n: number | null | undefined, unit: '%' | 'posts') {
  if (n == null) return '–'
  return unit === '%' ? `${n}%` : `${Math.max(1, Math.round(n * 4))}`
}

/** The finding in plain words, from the item's own inputs. */
function useFinding() {
  const { t } = useT()
  return (it: OpportunityItem) => {
    const a = Object.fromEntries(it.assumptions.map((x) => [x.key, x.value]))
    if (it.key === 'conversion') return t('opp.finding.conversion', { now: it.metric?.now })
    if (it.key === 'repeat_business') return it.metric ? t('opp.finding.repeat_business', { now: it.metric.now }) : t('opp.finding.waiting')
    if (it.key === 'reactivation') {
      if (it.finding.customer_list === 'none') return t('opp.finding.reactivationNone')
      if (!it.monetized) return t('opp.finding.waiting')
      return t('opp.finding.reactivation', { saved: a.saved_numbers, inactive: a.inactive_customers, habit: t(`opp.habit.${it.finding.reactivation}`) })
    }
    if (!it.finding.posting) return t('opp.finding.waiting')
    if (postingStrong(it)) return t('opp.finding.discoveryStrong', { posting: t(`opp.posting.${it.finding.posting}`) })
    return t('opp.finding.discovery', { posting: t(`opp.posting.${it.finding.posting}`) })
  }
}

/** Already posting enough: the discovery gap is being found on Google, not posting more. */
export const postingStrong = (it: Pick<OpportunityItem, 'key' | 'metric' | 'finding'>) =>
  it.key === 'discovery' && !!it.finding.posting && (it.metric == null || (it.metric.now ?? 0) >= it.metric.potential)
const actionKey = (it: OpportunityItem) => (postingStrong(it) ? 'discoveryGoogle' : it.dimension)

/** Missing answers for an owner: tap to answer, the estimate updates (spec 5.2: ask before showing rupees). */
function MissingAnswers({ keys }: { keys: string[] }) {
  const { t, pick } = useT()
  const errText = useErrorText()
  const q = useQuery({ queryKey: ['onboarding-questions'], queryFn: () => api.get<{ questions: Question[] }>('onboarding/questions'), staleTime: Infinity })
  const save = useMutation({
    mutationFn: (v: { key: string; value: string }) => api.post('interview/answer', { key: v.key, values: [v.value] }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['results'] }),
    onError: (e) => toast.error(errText(e)),
  })
  const qs = (q.data?.questions ?? []).filter((x) => keys.includes(x.key))
  return (
    <div className="space-y-3 rounded-2xl bg-surface-2 p-3.5" data-pdf-skip>
      <p className="text-[13px] font-semibold text-fg">{t('opp.missing', { n: keys.length })}</p>
      {qs.map((x) => (
        <div key={x.key}>
          <p className="text-[13px] text-muted">{pick(x.text)}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {x.options.map((o) => (
              <button key={o.value} type="button" disabled={save.isPending} onClick={() => save.mutate({ key: x.key, value: o.value })}
                className="h-9 cursor-pointer rounded-full border border-line bg-surface px-3 text-[13px] font-semibold text-fg hover:border-primary/50">
                {pick(o.label)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** One card per gap (spec screen 2): money first, then the finding, today vs possible, and the first action. */
export function OpportunityCard({ it, owner = false, index = 0 }: { it: OpportunityItem; owner?: boolean; index?: number }) {
  const { t, pick } = useT()
  const finding = useFinding()
  const [open, setOpen] = useState(false)
  const color = AREA_COLOR[it.dimension]
  const strong = postingStrong(it)
  const showBars = it.metric && it.metric.now != null && !strong
  const extra = it.extra && it.extra.value > 0
    ? t(`opp.extra.${it.extra.kind}`, { n: it.extra.value < 10 ? it.extra.value : Math.round(it.extra.value) }) : undefined
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: Math.min(index, 3) * 0.06, duration: 0.45, ease: EASE }}>
      <Card className="overflow-hidden p-0 text-left">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4" style={{ background: `color-mix(in oklab, ${color} 7%, var(--surface))` }}>
          <AreaIcon area={it.dimension} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="text-[17px] font-bold leading-snug text-fg">{t(`opp.gap.${it.key}`)}</h3>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Chip className={PRIORITY_TONE[it.priority]}>{t(`opp.priority.${it.priority}`)}</Chip>
              {it.key === 'discovery' && <Chip className="bg-primary-soft text-primary">{t('opp.enquiryOpp')}</Chip>}
            </div>
          </div>
        </div>
        <div className="space-y-4 p-5">
          {it.monetized && it.monthly && it.yearly && <MoneyPanel monthly={it.monthly} yearly={it.yearly} />}

          <p className="text-[15px] leading-relaxed text-fg">{finding(it)}</p>

          {showBars && <CompareBars label={t(`opp.metric.${it.key}`)} now={it.metric!.now!} potential={it.metric!.potential} unit={it.metric!.unit} extra={extra} />}

          {strong && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-success-soft/60 p-3.5 text-[13.5px] text-fg">
              <PCheck weight="bold" className="mt-0.5 h-4 w-4 shrink-0 text-success" />{t('opp.postingDone')}
            </div>
          )}
          {it.key === 'discovery' && <p className="flex gap-2 text-[13px] leading-relaxed text-muted"><PInfo className="mt-0.5 h-4 w-4 shrink-0" />{t('opp.noRupee')}</p>}

          {owner && it.missing.length > 0 && <MissingAnswers keys={it.missing} />}

          <div className="rounded-2xl border border-primary/20 bg-primary-soft/40 p-4">
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.1em] text-primary"><PLightning weight="fill" className="h-4 w-4" />{t('opp.firstAction')}</p>
            <p className="mt-1.5 font-semibold text-fg">{t(`opp.action.${actionKey(it)}.t`)}</p>
            <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{t(`opp.action.${actionKey(it)}.b`)}</p>
            {it.day && (
              <Link to={`/app/day/${it.day.day}`} className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-3.5 text-[13.5px] font-semibold text-primary hover:bg-primary-soft" data-pdf-skip>
                {t('opp.dayLink', { day: it.day.day, title: pick(it.day.title) })} <PArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            )}
          </div>

          {it.assumptions.length > 0 && (
            <div>
              <button type="button" onClick={() => setOpen(!open)} className="flex min-h-10 cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-fg" aria-expanded={open}>
                <PCaretDown className={cn('h-4 w-4 transition-transform duration-200', open && 'rotate-180')} />{t('opp.how')}
              </button>
              {open && (
                <ul className="mt-1 space-y-2 rounded-2xl bg-surface-2 p-3.5 text-[13px]">
                  {it.assumptions.map((a) => (
                    <li key={a.key} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 text-muted">{t(`opp.assumption.${a.key}`)}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <b className="tabular text-fg">{a.key === 'order_value' ? inr(a.value) : a.value}</b>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-subtle">{t(`opp.source.${a.source}`)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  )
}

/** Screen 2 / report: the Revenue Opportunity Map. */
export function OpportunityMap({ opp, owner = false }: { opp: Opportunity; owner?: boolean }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {opp.items.map((it, i) => <OpportunityCard key={it.key} it={it} owner={owner} index={i} />)}
    </div>
  )
}

export function Disclaimer({ className }: { className?: string }) {
  const { t } = useT()
  return <p className={cn('flex gap-2 text-[12px] leading-relaxed text-subtle', className)}><PInfo className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t('opp.disclaimer')}</p>
}

/** Screen 3: the conservative combined total and the biggest drivers. */
export function CombinedOpportunity({ opp }: { opp: Opportunity }) {
  const { t } = useT()
  const c = opp.combined
  const money = opp.items.filter((it) => it.monetized && it.monthly)
  const max = Math.max(1, ...money.map((it) => it.monthly!.value))
  if (!money.length) return <Card className="p-5 text-muted">{t('opp.noMoney')}</Card>
  const y = c.yearly
  return (
    <Card className="relative overflow-hidden p-5 text-left sm:p-6">
      <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
      <p className="relative text-[11.5px] font-bold uppercase tracking-[0.14em] text-primary">{t('opp.combinedEyebrow')}</p>
      <p className="relative mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.02em] text-fg sm:text-[36px]">
        <span className="whitespace-nowrap">{inr(c.range ? c.monthly.low : c.monthly.value)}</span>
        {c.range && <><span className="mx-1.5 text-muted">–</span><span className="whitespace-nowrap">{inr(c.monthly.high)}</span></>}
        <span className="ml-1.5 whitespace-nowrap text-base font-semibold text-muted">{t('opp.aMonth')}</span>
      </p>
      {c.range && <p className="relative text-[13px] text-muted">{t('opp.about', { v: inr(c.monthly.value) })}</p>}
      <p className="relative mt-1 text-[15px] font-semibold text-success">
        {y.value >= 100000 ? t('opp.lakh', { v: c.range ? `₹${lakh(y.low)}–${lakh(y.high)}` : `₹${lakh(y.value)}` }) : t('opp.yearApprox', { v: c.range ? `${inr(y.low)}–${inr(y.high)}` : inr(y.value) })}
      </p>
      {(c.overlap_adjusted || c.capped) && (
        <div className="relative mt-3 space-y-1 rounded-2xl bg-surface-2 p-3 text-[12.5px] text-muted">
          <p className="font-semibold text-fg">{t('opp.combinedLabel')}</p>
          {c.overlap_adjusted && <p>{t('opp.overlap')}</p>}
          {c.capped && <p>{t('opp.capped')}</p>}
        </div>
      )}
      <p className="relative mt-5 text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('opp.drivers')}</p>
      <ol className="relative mt-2 space-y-3">
        {money.slice(0, 3).map((it, i) => (
          <li key={it.key} className="flex items-center gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-3 font-display text-[13px] font-bold text-fg">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[14px] font-semibold text-fg">{t(`opp.gap.${it.key}`)}</span>
                <span className="shrink-0 text-[13px] font-bold tabular text-fg">{inr(it.monthly!.value)}<span className="font-medium text-muted"> {t('opp.perMonth')}</span></span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-3">
                <motion.div className="h-full rounded-full" style={{ background: AREA_COLOR[it.dimension] }}
                  initial={{ width: 0 }} whileInView={{ width: `${(it.monthly!.value / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.15 * i, ease: EASE }} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Disclaimer className="relative mt-5" />
    </Card>
  )
}

/** Screen 4: the top gaps turned into actions, each linked to its day in the plan. */
export function ActionPlan({ opp, guest = false }: { opp: Opportunity; guest?: boolean }) {
  const { t, pick } = useT()
  // Money drivers first, then the weakest weighted dimensions; four at most.
  const keys: AreaKey[] = []
  for (const k of [...opp.combined.drivers, ...opp.priorities] as AreaKey[]) if (!keys.includes(k)) keys.push(k)
  const days = opp.priority_days ?? {}
  const item = (k: AreaKey) => opp.items.find((it) => it.key === k)
  const shown = keys.slice(0, 4)
  return (
    <div className="text-left">
      <p className="text-[14.5px] text-muted">{guest ? t('opp.actionsSubGuest') : t('opp.actionsSub')}</p>
      <ol className="relative mt-4">
        {shown.map((k, i) => {
          const it = item(k)
          const d = it?.day ?? days[k] ?? null
          const action = it ? actionKey(it) : k
          const money = it?.monetized && it.monthly ? it.monthly.value : null
          return (
            <motion.li key={k} className="relative flex gap-3.5 pb-4 last:pb-0"
              initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.4, ease: EASE }}>
              {i < shown.length - 1 && <span className="absolute left-[17px] top-10 bottom-0 w-0.5 rounded-full bg-line" aria-hidden />}
              <span className="relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand font-display text-[15px] font-bold text-white shadow-soft">{i + 1}</span>
              <Card className="min-w-0 flex-1 p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-fg">{t(`opp.action.${action}.t`)}</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{t(`opp.action.${action}.b`)}</p>
                  </div>
                  <AreaIcon area={k} size="sm" />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {money ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[12.5px] font-bold text-success">
                      <PTrendUp weight="bold" className="h-3.5 w-3.5" />{t('opp.couldAdd', { v: inr(money) })}
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-surface-2 px-2.5 py-1 text-[12.5px] font-semibold text-muted">{t(`areas.${k}`)}</span>
                  )}
                  {d && !guest && (
                    <Link to={`/app/day/${d.day}`} className="inline-flex min-h-8 items-center gap-1 rounded-full px-1 text-[13px] font-semibold text-primary hover:underline" data-pdf-skip>
                      {t('opp.dayLink', { day: d.day, title: pick(d.title) })} <PArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  )}
                </div>
              </Card>
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}

/** The owner's usual order: their own number replaces the answer's range and firms up every estimate. */
export function OrderValue({ opp }: { opp: Opportunity }) {
  const { t } = useT()
  const errText = useErrorText()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(String(opp.order_value))
  const save = useMutation({
    mutationFn: (v: string) => api.patch('business', { order_value: v }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['results'] })
      setEditing(false)
      toast.success(t('opp.saved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  const own = opp.order_value_source === 'owner'
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
      <span className="flex items-center gap-2 text-[14px] text-muted"><PInr className="h-4 w-4" />{own ? t('opp.usual') : t('opp.typicalOrder')}</span>
      {editing ? (
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); save.mutate(value) }} data-pdf-skip>
          <input autoFocus inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, ''))} aria-label={t('opp.usual')}
            className="h-10 w-28 rounded-xl border border-line bg-surface px-3 text-right text-sm font-bold" />
          <Button size="sm" type="submit" className="h-10" loading={save.isPending}>{t('common.save')}</Button>
        </form>
      ) : (
        <span className="flex items-center gap-2">
          <b className="text-fg">{inr(opp.order_value)}</b>
          <button type="button" data-pdf-skip onClick={() => setEditing(true)} className="cursor-pointer text-[13px] font-semibold text-primary hover:underline">{t('opp.change')}</button>
        </span>
      )}
    </Card>
  )
}

/** Spec section 11: starting estimate vs what actually happened. */
export function ProgressTracker({ progress }: { progress: Progress }) {
  const { t } = useT()
  const a = progress.actual
  const delta = progress.current.overall - progress.start.overall
  // Start -> now only once the score has moved; until then, the starting score and when it updates.
  const moved = delta !== 0
  return (
    <div className="space-y-3">
      <Card className="flex items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{moved ? t('opp.progress.score') : t('opp.progress.startScore')}</p>
          {moved ? (
            <p className="mt-1 font-display text-[28px] font-bold tabular text-fg">
              {progress.start.overall}<span className="mx-2 text-subtle">→</span><span className={delta > 0 ? 'text-success' : 'text-danger'}>{progress.current.overall}</span>
            </p>
          ) : (
            <>
              <p className="mt-1 font-display text-[28px] font-bold tabular text-fg">{progress.start.overall}<span className="text-base text-subtle">/100</span></p>
              <p className="mt-1 text-[13px] text-muted">{progress.start.date === progress.current.date ? t('opp.progress.startNote') : t('opp.progress.noChange')}</p>
            </>
          )}
        </div>
        {moved && <span className={cn('shrink-0 rounded-full px-3 py-1 font-display text-sm font-bold', delta > 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{delta > 0 ? '+' : ''}{delta}</span>}
      </Card>
      {!a ? (
        <Card className="flex gap-3 p-5 text-[14px] text-muted"><PSearch className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{t('opp.progress.empty')}</Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              [t('opp.progress.enquiriesWeek'), a.enquiries_week, a.extra_enquiries_week ? `${a.extra_enquiries_week > 0 ? '+' : ''}${a.extra_enquiries_week}` : null],
              [t('opp.progress.conversion'), a.conversion != null ? `${a.conversion}%` : '–', a.conversion_start != null ? t('opp.progress.was', { v: `${a.conversion_start}%` }) : null],
              [t('opp.progress.extraOrders'), a.extra_orders > 0 ? `+${Math.round(a.extra_orders)}` : Math.round(a.extra_orders), null],
              [t('opp.progress.repeat'), a.repeat_customers, null],
              [t('opp.progress.reactivated'), a.reactivated, null],
              ...(a.revenue ? [[t('opp.progress.revenue'), inr(a.revenue), null]] : []),
            ].map(([label, value, sub], i) => (
              <Card key={i} className="p-3.5">
                <p className="text-[11.5px] font-semibold text-muted">{label}</p>
                <p className="mt-1 font-display text-[20px] font-bold tabular text-fg">{value}</p>
                {sub && <p className="text-[12px] font-semibold text-success">{sub}</p>}
              </Card>
            ))}
          </div>
          <Card className="grid gap-3 p-5 sm:grid-cols-2">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('opp.progress.estimate')}</p>
              <p className="mt-1 font-display text-[22px] font-bold text-fg">{progress.estimate_to_date != null ? inr(progress.estimate_to_date) : '–'}</p>
            </div>
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-success">{t('opp.progress.realized')}</p>
              <p className="mt-1 font-display text-[22px] font-bold text-success">{inr(a.realized)}</p>
            </div>
            <p className="text-[12.5px] text-muted sm:col-span-2">{t('opp.progress.weeks', { n: a.weeks })}</p>
          </Card>
        </>
      )}
    </div>
  )
}
