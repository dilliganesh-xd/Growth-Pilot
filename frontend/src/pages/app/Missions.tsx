import {
  CalendarBlank as PCalendarBlank, ChartLineUp as PChartLineUp, ChatsCircle as PChatsCircle, ChatText as PChatText, CheckSquare as PCheckSquare,
  CoatHanger as PCoatHanger, Camera as PCamera, Dress as PDress, FileText as PFileText, FilmSlate as PFilmSlate, FolderOpen as PFolderOpen,
  HeartStraight as PHeartStraight, Lamp as PLamp, ListChecks as PListChecks, Lock as PLock, Megaphone as PMegaphone, Microphone as PMicrophone,
  PlayCircle as PPlayCircle, SquaresFour as PSquaresFour, Star as PStar, Tag as PTag, Trophy as PTrophy, User as PUser, UserFocus as PUserFocus,
  UsersThree as PUsersThree,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, Copy, Download, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { TaskAction } from '@/components/campaign'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, IconTile, Progress, Skeleton, type AppIcon } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { downloadFile } from '@/lib/poster'
import { queryClient, useMission, useMissions } from '@/lib/queries'
import type { MissionAsset, MissionDetail, MissionRow, MissionStep } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'

export const MISSION_ICONS: Record<string, AppIcon> = {
  hanger: PCoatHanger, dress: PDress, clapper: PFilmSlate, face: PUserFocus, lamp: PLamp, chat: PChatsCircle, heart: PHeartStraight, chart: PChartLineUp,
}
const MISSION_COLORS: Record<string, string> = {
  hanger: 'var(--primary)', dress: 'var(--pink)', clapper: 'var(--a-social)', face: 'var(--accent)',
  lamp: 'var(--a-offers)', chat: 'var(--a-followup)', heart: 'var(--a-repeat)', chart: 'var(--a-ai)',
}
const ASSET_ICONS: Record<string, AppIcon> = {
  file: PFileText, calendar: PCalendarBlank, chat: PChatText, camera: PCamera, user: PUser, grid: PSquaresFour, folder: PFolderOpen,
  play: PPlayCircle, tag: PTag, mic: PMicrophone, list: PListChecks, megaphone: PMegaphone, users: PUsersThree, star: PStar, heart: PHeartStraight,
  check: PCheckSquare, chart: PChartLineUp,
}
const LINKS: Record<NonNullable<MissionAsset['link']>, string> = {
  posters: '/app/studio/posters', campaign: '/app/campaign', month: '/app/month', checkin: '/app/checkin', content: '/app/content',
}

function MissionIcon({ m, size = 'lg' }: { m: Pick<MissionRow, 'icon' | 'state'>; size?: 'md' | 'lg' }) {
  if (m.state === 'locked') return <IconTile icon={PLock} tone="muted" size={size} />
  return <IconTile icon={MISSION_ICONS[m.icon] ?? PTrophy} color={MISSION_COLORS[m.icon]} size={size} />
}

function StateBadge({ m }: { m: MissionRow }) {
  const { t } = useT()
  if (m.state === 'done') return <Badge tone="leaf"><Check className="h-3.5 w-3.5" strokeWidth={3} />{t('missions.done')}</Badge>
  if (m.state === 'open') return <Badge tone="brand">{t('missions.thisWeek')}</Badge>
  return <Badge tone="muted">{t('common.locked')}</Badge>
}

