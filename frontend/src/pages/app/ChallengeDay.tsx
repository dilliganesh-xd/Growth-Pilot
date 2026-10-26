import { BookOpenText as PBookOpenText, FlagBanner as PFlagBanner, Lightbulb as PLightbulb, Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Sun } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Generator, useErrorText } from '@/components/generator'
import { ErrorState } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, IconTile, Skeleton, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll, useChallengeDay } from '@/lib/queries'
import type { AiKind, PathData } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']

/** A small "Step 1 / Step 2" label so the day reads as learn first, then do. */
function StepLabel({ n, label, done }: { n: number; label: string; done?: boolean }) {
  return (
    <p className={cn('flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em]', done ? 'text-success' : 'text-primary')}>
      <span className={cn('grid h-6 w-6 place-items-center rounded-full text-[12px] text-white', done ? 'bg-success' : 'bg-primary')}>
        {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : n}
      </span>
      {label}
    </p>
  )
}

/** One day of the path: its short lesson (if any), then its task. */
export default function ChallengeDay() {
  const { day: dayParam } = useParams()
  const day = Number(dayParam)
  const { t, pick, pickList } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data, isLoading, isError, refetch } = useChallengeDay(day)
  const [checked, setChecked] = useState<number[]>([])
  const [note, setNote] = useState('')

  const done = useMutation({
    mutationFn: () => api.post<PathData>(`challenge/${day}/done`, { note }),
    onSuccess: async (path) => {
      toast.success(t('challenge.doneToast', { day }))
      await refreshAll()
      nav(path.current?.status === 'open' ? `/app/challenge/${path.current.day}` : '/app/plan')
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-40" /><Skeleton className="h-12 w-3/4" /><Skeleton className="h-40" /><Skeleton className="h-60" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const steps = pickList(data.steps)
  const kind = data.ai_kind as AiKind
  const isDone = data.status === 'done'
  const lesson = data.lesson
  // Intermediate owners may skip the lesson; beginners learn first.
  const needsLesson = !!lesson && !lesson.completed && !lesson.optional
  const canAct = data.unlocked && (data.status === 'open' || isDone)

  return (
    <div className="space-y-4 pb-6">
      <Link to="/app/plan" className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
        <ArrowLeft className="h-4 w-4" /> {t('path.back')}
      </Link>

      <div>
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-bold uppercase tracking-wide text-success">
          {t('path.dayOf', { n: data.day, total: data.total_days })} · {t('common.week', { n: data.week })}
          <span className="inline-flex items-center gap-1 text-muted"><Clock className="h-3.5 w-3.5" />{t('common.min', { n: data.minutes })}</span>
        </p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{pick(data.title)}</h1>
      </div>

      {!data.unlocked ? (
        <Card className="p-5">
          <p className="text-muted">{t('path.lockedBody')}</p>
          <ButtonLink to="/plans" size="sm" className="mt-3">{t('home.unlockCta')}</ButtonLink>
        </Card>
      ) : data.status === 'locked' ? (
        <Card className="p-5 text-muted">{t('challenge.lockedDay')}</Card>
      ) : null}
      {data.status === 'tomorrow' && (
        <Card className="flex items-start gap-3 border-warning-soft bg-warning-soft p-5 text-warning">
          <Sun className="mt-0.5 h-5 w-5 shrink-0" /> {t('challenge.tomorrowNote')}
        </Card>
      )}

      {lesson && (
        <Card className={cn('p-5', !lesson.completed && canAct && 'border-primary/30 ring-2 ring-primary-soft')}>
          <div className="flex items-center justify-between gap-2">
            <StepLabel n={1} label={t('path.stepLearn')} done={lesson.completed} />
            {lesson.optional && !lesson.completed && <span className="rounded-full bg-surface-3 px-2.5 py-0.5 text-xs font-semibold text-muted">{t('path.optional')}</span>}
          </div>
          <div className="mt-3 flex items-center gap-4">
            <IconTile icon={PBookOpenText} tone="brand" size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-fg">{pick(lesson.title)}</p>
              <p className="flex items-center gap-1 text-sm text-muted"><Clock className="h-3.5 w-3.5" />{t('common.min', { n: lesson.minutes })}</p>
            </div>
          </div>
          {canAct && (lesson.completed ? (
            <ButtonLink to={`/app/learn/${lesson.slug}?day=${day}`} variant="ghost" size="sm" className="mt-3">{t('path.readAgain')}</ButtonLink>
          ) : (
            <ButtonLink to={`/app/learn/${lesson.slug}?day=${day}`} size="lg" block className="mt-4" variant={lesson.optional ? 'secondary' : 'primary'}>
              {t('path.startLesson')} <ArrowRight className="h-5 w-5" />
            </ButtonLink>
          ))}
        </Card>
      )}

      <div className={cn('space-y-4 transition-opacity', needsLesson && 'opacity-60')}>
        {lesson && <StepLabel n={2} label={t('path.stepDo')} done={isDone} />}

        <Card className="flex gap-3 p-5">
          <IconTile icon={PLightbulb} tone="sun" size="md" />
          <div>
            <h2 className="font-bold">{t('challenge.why')}</h2>
            <p className="mt-1 text-muted">{pick(data.why)}</p>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold">{t('challenge.steps')}</h2>
          <ul className="mt-3 space-y-2">
            {steps.map((s, i) => {
              const on = isDone || checked.includes(i)
              return (
                <li key={s}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]))}
                    className={cn('flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors', on ? 'bg-success-soft' : 'hover:bg-surface-2')}
                  >
                    <span className={cn('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2', on ? 'border-success bg-success text-white' : 'border-line-strong')}>
                      {on && <Check className="h-4 w-4" strokeWidth={3} />}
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
            <Generator
              kind={kind}
              source={`challenge:${day}`}
              placeholder={t(`studio.kinds.${kind}.p`)}
              buttonLabel={pick(data.ai_label)}
              optional={OPTIONAL_TOPIC.includes(kind)}
            />
          </Card>
        )}

        <Card className="flex gap-3 p-5">
          <IconTile icon={PFlagBanner} tone="leaf" size="md" />
          <div>
            <h2 className="font-bold">{t('challenge.result')}</h2>
            <p className="mt-1 text-muted">{pick(data.result)}</p>
          </div>
        </Card>
      </div>

      {data.status === 'open' && data.unlocked && (
        <Card className="space-y-3 p-5">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('challenge.notePlaceholder')} maxLength={300} aria-label={t('challenge.notePlaceholder')} />
          <Button size="lg" block variant="success" loading={done.isPending} disabled={needsLesson} onClick={() => done.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('challenge.markDone', { day })}
          </Button>
          {needsLesson && <p className="text-center text-sm text-muted">{t('path.lessonNeeded')}</p>}
        </Card>
      )}

      {isDone && (
        <div className="flex flex-col items-center gap-3 rounded-card bg-success-soft p-5 text-center">
          <p className="flex items-center gap-2 font-bold text-success"><CheckCircle2 className="h-5 w-5" />{t('challenge.status.done')}</p>
          {data.note && <p className="text-sm text-muted">"{data.note}"</p>}
          {data.next_day && (
            <ButtonLink to={`/app/challenge/${data.next_day}`} variant="secondary">{t('challenge.nextDay', { day: data.next_day })} <ArrowRight className="h-4 w-4" /></ButtonLink>
          )}
        </div>
      )}
    </div>
  )
}
