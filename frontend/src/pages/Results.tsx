import { AlertTriangle, ArrowRight, Award, Check, CheckCircle2, Download, ExternalLink, Lock, Sparkles, Target } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EASE, ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { GrowthChart } from '@/components/charts'
import { downloadPdf } from '@/lib/pdf'
import { Reveal } from '@/components/motion'
import { AREA_COLOR, AreaDonut, ScoreLabel, ScoreRing } from '@/components/score'
import { RevealScreen } from '@/components/reveal'
import { ActionPlan, CombinedOpportunity, Disclaimer, OpportunityMap, OrderValue, ProgressTracker } from '@/components/opportunity'
import { ShareScoreButton } from '@/components/share-score'
import { AreaIcon } from '@/components/visual'
import { Button, ButtonLink } from '@/components/ui/button'
import { AccentText, Badge, Card, SectionLabel, StatTile, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryClient, track, useMe, useResults, useSite } from '@/lib/queries'
import { LANGS } from '@/i18n'
import { AREA_KEYS, AREA_WEIGHTS, type AreaKey, type Results as R } from '@/lib/types'
import { cn, jumpTo } from '@/lib/utils'
import {
  CalendarDots as PCalendarDots, ChatTeardropText as PChatTeardropText, Gauge as PGauge, GearSix as PGearSix,
  ArrowsClockwise as PArrowsClockwise, Equals as PEquals, Handbag as PHandbag, Megaphone as PMegaphone, Rocket as PRocket,
  Tray as PTray, TrendDown as PTrendDown, TrendUp as PTrendUp,
} from '@phosphor-icons/react'

const SECTIONS = ['profile', 'summary', 'revenue', 'actions', 'progress', 'areas', 'benchmark', 'focus', 'growth', 'ai', 'tools', 'plan', 'next'] as const
type SectionKey = (typeof SECTIONS)[number]

const level = (v: number) => (v < 40 ? 'low' : v < 70 ? 'mid' : 'high')
const levelTone = { low: 'rose', mid: 'sun', high: 'leaf' } as const

/* ---------- Building blocks ---------- */

function Section({ id, n, title, sub, children }: { id: SectionKey; n: number; title: string; sub?: string; children: ReactNode }) {
  const { t } = useT()
  return (
    <section id={`r-${id}`} data-section={id} data-pdf-block className="scroll-mt-36">
      <Reveal>
        <div className="mb-5">
          <SectionLabel n={n}>{t(`ds.sec.${id}`) !== title ? t(`ds.sec.${id}`) : null}</SectionLabel>
          <h2 className="mt-2 text-[24px] leading-[1.1] tracking-[-0.03em] sm:text-[30px]">{title}</h2>
          {sub && <p className="mt-1.5 max-w-2xl text-muted text-pretty">{sub}</p>}
        </div>
        {children}
      </Reveal>
    </section>
  )
}

