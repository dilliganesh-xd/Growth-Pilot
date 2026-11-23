import { BookOpenText as PBookOpenText, Confetti as PConfetti, FlagBanner as PFlagBanner, Lightbulb as PLightbulb, Lock as PLock, Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Sun } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Generator, useErrorText } from '@/components/generator'
import { ErrorState } from '@/components/layout'
import { LessonImage, LessonVideo } from '@/components/lesson-media'
import { DayStrip } from '@/components/roadmap'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, IconTile, Skeleton, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, refreshAll, useChallengeDay, useLesson, usePath, type ChallengeDayData } from '@/lib/queries'
import type { AiKind, PathData } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']
type Tab = 'learn' | 'do'

/** "1 Learn → 2 Do": the whole day in two steps. */
function Tabs({ tab, learnDone, doDone, hasLesson, onPick }: { tab: Tab; learnDone: boolean; doDone: boolean; hasLesson: boolean; onPick: (t: Tab) => void }) {
  const { t } = useT()
  const items: { key: Tab; n: number; label: string; done: boolean }[] = [
    ...(hasLesson ? [{ key: 'learn' as Tab, n: 1, label: t('roadmap.learnTab'), done: learnDone }] : []),
    { key: 'do', n: hasLesson ? 2 : 1, label: t('roadmap.doTab'), done: doDone },
  ]
  return (
    <div className={cn('grid gap-2 rounded-full border border-line bg-surface p-1.5 shadow-card', hasLesson ? 'grid-cols-2' : 'grid-cols-1')} role="tablist">
      {items.map((it) => (
        <button key={it.key} type="button" role="tab" aria-selected={tab === it.key} onClick={() => onPick(it.key)}
          className={cn('flex h-11 items-center justify-center gap-2 rounded-full text-[15px] font-bold transition-colors',
            tab === it.key ? 'bg-primary text-white shadow-primary' : 'text-muted hover:text-fg')}>
          <span className={cn('grid h-6 w-6 place-items-center rounded-full text-xs',
            it.done ? 'bg-success text-white' : tab === it.key ? 'bg-white/25 text-white' : 'bg-surface-3 text-muted')}>
            {it.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : it.n}
          </span>
          {it.label}
        </button>
      ))}
    </div>
  )
}

