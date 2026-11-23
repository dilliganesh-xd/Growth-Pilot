import {
  BookOpenText as PBookOpenText, CalendarCheck as PCalendarCheck, ChatsCircle as PChatsCircle, CheckCircle as PCheckCircle,
  Fire as PFire, Images as PImages, Sparkle as PSparkle, TrendDown as PTrendDown, TrendUp as PTrendUp,
} from '@phosphor-icons/react'
import { ArrowRight, Download } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EASE, ErrorState } from '@/components/layout'
import { AreaDonut } from '@/components/score'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, IconTile, SectionLabel, Skeleton, StatTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { downloadPdf } from '@/lib/pdf'
import { track, useMe, useWeeklyReport } from '@/lib/queries'
import { AREA_KEYS } from '@/lib/types'
import { cn } from '@/lib/utils'

const ic = 'h-[18px] w-[18px]'

/** Weekly progress report (like the reference "Weekly Assessment Report"): what the owner did, and what moved. */
export default function WeeklyReport() {
  const { t, tl, pick, lang } = useT()
  const [params, setParams] = useSearchParams()
  const week = Number(params.get('week')) || undefined
  const { data, isLoading, isError, refetch } = useWeeklyReport(week)
  const { data: me } = useMe()
  const ref = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-40" /><Skeleton className="h-28" /><Skeleton className="h-64" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN`
  const fmt = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(d).toLocaleDateString(locale, opts)
  const delta = data.score_start !== null && data.score_end !== null ? data.score_end - data.score_start : 0
  const days = tl<string[]>('weekly.weekDays')
  // Build dates in local time: toISOString() is UTC and would shift days back in India.
  const [y, m, dd] = data.start.split('-').map(Number)
  const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const week7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(y, m - 1, dd + i)
    const iso = local(d)
    return { iso, label: days[(d.getDay() + 6) % 7], date: d.getDate(), active: data.active_dates.includes(iso) }
  })
  const nothing = data.active_days === 0

  async function pdf() {
    if (!ref.current) return
    setBusy(true)
    try {
      await downloadPdf(ref.current, `Growth-Pilot-Weekly-Report-W${data!.number}.pdf`)
      track('weekly_report_pdf', { week: data!.number })
    } catch {
      toast.error(t('ds.downloadFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-6">
      {data.weeks_available > 1 && (
        <div className="scrollbar-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4" role="tablist">
          {Array.from({ length: data.weeks_available }, (_, i) => i + 1).map((n) => (
            <button
              key={n} role="tab" aria-selected={n === data.number}
              onClick={() => setParams({ week: String(n) }, { replace: true })}
              className={cn('h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors', n === data.number ? 'bg-contrast text-contrast-fg dark:bg-primary dark:text-primary-fg' : 'bg-surface text-muted hover:text-fg')}
            >
              {t('weekly.eyebrow', { n })}
            </button>
          ))}
        </div>
      )}

      <div ref={ref} className="space-y-6">
        {/* Header */}
        <div data-pdf-block className="relative overflow-hidden rounded-card border border-line bg-surface p-6 shadow-card">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge tone="brand" className="px-2.5 py-1">{t('weekly.eyebrow', { n: data.number })}</Badge>
              <h1 className="mt-3 text-[28px] leading-[1.08] tracking-[-0.035em] sm:text-[36px]">{t('weekly.title')}</h1>
              <p className="mt-1.5 text-muted">{t('weekly.range', { from: fmt(data.start), to: fmt(data.end, { day: 'numeric', month: 'short', year: 'numeric' }) })}{me?.first_name ? ` · ${me.first_name}` : ''}</p>
            </div>
            <Button variant="secondary" onClick={pdf} loading={busy} data-pdf-skip>
              {!busy && <Download className="h-4 w-4" />} {busy ? t('ds.downloading') : t('ds.download')}
            </Button>
          </div>
          {/* Seven days of the week, lit when active */}
          <ol className="relative mt-6 grid grid-cols-7 gap-1.5 border-t border-line pt-5">
            {week7.map((d, i) => (
              <li key={d.iso} className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-semibold text-subtle">{d.label}</span>
                <motion.span
                  initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.05 * i, duration: 0.4, ease: EASE }}
                  className={cn('grid h-10 w-10 place-items-center rounded-full font-display text-sm font-semibold', d.active ? 'text-white' : 'bg-surface-2 text-muted')}
                  style={d.active ? { background: 'linear-gradient(180deg, #FFB25B, #FF6A3D)', boxShadow: '0 8px 16px -10px #FF6A3D' } : undefined}
                >
                  {d.active ? <PFire weight="fill" className="h-4.5 w-4.5" /> : d.date}
                </motion.span>
              </li>
            ))}
          </ol>
        </div>

        {/* Section 1: what you did */}
        <section data-pdf-block>
          <SectionLabel n={1}>{t('weekly.activityTitle')}</SectionLabel>
          {nothing ? (
            <Card className="mt-3 p-6 text-center">
              <IconTile icon={PSparkle} tone="brand" size="xl" className="mx-auto" />
              <h2 className="mt-4 text-xl">{t('weekly.emptyTitle')}</h2>
              <p className="mx-auto mt-1 max-w-sm text-muted">{t('weekly.emptyBody')}</p>
            </Card>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatTile tone="accent" icon={<PFire weight="fill" className={ic} />} label={t('weekly.activeDays')} value={<>{data.active_days}<span className="text-base text-subtle">/7</span></>} />
              <StatTile tone="brand" icon={<PCalendarCheck weight="fill" className={ic} />} label={t('weekly.challengeDays')} value={data.challenge_days.length} />
              <StatTile tone="leaf" icon={<PBookOpenText weight="fill" className={ic} />} label={t('weekly.lessons')} value={data.lessons.length} />
              <StatTile tone="info" icon={<PImages weight="fill" className={ic} />} label={t('weekly.posts')} value={data.content_created} sub={t('weekly.postsSub', { n: data.content_used })} />
              <StatTile tone="sun" icon={<PSparkle weight="fill" className={ic} />} label={t('weekly.aiDrafts')} value={data.ai_drafts} />
              <StatTile tone="rose" icon={<PChatsCircle weight="fill" className={ic} />} label={t('weekly.coach')} value={data.coach_questions} />
            </div>
          )}
          {data.numbers && (
            <Card className="mt-3 p-5">
              <p className="text-sm font-bold text-fg">{t('week.numbersTitle')}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {([['week.enquiries', data.numbers.enquiries], ['week.sales', data.numbers.sales], ['week.repeat', data.numbers.repeat_customers]] as const).map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-surface-2 p-3">
                    <p className="font-display text-2xl font-extrabold text-fg">{v ?? '–'}</p>
                    <p className="text-xs leading-tight text-muted">{t(k)}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </section>

        {/* Section 2: score */}
        <section data-pdf-block>
          <SectionLabel n={2}>{t('weekly.scoreTitle')}</SectionLabel>
          <Card className="mt-3 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <p className="font-display text-[44px] font-semibold leading-none tracking-[-0.04em] text-fg tabular">
                {data.score_start ?? '-'}<span className="mx-2 text-2xl text-subtle">→</span>{data.score_end ?? '-'}
              </p>
              <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold', delta > 0 ? 'bg-success-soft text-success' : delta < 0 ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-muted')}>
                {delta > 0 ? <PTrendUp weight="bold" className="h-4 w-4" /> : delta < 0 ? <PTrendDown weight="bold" className="h-4 w-4" /> : null}
                {delta > 0 ? t('weekly.scoreUp', { n: delta }) : delta < 0 ? t('weekly.scoreDown', { n: -delta }) : t('weekly.scoreSame')}
              </span>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-y-5 sm:grid-cols-6">
              {AREA_KEYS.map((k, i) => {
                const v = data.areas[k] ?? 0
                const d = v - (data.areas_start[k] ?? v)
                return (
                  <div key={k} className="flex flex-col items-center gap-1.5">
                    <AreaDonut area={k} value={v} size={58} delay={i * 90} />
                    <span className="line-clamp-1 px-1 text-center text-[11.5px] font-medium text-muted">{t(`areas.${k}`)}</span>
                    {d !== 0 && <span className={cn('text-[11px] font-bold tabular', d > 0 ? 'text-success' : 'text-danger')}>{d > 0 ? `+${d}` : d}</span>}
                  </div>
                )
              })}
            </div>
            {delta === 0 && <p className="mt-5 text-sm text-subtle">{t('weekly.scoreHint')}</p>}
          </Card>
        </section>

        {/* Section 3: challenge days, like the reference's "Day 1 · 100% Completed" cards */}
        {data.challenge_days.length > 0 && (
          <section data-pdf-block>
            <SectionLabel n={3}>{t('weekly.daysTitle')}</SectionLabel>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {data.challenge_days.map((d, i) => (
                <motion.div
                  key={d.day} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.45, ease: EASE }}
                  className="flex items-center gap-4 rounded-tile border border-line bg-surface p-4 shadow-card"
                >
                  <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full border-[5px] border-success font-display text-sm font-bold text-fg">100%</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-success"><PCheckCircle weight="fill" className="h-4 w-4" /> {t('common.day', { n: d.day })} · {t('weekly.completed')}</p>
                    <p className="mt-0.5 truncate font-semibold text-fg">{pick(d.title)}</p>
                    <p className="text-[12.5px] text-subtle">{fmt(d.done_at, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {data.lessons.length > 0 && (
          <section data-pdf-block>
            <SectionLabel n={data.challenge_days.length > 0 ? 4 : 3}>{t('weekly.lessonsTitle')}</SectionLabel>
            <Card className="mt-3 divide-y divide-line">
              {data.lessons.map((l) => (
                <div key={l.slug} className="flex items-center gap-3 px-5 py-3.5">
                  <IconTile icon={PBookOpenText} tone="leaf" size="sm" />
                  <span className="flex-1 font-medium text-fg">{pick(l.title)}</span>
                  <span className="text-[12.5px] text-subtle">{fmt(l.completed_at)}</span>
                </div>
              ))}
            </Card>
          </section>
        )}
      </div>

      <Card className="mt-6 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
        <IconTile icon={PTrendUp} tone="brand" size="lg" />
        <div className="flex-1">
          <p className="font-semibold text-fg">{t('weekly.nextTitle')}</p>
          <p className="text-sm text-muted">{t('weekly.nextBody')}</p>
        </div>
        <ButtonLink to="/app" size="sm">{t('weekly.nextCta')} <ArrowRight className="h-4 w-4" /></ButtonLink>
      </Card>
    </div>
  )
}