function ReportHeader({ data, reportId, date, onPdf, pdfBusy }: { data: R; reportId: string; date: string; onPdf: () => void; pdfBusy: boolean }) {
  const { t, pick } = useT()
  return (
    <div data-pdf-block className="relative overflow-hidden rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
      <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl dark:bg-primary/20" aria-hidden />
      <div className="absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-accent/10 blur-3xl" aria-hidden />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge tone="leaf" className="px-2.5 py-1"><CheckCircle2 className="h-3.5 w-3.5" /> {t('ds.reportComplete')}</Badge>
          <p className="label-mono mt-4 text-muted">[ {t('ds.reportName')} ]</p>
          <h1 className="mt-1.5 text-[32px] leading-[1.04] tracking-[-0.04em] sm:text-[46px]"><AccentText text={t('results.profileTitle', { name: data.profile.name })} n={2} /></h1>
          {data.profile.segment && <p className="mt-2 text-muted">{pick(data.profile.segment)}{data.profile.city ? ` · ${data.profile.city}` : ''}</p>}
        </div>
        <div className="flex gap-2" data-pdf-skip>
          <Button variant="secondary" onClick={onPdf} loading={pdfBusy}>
            {!pdfBusy && <Download className="h-4 w-4" />} {pdfBusy ? t('ds.downloading') : t('ds.download')}
          </Button>
        </div>
      </div>
      <dl className="relative mt-6 grid grid-cols-2 gap-3 border-t border-line pt-5 text-sm">
        {[[t('ds.reportDate'), date], [t('ds.reportId'), reportId]].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{k}</dt>
            <dd className="mt-0.5 truncate font-display font-semibold text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function SectionNav({ active }: { active: SectionKey }) {
  const { t } = useT()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-k="${active}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [active])
  return (
    <div className="sticky top-[calc(4.75rem+env(safe-area-inset-top)+6px)] z-20 -mx-4 border-y border-line bg-bg/92 px-4 py-2 backdrop-blur-xl sm:mx-0 sm:rounded-full sm:border sm:bg-surface/90" data-pdf-skip>
      <div ref={ref} className="scrollbar-none flex gap-1 overflow-x-auto">
        {SECTIONS.map((s, i) => (
          <a
            key={s}
            data-k={s}
            href={`#r-${s}`}
            onClick={(e) => jumpTo(e, `r-${s}`)}
            className={cn(
              'relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors',
              active === s ? 'text-contrast-fg dark:text-primary-fg' : 'text-muted hover:text-fg',
            )}
          >
            {active === s && <motion.span layoutId="report-nav" className="absolute inset-0 rounded-full bg-contrast dark:bg-primary dark:shadow-primary" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative tabular opacity-70">{i + 1}</span>
            <span className="relative">{t(`ds.sec.${s}`)}</span>
          </a>
        ))}
      </div>
    </div>
  )
}

/* ---------- Sections ---------- */

function ProfileGrid({ data }: { data: R }) {
  const { t, pick } = useT()
  const p = data.profile
  // The central business profile: the same details every studio uses.
  const rows: [string, string | null | undefined][] = [
    [t('results.fields.shop'), p.shop_name],
    [t('results.fields.business'), pick(p.segment)],
    [t('results.fields.location'), p.city],
    [t('results.fields.stage'), p.stage],
    [t('results.fields.products'), p.products],
    [t('results.fields.customers'), p.customers],
    [t('results.fields.channels'), p.channels],
    [t('results.fields.skill'), p.skill_level],
    [t('results.fields.goal'), data.daily_goal ? pick(data.daily_goal.title) : ''],
    [t('results.fields.interests'), p.interests],
    [t('results.fields.language'), LANGS.find((l) => l.code === p.language)?.native],
    [t('results.fields.opportunity'), pick(p.opportunity)],
  ]
  return (
    <Card className="grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:grid-cols-3 sm:p-6">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{k}</p>
          <p className="mt-1 font-semibold text-fg text-pretty">{v}</p>
        </div>
      ))}
    </Card>
  )
}