/** Step 1: the day's short lesson, right here. One button at the end moves on to doing it. */
function LearnStep({ data, onLearned, busy }: { data: ChallengeDayData; onLearned: () => void; busy: boolean }) {
  const { t, pick, pickList } = useT()
  const lesson = data.lesson!
  const { data: les, isLoading } = useLesson(lesson.slug)
  if (isLoading || !les) return <div className="space-y-3"><Skeleton className="h-40" /><Skeleton className="h-52" /></div>
  return (
    <div className="space-y-4">
      <Card className="p-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
          <PBookOpenText weight="fill" className="h-4 w-4" />{pick(les.title)}
          <span className="inline-flex items-center gap-1 normal-case tracking-normal text-muted"><Clock className="h-3.5 w-3.5" />{t('common.min', { n: lesson.minutes })}</span>
        </p>
        <p className="mt-3 text-xl font-bold leading-snug text-fg">{pick(les.why)}</p>
        <p className="mt-3 text-[17px] text-fg/85">{pick(les.idea)}</p>
      </Card>
      {les.image && <LessonImage src={les.image} alt={pick(les.image_alt) || pick(les.title)} />}
      {les.video_url && <LessonVideo url={les.video_url} title={pick(les.title)} />}
      <Card className="p-6">
        <p className="flex items-center gap-3 font-bold"><IconTile icon={PLightbulb} tone="sun" size="sm" />{t('learn.points')}</p>
        <ol className="mt-4 space-y-3">
          {pickList(les.points).map((p, i) => (
            <li key={p} className="flex items-start gap-3 text-[16px] text-fg">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>{p}
            </li>
          ))}
        </ol>
      </Card>
      {les.examples.length > 0 && (
        <Card className="p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-success">{t('learn.examples')}</p>
          <ul className="mt-3 space-y-2.5">
            {les.examples.slice(0, 3).map((ex, i) => (
              <li key={i} className="flex items-start gap-3 rounded-2xl border border-line p-3.5">
                <Badge tone="brand" className="mt-0.5 shrink-0">{pick(ex.tag)}</Badge>
                <span className="text-[15px] font-medium text-fg">{pick(ex.text)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="sticky bottom-24 z-10 lg:bottom-4">
        <Button size="lg" block loading={busy} onClick={onLearned} className="shadow-pop">
          {t(lesson.completed ? 'roadmap.toDo' : 'roadmap.learnedCta')} <ArrowRight className="h-5 w-5" />
        </Button>
      </div>
      <p className="text-center text-sm">
        <Link to={`/app/learn/${lesson.slug}?day=${data.day}`} className="font-semibold text-primary hover:underline">{t('roadmap.fullLesson')}</Link>
      </p>
    </div>
  )
}

/** Step 2: do it for the business. Steps to tick, the AI helper, then "Mark the day done". */
function DoStep({ data, blocked, onLearn }: { data: ChallengeDayData; blocked: boolean; onLearn: () => void }) {
  const { t, pick, pickList } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const [checked, setChecked] = useState<number[]>([])
  const [note, setNote] = useState('')
  const kind = data.ai_kind as AiKind
  const isDone = data.status === 'done'
  const done = useMutation({
    mutationFn: () => api.post<PathData>(`challenge/${data.day}/done`, { note }),
    onSuccess: async () => {
      toast.success(t('challenge.doneToast', { day: data.day }))
      await refreshAll()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (blocked) {
    return (
      <Card className="p-8 text-center">
        <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
        <h2 className="mt-4 text-xl font-extrabold">{t('roadmap.learnFirstTitle')}</h2>
        <p className="mt-1 text-muted">{t('roadmap.learnFirstBody')}</p>
        <Button size="lg" className="mt-5" onClick={onLearn}>{t('roadmap.goLearn')} <ArrowRight className="h-5 w-5" /></Button>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card className="flex gap-3 p-5">
        <IconTile icon={PFlagBanner} tone="leaf" size="md" />
        <div>
          <h2 className="font-bold">{t('roadmap.goal')}</h2>
          <p className="mt-1 text-fg">{pick(data.result)}</p>
          <p className="mt-1 text-sm text-muted">{pick(data.why)}</p>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-bold">{t('challenge.steps')}</h2>
        <ul className="mt-3 space-y-2">
          {pickList(data.steps).map((s, i) => {
            const on = isDone || checked.includes(i)
            return (
              <li key={s}>
                <button type="button" role="checkbox" aria-checked={on} disabled={isDone}
                  onClick={() => setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]))}
                  className={cn('flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors', on ? 'bg-success-soft' : 'hover:bg-surface-2')}>
                  <span className={cn('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2', on ? 'border-success bg-success text-white' : 'border-line-strong')}>
                    {on ? <Check className="h-4 w-4" strokeWidth={3} /> : <span className="text-xs font-bold text-subtle">{i + 1}</span>}
                  </span>
                  <span className={cn('text-[16px]', on ? 'text-success' : 'text-fg')}>{s}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      {kind && (
        <Card className="border-primary-soft p-5">
          <h2 className="mb-3 flex items-center gap-3 font-bold"><IconTile icon={PSparkle} tone="brand" size="sm" />{t('challenge.aiHelper')}</h2>
          <Generator kind={kind} source={`challenge:${data.day}`} placeholder={t(`studio.kinds.${kind}.p`)} buttonLabel={pick(data.ai_label)}
            optional={OPTIONAL_TOPIC.includes(kind)} />
        </Card>
      )}

      {data.status === 'open' && (
        <Card className="space-y-3 p-5">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('challenge.notePlaceholder')} maxLength={300} aria-label={t('challenge.notePlaceholder')} />
          <Button size="lg" block variant="success" loading={done.isPending} onClick={() => done.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('challenge.markDone', { day: data.day })}
          </Button>
        </Card>
      )}
      {isDone && <Button variant="ghost" block onClick={() => nav('/app/plan')}>{t('roadmap.seeRoad')}</Button>}
    </div>
  )
}

/** Shown once the day is done: well done, and what opens next. */
function DayDone({ data, path }: { data: ChallengeDayData; path: PathData | undefined }) {
  const { t, pick } = useT()
  const next = path?.weeks.flatMap((w) => w.days).find((d) => d.day === data.next_day)
  return (
    <Card className="border-success/30 bg-success-soft/60 p-6 text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success text-white">
        <PConfetti weight="fill" className="h-8 w-8" />
      </motion.div>
      <h2 className="mt-4 text-xl font-extrabold">{t('roadmap.dayDone', { n: data.day })}</h2>
      {data.note && <p className="mt-1 text-sm text-muted">"{data.note}"</p>}
      {next?.status === 'open' && (
        <ButtonLink to={`/app/challenge/${next.day}`} size="lg" className="mt-4">{t('challenge.nextDay', { day: next.day })} <ArrowRight className="h-5 w-5" /></ButtonLink>
      )}
      {next?.status === 'tomorrow' && <p className="mt-2 flex items-center justify-center gap-2 font-semibold text-fg"><Sun className="h-4 w-4 text-warning" />{t('roadmap.nextTomorrow', { n: next.day, title: pick(next.title) })}</p>}
      {next?.plan_locked && <ButtonLink to="/plans" size="lg" className="mt-4">{t('home.unlockCta')}</ButtonLink>}
    </Card>
  )
}

/** One day of the path: a road of all days on top, then Learn (the lesson) and Do (the task). */
export default function ChallengeDay() {
  const day = Number(useParams().day)
  return <DayScreen key={day} day={day} />
}

function DayScreen({ day }: { day: number }) {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = useChallengeDay(day)
  const path = usePath()
  const errText = useErrorText()
  const [picked, setPicked] = useState<Tab | null>(null)

  const learned = useMutation({
    mutationFn: async () => {
      const lesson = data!.lesson!
      if (!lesson.completed) await api.post(`learn/${lesson.slug}/progress`, { step: 2, complete: true })
    },
    onSuccess: async () => {
      await Promise.all(['challenge', 'path', 'learn', 'home'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })))
      setPicked('do')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-12 w-3/4" /><Skeleton className="h-12" /><Skeleton className="h-60" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const lesson = data.lesson
  const isDone = data.status === 'done'
  // Beginners learn first; intermediate owners may skip the lesson.
  const needsLesson = !!lesson && !lesson.completed && !lesson.optional
  const tab: Tab = picked ?? (lesson && !lesson.completed && !isDone ? 'learn' : 'do')
  const canAct = data.unlocked && (data.status === 'open' || isDone)

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center justify-between">
        <Link to="/app/plan" className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
          <ArrowLeft className="h-4 w-4" /> {t('roadmap.road')}
        </Link>
        <span className="text-sm font-semibold text-muted">{t('path.dayOf', { n: data.day, total: data.total_days })}</span>
      </div>

      {path.data && <DayStrip path={path.data} day={day} />}

      <div>
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-bold uppercase tracking-wide text-primary">
          {t('common.day', { n: data.day })} · {t('common.week', { n: data.week })}
          <span className="inline-flex items-center gap-1 normal-case tracking-normal text-muted"><Clock className="h-3.5 w-3.5" />{t('common.min', { n: data.minutes })}</span>
        </p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{pick(data.title)}</h1>
      </div>

      {!data.unlocked ? (
        <Card className="p-6 text-center">
          <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
          <p className="mt-3 text-muted">{t('path.lockedBody')}</p>
          <ButtonLink to="/plans" className="mt-4">{t('home.unlockCta')}</ButtonLink>
        </Card>
      ) : data.status === 'locked' ? (
        <Card className="p-6 text-center">
          <IconTile icon={PLock} tone="muted" size="xl" className="mx-auto" />
          <p className="mt-3 font-semibold text-muted">{t('challenge.lockedDay')}</p>
        </Card>
      ) : data.status === 'tomorrow' ? (
        <Card className="flex items-start gap-3 border-warning-soft bg-warning-soft p-5 text-warning">
          <Sun className="mt-0.5 h-5 w-5 shrink-0" /> {t('challenge.tomorrowNote')}
        </Card>
      ) : null}

      {isDone && <DayDone data={data} path={path.data} />}

      {canAct && (
        <>
          <Tabs tab={tab} hasLesson={!!lesson} learnDone={!!lesson?.completed} doDone={isDone} onPick={setPicked} />
          {lesson?.optional && !lesson.completed && tab === 'learn' && <p className="-mt-2 text-center text-sm text-muted">{t('roadmap.optionalNote')}</p>}
          <div key={tab} className="animate-fade-up">
            {tab === 'learn' && lesson
              ? <LearnStep data={data} busy={learned.isPending} onLearned={() => learned.mutate()} />
              : <DoStep data={data} blocked={needsLesson && !isDone} onLearn={() => setPicked('learn')} />}
          </div>
        </>
      )}
    </div>
  )
}