/** Weekly Missions: 8 weeks, one finished result and an asset pack every week. */
export default function Missions() {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = useMissions()
  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  return (
    <div className="space-y-4 pb-6">
      <PageHeader title={t('missions.title')} sub={t('missions.sub')} />
      {data.available ? (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3 text-sm font-semibold">
            <span>{t('missions.progress', { n: data.done_count, total: data.total })}</span>
            <Link to="/app/me" className="text-primary hover:underline">{t(`missions.level.${data.level}`)}</Link>
          </div>
          <Progress value={(data.done_count / Math.max(1, data.total)) * 100} tone="leaf" className="mt-2" />
          <p className="mt-3 text-sm text-muted">{t(`missions.levelNote.${data.level}`)}</p>
        </Card>
      ) : (
        <Card className="flex items-start gap-4 border-primary/30 bg-primary-soft/40 p-5">
          <IconTile icon={PTrophy} tone="brand" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-fg">{t('missions.needGrowth')}</p>
            <p className="mt-1 text-sm text-muted">{t('missions.needGrowthBody')}</p>
            <ButtonLink to="/plans" size="sm" className="mt-3">{t('home.unlockCta')}</ButtonLink>
          </div>
        </Card>
      )}
      <ol className="space-y-2.5">
        {data.missions.map((m) => (
          <li key={m.number}>
            <Link to={`/app/missions/${m.number}`} className="group block">
              <Card className={cn('flex items-start gap-4 p-5 transition-shadow group-hover:shadow-pop', m.state === 'done' && 'bg-success-soft/30', m.state === 'locked' && 'opacity-75')}>
                <MissionIcon m={m} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="label-mono text-subtle">{t('common.week', { n: m.number })}</p>
                    <StateBadge m={m} />
                  </div>
                  <h2 className="mt-0.5 font-bold leading-snug text-fg">{pick(m.title)}</h2>
                  {m.subtitle && <p className="text-xs font-semibold uppercase tracking-wide text-subtle">{pick(m.subtitle)}</p>}
                  <p className="mt-1 text-sm text-muted">{pick(m.goal)}</p>
                  {m.state === 'open' && m.steps_total > 0 && (
                    <>
                      <Progress value={(m.steps_done / m.steps_total) * 100} tone="leaf" className="mt-3" />
                      <p className="mt-1.5 text-xs font-semibold text-muted">{t('missions.steps', { n: m.steps_done, total: m.steps_total })}</p>
                    </>
                  )}
                  {m.state !== 'open' && <p className="mt-2 text-xs font-semibold text-subtle">{t('missions.packCount', { n: m.asset_titles.length })}</p>}
                </div>
                <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted" />
              </Card>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

function useMissionAction(n: number) {
  const { t } = useT()
  const errText = useErrorText()
  return useMutation({
    mutationFn: ({ path, body }: { path: 'learned' | 'check' | 'done'; body?: Record<string, unknown> }) => api.post<MissionDetail>(`missions/${n}/${path}`, body ?? {}),
    onSuccess: (m) => {
      queryClient.setQueryData(['mission', n], m)
      ;['missions', 'home'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }))
      if (m.just_completed) {
        toast.success(t('missions.finishedToast', { n }))
        if (m.next) queryClient.invalidateQueries({ queryKey: ['mission', m.next] })
      }
    },
    onError: (e) => toast.error(errText(e)),
  })
}

function StepCard({ n, step, blocked, busy, onToggle }: { n: number; step: MissionStep; blocked: boolean; busy: boolean; onToggle: () => void }) {
  const { t, pick } = useT()
  const done = step.done || step.skipped
  return (
    <Card className={cn('p-4', done && 'bg-success-soft/40')}>
      <div className="flex items-start gap-3">
        <button type="button" role="checkbox" aria-checked={done} aria-label={pick(step.title)} disabled={busy || blocked || step.skipped} onClick={onToggle}
          className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 disabled:cursor-not-allowed',
            done ? 'border-success bg-success text-white' : blocked ? 'border-line' : 'border-line-strong hover:border-primary')}>
          {done && <Check className="h-4 w-4" strokeWidth={3} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className={cn('font-bold', done ? 'text-success line-through decoration-2' : 'text-fg')}>{pick(step.title)}</p>
            {step.skipped && <Badge tone="leaf">{t('missions.youHaveIt')}</Badge>}
            {step.extra && !done && <Badge tone="accent">{t('missions.extra')}</Badge>}
          </div>
          <p className="mt-0.5 text-sm text-muted">{pick(step.why)}</p>
          {!blocked && !step.skipped && (
            <TaskAction item={{ ...step, done: step.done }} params={`mission=${n}&mstep=${step.id}`} source={`mission:${n}`} />
          )}
        </div>
      </div>
    </Card>
  )
}

function download(text: string, name: string, type: string) {
  downloadFile(new Blob([type === 'text/csv' ? `﻿${text}` : text], { type: `${type};charset=utf-8` }), name)
}

function AssetCard({ a, n }: { a: MissionAsset; n: number }) {
  const { t, pick, lang } = useT()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const body = a.body ? pick(a.body) : ''
  const Icon = ASSET_ICONS[a.icon] ?? PFileText
  const slug = pick(a.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `week-${n}`
  if (a.kind === 'link' && a.link) {
    return (
      <Link to={LINKS[a.link]} className="group block">
        <Card className="flex items-center gap-3 p-4 transition-shadow group-hover:shadow-pop">
          <IconTile icon={Icon} tone="accent" size="md" variant="tint" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-fg">{pick(a.title)}</p>
            {a.summary && <p className="text-sm text-muted">{pick(a.summary)}</p>}
          </div>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Card>
      </Link>
    )
  }
  const fmt = (d: string) => new Date(d).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'long' })
  return (
    <Card className="p-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <IconTile icon={Icon} tone="accent" size="md" variant="tint" />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-fg">{pick(a.title)}</p>
          {a.summary && <p className="text-sm text-muted">{pick(a.summary)}</p>}
        </div>
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && a.kind === 'festivals' && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {(a.festivals ?? []).map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="font-semibold text-fg">{pick(f.name)}</span>
              <span className="text-muted">{fmt(f.date)} · {t('missions.inDays', { n: f.days })}</span>
            </li>
          ))}
          {!a.festivals?.length && <li className="py-3 text-sm text-muted">{t('pack.none')}</li>}
        </ul>
      )}
      {open && body && (
        <div className="mt-4 border-t border-line pt-4">
          {a.kind === 'tracker' ? (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <tbody>
                  {body.split('\n').map((row, i) => (
                    <tr key={i} className={cn(i === 0 ? 'bg-surface-2 font-bold text-fg' : 'text-muted', 'border-b border-line last:border-0')}>
                      {row.split(',').map((cell, j) => <td key={j} className="whitespace-nowrap px-2.5 py-2">{cell || ' '}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="whitespace-pre-line rounded-2xl bg-surface-2 p-3.5 text-sm leading-relaxed text-fg">{body}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {a.kind === 'tracker' ? (
              <Button size="sm" variant="secondary" onClick={() => download(body, `${slug}.csv`, 'text/csv')}><Download className="h-4 w-4" /> {t('missions.downloadSheet')}</Button>
            ) : (
              <>
                <Button size="sm" variant="secondary" onClick={async () => { if (await copyText(body)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } }}>
                  {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('studio.copy')}
                </Button>
                {a.kind !== 'prompts' && <Button size="sm" variant="secondary" onClick={() => shareOnWhatsApp(body)}><MessageCircle className="h-4 w-4 text-[#1F9D55]" /> {t('studio.shareWa')}</Button>}
                <Button size="sm" variant="ghost" onClick={() => download(body, `${slug}.txt`, 'text/plain')}><Download className="h-4 w-4" /> {t('missions.download')}</Button>
              </>
            )}
          </div>
          {a.kind === 'prompts' && <p className="mt-2 text-xs text-muted">{t('missions.promptsNote')}</p>}
        </div>
      )}
    </Card>
  )
}

/** Intermediate owners: tick what they already have; those steps are skipped. */
function MissionCheck({ m, busy, onDone }: { m: MissionDetail; busy: boolean; onDone: (have: string[]) => void }) {
  const { t, pick } = useT()
  const [have, setHave] = useState<string[]>([])
  const rows = m.steps.filter((s) => s.have)
  return (
    <Card className="space-y-3 border-primary/30 p-5">
      <div>
        <p className="label-mono text-primary">{t('missions.checkLabel')}</p>
        <h2 className="mt-1 text-lg font-bold">{t('missions.checkTitle')}</h2>
        <p className="text-sm text-muted">{t('missions.checkSub')}</p>
      </div>
      {rows.map((s) => {
        const on = have.includes(s.id)
        return (
          <button key={s.id} type="button" role="checkbox" aria-checked={on} onClick={() => setHave((h) => (on ? h.filter((x) => x !== s.id) : [...h, s.id]))}
            className={cn('flex w-full items-center gap-3 rounded-tile border p-3.5 text-left', on ? 'border-fg shadow-[0_0_0_1px_var(--fg)]' : 'border-line hover:border-line-strong')}>
            <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md border-2', on ? 'border-success bg-success text-white' : 'border-line-strong')}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
            <span className="font-semibold text-fg">{pick(s.have!)}</span>
          </button>
        )
      })}
      <Button size="lg" block loading={busy} onClick={() => onDone(have)}>{t(have.length ? 'missions.checkSkip' : 'missions.checkNone', { n: have.length })} <ArrowRight className="h-5 w-5" /></Button>
    </Card>
  )
}

/** Keyed by week, so moving to the next mission starts with fresh screen state. */
export function MissionDetailPage() {
  const n = Number(useParams().n) || 1
  return <MissionScreen key={n} n={n} />
}

function MissionScreen({ n }: { n: number }) {
  const { t, pick, pickList } = useT()
  const nav = useNavigate()
  const { data: m, isLoading, isError, refetch } = useMission(n)
  const act = useMissionAction(n)
  const [showLearn, setShowLearn] = useState(false)

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-48" /><Skeleton className="h-28" /></div>
  if (isError || !m) return <ErrorState onRetry={() => refetch()} />

  const locked = m.state === 'locked'
  const blocked = m.needs === 'learn'
  const learnOpen = m.level === 'beginner' ? !m.learned || showLearn : showLearn
  const phases: ('do' | 'run')[] = ['do', 'run']
  return (
    <div className="space-y-5 pb-6">
      <button type="button" onClick={() => nav('/app/missions')} className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
        <ArrowLeft className="h-4 w-4" /> {t('missions.title')}
      </button>

      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <MissionIcon m={m} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <p className="label-mono text-subtle">{t('missions.weekOf', { n: m.number, total: m.total })}</p>
              <StateBadge m={m} />
            </div>
            <h1 className="mt-1 text-2xl font-extrabold leading-tight">{pick(m.title)}</h1>
            {m.subtitle && <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-subtle">{pick(m.subtitle)}</p>}
          </div>
        </div>
        <p className="mt-4 text-muted"><span className="font-bold text-fg">{t('missions.goal')} </span>{pick(m.goal)}</p>
        <div className="mt-3 flex items-start gap-3 rounded-2xl bg-success-soft/60 p-3.5">
          <PTrophy weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <p className="text-sm"><span className="font-bold text-fg">{t('missions.outcome')} </span><span className="text-fg">{pick(m.outcome)}</span></p>
        </div>
        {!locked && m.steps_total > 0 && (
          <>
            <div className="mt-4 flex items-center justify-between text-sm font-semibold">
              <span>{t('missions.steps', { n: m.steps_done, total: m.steps_total })}</span>
              <span className="text-muted">{t('missions.about', { n: m.minutes })}</span>
            </div>
            <Progress value={(m.steps_done / Math.max(1, m.steps_total)) * 100} tone="leaf" className="mt-2" />
          </>
        )}
      </Card>

      {locked && (
        <Card className="p-5">
          <p className="font-bold">{m.available ? t('missions.lockedBody', { n: m.number - 1 }) : t('missions.needGrowth')}</p>
          {!m.available && <ButtonLink to="/plans" size="sm" className="mt-3">{t('home.unlockCta')}</ButtonLink>}
          <p className="mt-4 text-sm font-semibold text-muted">{t('missions.packInside')}</p>
          <ul className="mt-2 space-y-1.5">
            {m.asset_titles.map((a, i) => (
              <li key={i} className="flex items-center gap-2 text-sm text-fg"><PLock className="h-4 w-4 text-subtle" />{pick(a)}</li>
            ))}
          </ul>
        </Card>
      )}

      {m.state === 'done' && (
        <Card className="flex items-start gap-4 border-success/40 bg-success-soft/50 p-5">
          <IconTile icon={PTrophy} tone="leaf" size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-fg">{t('missions.finishedTitle', { n: m.number })}</p>
            <p className="mt-1 text-sm text-muted">{t('missions.finishedBody')}</p>
            {m.next
              ? <ButtonLink to={`/app/missions/${m.next}`} size="sm" className="mt-3">{t('missions.nextCta', { n: m.next })} <ArrowRight className="h-4 w-4" /></ButtonLink>
              : <ButtonLink to="/app/campaign" size="sm" className="mt-3">{t('missions.allDoneCta')} <ArrowRight className="h-4 w-4" /></ButtonLink>}
          </div>
        </Card>
      )}

      {!locked && m.learn && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{t('missions.learn')}</h2>
            {m.level === 'intermediate' && <Badge tone="muted">{t('missions.optional')}</Badge>}
            {m.level === 'beginner' && m.learned && !showLearn && <button type="button" onClick={() => setShowLearn(true)} className="text-sm font-semibold text-primary">{t('missions.readAgain')}</button>}
            {m.level === 'intermediate' && !showLearn && <button type="button" onClick={() => setShowLearn(true)} className="text-sm font-semibold text-primary">{t('missions.showLearn')}</button>}
          </div>
          {learnOpen && (
            <Card className="space-y-3 p-5">
              <ol className="space-y-3">
                {pickList(m.learn).map((p, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
                    <span className="text-fg">{p}</span>
                  </li>
                ))}
              </ol>
              {m.lesson && (
                m.lesson.lock_day
                  ? <p className="flex items-center gap-2 text-sm text-muted"><BookOpen className="h-4 w-4" />{t('missions.lessonLater', { title: pick(m.lesson.title), n: m.lesson.lock_day })}</p>
                  : <Link to={`/app/learn/${m.lesson.slug}`} className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
                      <BookOpen className="h-4 w-4" />{t(m.lesson.completed ? 'missions.lessonDone' : 'missions.lesson', { title: pick(m.lesson.title), n: m.lesson.minutes })}
                    </Link>
              )}
              {blocked && <Button size="lg" block loading={act.isPending} onClick={() => act.mutate({ path: 'learned' })}>{t('missions.learnedCta')} <ArrowRight className="h-5 w-5" /></Button>}
            </Card>
          )}
        </section>
      )}

      {!locked && m.needs === 'check' && <MissionCheck m={m} busy={act.isPending} onDone={(have) => act.mutate({ path: 'check', body: { have } })} />}

      {!locked && m.needs !== 'check' && phases.map((phase) => {
        const steps = m.steps.filter((s) => s.phase === phase)
        if (!steps.length) return null
        return (
          <section key={phase} className="space-y-2.5">
            <div>
              <h2 className="text-lg font-bold">{t(`missions.phase.${phase}.t`)}</h2>
              <p className="text-sm text-muted">{t(`missions.phase.${phase}.d`)}</p>
            </div>
            {blocked && phase === 'do' && <p className="text-sm font-semibold text-muted">{t('missions.learnFirst')}</p>}
            <ol className="space-y-2.5">
              {steps.map((s) => (
                <li key={s.id}><StepCard n={n} step={s} blocked={blocked} busy={act.isPending} onToggle={() => act.mutate({ path: 'done', body: { step: s.id, done: !s.done } })} /></li>
              ))}
            </ol>
          </section>
        )
      })}

      {!locked && m.assets.length > 0 && (
        <section className="space-y-2.5">
          <div>
            <h2 className="text-lg font-bold">{t('missions.pack')}</h2>
            <p className="text-sm text-muted">{t('missions.packSub')}</p>
          </div>
          {m.assets.map((a) => <AssetCard key={a.id} a={a} n={n} />)}
        </section>
      )}
    </div>
  )
}