function Summary({ data }: { data: R }) {
  const { t, pick } = useT()
  const s = data.score
  const strong = data.profile.strength
  const weak = data.profile.weakness
  return (
    <div className="space-y-3">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row">
          <ScoreRing value={s.overall} size={164} stroke={14} label={t('results.outOf')} />
          <div className="text-center sm:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">{t('results.scoreTitle')}</p>
            <div className="mt-2"><ScoreLabel label={s.label} /></div>
            <p className="mt-3 max-w-sm text-muted">{t('results.scoreNote')}</p>
            {data.level && (
              <p className="mt-3 max-w-sm rounded-2xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg">
                <span className="font-bold">{t('level.startAs', { level: t(`level.${data.level}.t`) })}</span> {t(`level.${data.level}.report`)}
              </p>
            )}
            <div className="mt-4" data-pdf-skip><ShareScoreButton score={s} name={data.profile.name} /></div>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile tone="brand" icon={<PGauge weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.overall')} value={<>{s.overall}<span className="text-base text-subtle">/100</span></>} />
        {strong && <StatTile tone="leaf" icon={<PTrendUp weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.strongest')} value={s.areas[strong]} sub={t(`areas.${strong}`)} />}
        {weak && <StatTile tone="rose" icon={<PTrendDown weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.weakest')} value={s.areas[weak]} sub={t(`areas.${weak}`)} />}
        <StatTile tone="accent" icon={<PRocket weight="fill" className="h-[18px] w-[18px]" />} label={t('ds.statActions')} value={data.focus.length} sub={pick(data.profile.opportunity) || undefined} />
      </div>
      <Card className="p-4">
        <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('opp.biggest')}</p>
        <p className="mt-1 text-[16px] font-bold text-fg">{data.opportunity.priorities.map((k) => t(`areas.${k}`)).join(' • ')}</p>
        <a href="#r-revenue" onClick={(e) => jumpTo(e, 'r-revenue')} className="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-primary hover:underline" data-pdf-skip>
          {t('opp.scoreCta')} <ArrowRight className="h-4 w-4" />
        </a>
      </Card>
      <AnswerTiles data={data} />
    </div>
  )
}

function AreaCard({ area, value, tag }: { area: AreaKey; value: number; tag?: 'strong' | 'weak' }) {
  const { t } = useT()
  const lv = level(value)
  return (
    <div className="relative overflow-hidden rounded-tile border border-line bg-surface p-4">
      <div className="absolute -right-10 -top-10 hidden h-32 w-32 rounded-full opacity-20 blur-2xl dark:block" style={{ background: AREA_COLOR[area] }} aria-hidden />
      <div className="relative flex items-start justify-between gap-2">
        <AreaDonut area={area} value={value} size={58} />
        <AreaIcon area={area} size="sm" />
      </div>
      <h3 className="relative mt-3 text-[16px]">{t(`areas.${area}`)}</h3>
      <p className="relative text-[11.5px] font-semibold text-subtle">{t('opp.weight', { n: Math.round(AREA_WEIGHTS[area] * 100) })}</p>
      <p className="relative mt-1 text-[13px] leading-snug text-muted">{t(`ds.areaInfo.${area}`)}</p>
      <div className="relative mt-3 flex flex-wrap gap-1.5">
        <Badge tone={levelTone[lv]}>{t(`ds.level.${lv}`)}</Badge>
        {tag === 'strong' && <Badge tone="leaf"><Award className="h-3 w-3" />{t('ds.strongest')}</Badge>}
        {tag === 'weak' && <Badge tone="rose"><Target className="h-3 w-3" />{t('ds.weakest')}</Badge>}
      </div>
    </div>
  )
}

const TILE_ICON = { enquiries: PTray, posting: PMegaphone, followup: PChatTeardropText, repeat: PArrowsClockwise } as const
const TILE_TONE = { good: 'leaf', warn: 'sun', bad: 'rose' } as const

/** Facts from the owner's own answers, so the report reads as "this is you". */
function AnswerTiles({ data }: { data: R }) {
  const { t, pick } = useT()
  if (!data.tiles?.length) return null
  return (
    <div className="mt-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{t('ds.tiles.title')}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {data.tiles.map((tile) => {
          const Icon = TILE_ICON[tile.key]
          return (
            <StatTile
              key={tile.key}
              tone={TILE_TONE[tile.tone]}
              icon={<Icon weight="fill" className="h-[18px] w-[18px]" />}
              label={t(`ds.tiles.${tile.key}`)}
              value={<span className="block font-sans text-[17px] font-semibold leading-snug tracking-normal">{pick(tile.value)}</span>}
            />
          )
        })}
      </div>
    </div>
  )
}

const AVG_FILL = 'repeating-linear-gradient(135deg, var(--line-strong) 0 5px, var(--surface-3) 5px 9px)'

/** You vs similar shops: paired bars per area. Labelled as an estimate until enough pilot owners exist. */
function Benchmark({ data }: { data: R }) {
  const { t } = useT()
  const b = data.benchmark
  const diff = data.score.overall - b.overall
  const verdict = diff > 2 ? t('ds.bench.above', { n: diff }) : diff < -2 ? t('ds.bench.below', { n: -diff }) : t('ds.bench.same')
  const Trend = diff > 2 ? PTrendUp : diff < -2 ? PTrendDown : PEquals
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{t('ds.bench.you')}</p>
            <p className="font-display text-[44px] font-semibold leading-none tracking-[-0.04em] text-fg tabular">{data.score.overall}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{t('ds.bench.avg')}</p>
            <p className="font-display text-[44px] font-semibold leading-none tracking-[-0.04em] text-subtle tabular">{b.overall}</p>
          </div>
        </div>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold', diff > 2 ? 'bg-success-soft text-success' : diff < -2 ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-muted')}>
          <Trend weight="bold" className="h-4 w-4" /> {verdict}
        </span>
      </div>
      <div className="mt-6 space-y-4">
        {AREA_KEYS.map((k, i) => {
          const you = data.score.areas[k] ?? 0
          const avg = b.areas[k] ?? 0
          return (
            <div key={k} className="grid grid-cols-[minmax(0,9.5rem)_1fr] items-center gap-3 sm:grid-cols-[12rem_1fr]">
              <div className="flex min-w-0 items-center gap-2">
                <AreaIcon area={k} size="sm" />
                <span className="truncate text-[13.5px] font-medium text-fg">{t(`areas.${k}`)}</span>
              </div>
              <div className="space-y-1.5">
                {[{ v: you, mine: true }, { v: avg, mine: false }].map((row) => (
                  <div key={String(row.mine)} className="flex items-center gap-2">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: row.mine ? AREA_COLOR[k] : AVG_FILL }}
                        initial={{ width: 0 }} whileInView={{ width: `${row.v}%` }} viewport={{ once: true }}
                        transition={{ duration: 1, delay: 0.1 + i * 0.07, ease: EASE }}
                      />
                    </div>
                    <span className={cn('w-7 text-right text-[12.5px] font-semibold tabular', row.mine ? 'text-fg' : 'text-subtle')}>{row.v}</span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-primary" /> {t('ds.bench.you')}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full" style={{ background: AVG_FILL }} /> {t('ds.bench.avg')}</span>
        <span className="basis-full text-subtle">{b.source === 'pilot' ? t('ds.bench.pilot', { n: b.owners }) : t('ds.bench.estimate', { min: 20 })}</span>
      </div>
    </Card>
  )
}

/** Projected score over the next 4 weeks if the plan is followed, plus the areas that move most. */
function Growth({ data }: { data: R }) {
  const { t, tl } = useT()
  const pts = data.projection.points.map((p) => p.overall)
  const labels = tl<string[]>('ds.projLabels')
  const gain = pts[pts.length - 1] - pts[0]
  const movers = AREA_KEYS
    .map((k) => ({ k, from: data.score.areas[k] ?? 0, to: data.projection.areas[k] ?? 0 }))
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, 3)
  return (
    <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
        <div className="relative flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{t('ds.projSub')}</p>
          <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-1 font-display text-sm font-semibold text-success tabular">{pts[0]} → {pts[pts.length - 1]}</span>
        </div>
        <GrowthChart
          className="relative mt-2 pt-12"
          fan
          points={pts.map((v, i) => ({ value: v, tag: i === pts.length - 1 ? `${labels[labels.length - 1]}: ${v}` : undefined }))}
          xLabels={labels}
          bubble={{ value: t('ds.projBubble', { n: gain }), label: `${labels[0]} ${pts[0]}` }}
        />
        <p className="relative mt-2 text-[12px] text-subtle">{t('ds.projNote')}</p>
      </Card>
      <Card className="p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{t('ds.movesMost')}</p>
        <ul className="mt-4 space-y-4">
          {movers.map(({ k, from, to }) => (
            <li key={k} className="flex items-center gap-3">
              <AreaIcon area={k} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-fg">{t(`areas.${k}`)}</p>
                <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3">
                  <motion.div
                    className="absolute inset-y-0 left-0 rounded-full opacity-35" style={{ background: AREA_COLOR[k] }}
                    initial={{ width: 0 }} whileInView={{ width: `${to}%` }} viewport={{ once: true }} transition={{ duration: 1.1, delay: 0.3, ease: EASE }}
                  />
                  <motion.div
                    className="absolute inset-y-0 left-0 rounded-full" style={{ background: AREA_COLOR[k] }}
                    initial={{ width: 0 }} whileInView={{ width: `${from}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: EASE }}
                  />
                </div>
              </div>
              <span className="shrink-0 font-display text-[15px] font-semibold tabular text-fg">{from}<span className="mx-1 text-subtle">→</span><span className="text-success">{to}</span></span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function Focus({ data }: { data: R }) {
  const { t, pick } = useT()
  return (
    <div className="space-y-3">
      {data.focus.map((f, i) => (
        <Card key={f.key} className="relative flex gap-4 overflow-hidden p-5">
          <span className="absolute inset-y-0 left-0 w-1" style={{ background: AREA_COLOR[f.area] }} aria-hidden />
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-display text-lg font-bold text-white" style={{ background: AREA_COLOR[f.area] }}>{i + 1}</span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{t('ds.priority', { n: i + 1 })} · {t(`areas.${f.area}`)}</p>
            <h3 className="mt-1 text-lg">{pick(f.title)}</h3>
            <p className="mt-1 text-muted">{pick(f.body)}</p>
          </div>
        </Card>
      ))}
      {data.avoid_ads && (
        <div className="flex gap-3 rounded-tile border border-warning/30 bg-warning-soft p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="font-semibold text-fg">{t('results.avoidTitle')}</p>
            <p className="mt-1 text-muted">{t('results.avoidBody')}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function AiGroups() {
  const { tl } = useT()
  const icons = [PMegaphone, PHandbag, PGearSix, PChatTeardropText]
  const colors = ['var(--a-social)', 'var(--a-followup)', 'var(--a-online)', 'var(--a-offers)']
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {tl<{ t: string; items: string[] }[]>('results.aiGroups').map((g, i) => {
        const Icon = icons[i]
        return (
          <Card key={g.t} className="p-5">
            <div className="flex items-center gap-3">
              <IconTile icon={Icon} color={colors[i]} size="md" />
              <h3 className="text-lg">{g.t}</h3>
            </div>
            <ul className="mt-3 space-y-1.5">
              {g.items.map((it) => (
                <li key={it} className="flex items-center gap-2 text-[15px] text-fg"><Check className="h-4 w-4 shrink-0 text-success" />{it}</li>
              ))}
            </ul>
          </Card>
        )
      })}
    </div>
  )
}

export function ToolsList({ tools }: { tools: R['tools'] }) {
  const { t, pick } = useT()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {tools.map((tool) => (
        <Card key={tool.name} className={cn('flex flex-col p-5', tool.status === 'later' && 'border-dashed opacity-80')}>
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg">{tool.name}</h3>
            <Badge tone={tool.status === 'later' ? 'sun' : 'leaf'}>{tool.status === 'later' ? t('results.later') : t('results.startNow')}</Badge>
          </div>
          <p className="mt-1.5 text-sm"><span className="font-semibold text-primary">{t('results.bestFor')}</span> <span className="text-fg">{pick(tool.best_for)}</span></p>
          <p className="mt-1 flex-1 text-[15px] text-muted">{pick(tool.description)}</p>
          {tool.url && tool.status !== 'later' && (
            <a href={tool.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-surface-2 px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
              {tool.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </Card>
      ))}
    </div>
  )
}

function Plan({ data }: { data: R }) {
  const { t, pick } = useT()
  return (
    <div className="space-y-3">
      <ol className="relative grid gap-3 sm:grid-cols-4">
        {data.plan.weeks.map((w) => {
          const n = data.plan.lessons.filter((l) => l.week === w.number).length
          return (
            <li key={w.number}>
              <Card className="h-full p-4">
                <div className="flex items-center gap-2">
                  <IconTile icon={PCalendarDots} tone="brand" size="md" />
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">{t('common.week', { n: w.number })}</p>
                </div>
                <p className="mt-2 font-display font-semibold leading-snug text-fg">{pick(w.title)}</p>
                {n > 0 && <p className="mt-1 text-xs text-subtle">{t('ds.lessonsCount', { n })}</p>}
              </Card>
            </li>
          )
        })}
      </ol>
      <Card className="divide-y divide-line">
        <p className="px-5 py-3.5 text-sm font-semibold text-fg">{t('results.planLessons')}</p>
        {data.plan.lessons.map((l) => (
          <div key={l.slug} className="flex items-center gap-3 px-5 py-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-2 font-display text-xs font-bold text-muted">{l.order}</span>
            <span className="flex-1 font-medium text-fg">{pick(l.title)}</span>
            {l.locked ? <Badge tone="brand"><Lock className="h-3 w-3" />{t(`tiers.${l.min_tier}`)}</Badge> : <Badge tone="leaf">{t('common.free')}</Badge>}
          </div>
        ))}
      </Card>
    </div>
  )
}

function NextStep({ data }: { data: R }) {
  const { t, tl, pick } = useT()
  return (
    <div className="relative overflow-hidden rounded-card border border-primary/40 bg-surface shadow-pop">
      <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl dark:bg-primary/25" aria-hidden />
      <div className="relative p-6 sm:p-8">
        <div className="flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 className="h-4 w-4" /> {t('results.nextDone')}</div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">{t('results.nextEyebrow')}</p>
        <h3 className="mt-1.5 text-[26px] sm:text-[32px]">{t('results.challengeTitle')}</h3>
        <p className="mt-2 text-muted">{t('results.challengeBody')}</p>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {tl<string[]>('results.challengeGets').map((g) => (
            <li key={g} className="flex items-center gap-2 font-medium text-fg"><Sparkles className="h-4 w-4 shrink-0 text-accent" />{g}</li>
          ))}
        </ul>
      </div>
      <ol className="relative grid grid-cols-1 border-t border-line bg-surface-2/60 sm:grid-cols-2">
        {data.challenge_days.map((d) => (
          <li key={d.day} className="flex items-center gap-3 border-b border-line px-6 py-3 sm:odd:border-r">
            <span className="w-14 shrink-0 rounded-full bg-primary-soft py-1 text-center text-xs font-bold text-primary">{t('common.day', { n: d.day })}</span>
            <span className="text-[15px] font-medium text-fg">{pick(d.title)}</span>
          </li>
        ))}
      </ol>
      <p className="relative py-3 text-center text-sm text-muted">{t('results.tenMin')}</p>
    </div>
  )
}

/** After the free week: the paid plans (Learn step: trial completed -> select plan -> payment -> active). */
function PlansAfter() {
  const { t, pick, pickList } = useT()
  const { data } = useSite()
  if (!data?.plans.length) return null
  return (
    <div className="mt-6">
      <h3 className="text-lg font-bold">{t('results.trialAfter')}</h3>
      <p className="text-sm text-muted">{t('results.trialAfterSub')}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {data.plans.map((p) => (
          <Card key={p.code} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-fg">{pick(p.name)}</p>
              {p.badge && <Badge tone="brand">{pick(p.badge)}</Badge>}
            </div>
            <p className="mt-1 font-display text-2xl font-extrabold text-fg">
              ₹{p.price_inr.toLocaleString('en-IN')}<span className="text-sm font-semibold text-muted">{p.billing === 'monthly' ? t('plans.perMonthShort') : p.billing === 'yearly' ? t('plans.perYearShort') : ''}</span>
              {p.compare_at_inr && <span className="ml-2 text-sm font-semibold text-subtle line-through">₹{p.compare_at_inr.toLocaleString('en-IN')}</span>}
            </p>
            <ul className="mt-3 space-y-1.5">
              {pickList(p.features).slice(0, 4).map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-fg"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{f}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  )
}

/* ---------- Page ---------- */

export default function Results() {
  const { t, lang } = useT()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data, isLoading, isError, refetch } = useResults()
  const { data: me } = useMe()
  const [active, setActive] = useState<SectionKey>('profile')
  const [pdfBusy, setPdfBusy] = useState(false)
  const reportRef = useRef<HTMLDivElement>(null)
  const seen = useRef(new Set<string>())
  const reveal = params.get('step') === 'reveal'
  // Step 3 of the journey: the 7-day free skilling experience starts here, no payment.
  const startTrial = useMutation({
    mutationFn: () => api.post('trial/start'),
    onSuccess: async () => {
      track('trial_started')
      await queryClient.invalidateQueries()
      nav('/app', { replace: true })
    },
    onError: () => toast.error(t('common.errorBody')),
  })

  // Scroll-spy: highlight the section in view and log each one once for the pilot funnel.
  useEffect(() => {
    if (!data || reveal) return
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-section]'))
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const k = e.target.getAttribute('data-section') as SectionKey
          setActive(k)
          if (!seen.current.has(k)) {
            seen.current.add(k)
            track('results_step', { step: k })
          }
        }
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [data, reveal])

  if (isLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (isError || !data) return <FlowLayout><ErrorState onRetry={() => refetch()} /></FlowLayout>

  if (reveal) {
    return (
      <FlowLayout>
        <RevealScreen data={data} onDone={() => setParams({}, { replace: true })} />
      </FlowLayout>
    )
  }

  const created = new Date(data.score.created_at)
  const date = created.toLocaleDateString(lang === 'en' ? 'en-IN' : `${lang}-IN`, { day: 'numeric', month: 'short', year: 'numeric' })
  const reportId = `GR-${String(me?.id ?? 0).padStart(4, '0')}-${created.toISOString().slice(2, 10).replace(/-/g, '')}`

  async function pdf() {
    if (!reportRef.current) return
    setPdfBusy(true)
    try {
      await downloadPdf(reportRef.current, `Growth-Pilot-Report-${reportId}.pdf`)
      track('results_step', { step: 'pdf' })
    } catch {
      toast.error(t('ds.downloadFailed'))
    } finally {
      setPdfBusy(false)
    }
  }

  const strong = data.profile.strength
  const weak = data.profile.weakness
  let n = 0

  return (
    <FlowLayout wide>
      <div className="mx-auto max-w-4xl pb-36">
        <div ref={reportRef} className="space-y-10">
          <ReportHeader data={data} reportId={reportId} date={date} onPdf={pdf} pdfBusy={pdfBusy} />
          <SectionNav active={active} />

          <Section id="profile" n={++n} title={t('ds.sec.profile')}><ProfileGrid data={data} /></Section>
          <Section id="summary" n={++n} title={t('ds.sec.summary')}><Summary data={data} /></Section>
          <Section id="revenue" n={++n} title={t('ds.sec.revenue')} sub={t('opp.sub')}>
            <div className="space-y-3">
              <p className="text-[13.5px] text-muted">{t('opp.principle')}</p>
              <OrderValue opp={data.opportunity} />
              <OpportunityMap opp={data.opportunity} owner />
              <CombinedOpportunity opp={data.opportunity} />
            </div>
          </Section>
          <Section id="actions" n={++n} title={t('ds.sec.actions')}><ActionPlan opp={data.opportunity} /></Section>
          <Section id="progress" n={++n} title={t('ds.sec.progress')} sub={t('opp.progress.sub')}>
            {data.progress ? <ProgressTracker progress={data.progress} /> : <Disclaimer />}
          </Section>
          <Section id="areas" n={++n} title={t('ds.sec.areas')} sub={t('ds.areasSub')}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {AREA_KEYS.map((k) => (
                <AreaCard key={k} area={k} value={data.score.areas[k] ?? 0} tag={k === strong ? 'strong' : k === weak ? 'weak' : undefined} />
              ))}
            </div>
          </Section>
          <Section id="benchmark" n={++n} title={t('ds.sec.benchmark')}><Benchmark data={data} /></Section>
          <Section id="focus" n={++n} title={t('results.focusTitle')} sub={t('results.focusSub')}><Focus data={data} /></Section>
          <Section id="growth" n={++n} title={t('ds.sec.growth')} sub={t('ds.growthSub')}><Growth data={data} /></Section>
          <Section id="ai" n={++n} title={t('results.aiTitle')} sub={t('results.aiSub')}><AiGroups /></Section>
          <Section id="tools" n={++n} title={t('results.toolsTitle')} sub={t('results.toolsSub')}><ToolsList tools={data.tools} /></Section>
          <Section id="plan" n={++n} title={t('results.planTitle')}><Plan data={data} /></Section>
          <Section id="next" n={++n} title={t('ds.sec.next')}><NextStep data={data} /><PlansAfter /></Section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pb-safe pt-6">
        <div className="mx-auto flex max-w-xl flex-col gap-1.5 px-4 pb-3">
          {me?.has_plan || me?.member ? (
            <ButtonLink to="/app" size="xl" variant="glow" block>{t('results.toApp')} <ArrowRight className="h-5 w-5" /></ButtonLink>
          ) : (
            <Button size="xl" variant="glow" block loading={startTrial.isPending} onClick={() => startTrial.mutate()}>
              {t('results.ctaPaywall')} <ArrowRight className="h-5 w-5" />
            </Button>
          )}
          <button onClick={() => nav('/app/me')} className="h-9 text-sm font-semibold text-muted hover:text-fg">{t('results.account')}</button>
        </div>
      </div>
    </FlowLayout>
  )
}
