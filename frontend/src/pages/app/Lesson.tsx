import { Confetti as PConfetti } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Bookmark, Check, CheckCircle2, Clock, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Generator, useErrorText } from '@/components/generator'
import { ErrorState } from '@/components/layout'
import { LessonImage, LessonVideo } from '@/components/lesson-media'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, Chip, Skeleton, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { queryClient, track, useLesson } from '@/lib/queries'
import type { AiKind, GenItem } from '@/lib/types'
import { cn } from '@/lib/utils'
import { BookmarkSimple as PBookmarkSimple, Lightbulb as PLightbulb, Lock as PLock } from '@phosphor-icons/react'

const STEPS = ['learn', 'see', 'try', 'use', 'save'] as const
/** Opened from a day of the path, a lesson is Learn, See and Try only: that day's task is the "use it" part. */
const DAY_STEPS = 3
const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']

function NotOpenCard({ day }: { day: number }) {
  const { t } = useT()
  return (
    <Card className="p-8 text-center">
      <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
      <h1 className="mt-4 text-xl font-extrabold">{t('path.opensOn', { n: day })}</h1>
      <p className="mt-1 text-muted">{t('path.opensOnBody')}</p>
      <ButtonLink to="/app/plan" size="lg" className="mt-5">{t('path.back')} <ArrowRight className="h-5 w-5" /></ButtonLink>
    </Card>
  )
}

function UpgradeCard({ tier }: { tier: string }) {
  const { t } = useT()
  return (
    <Card className="p-8 text-center">
      <IconTile icon={PLock} tone="brand" size="xl" className="mx-auto" />
      <h1 className="mt-4 text-xl font-extrabold">{t('learn.upgradeTitle', { tier: t(`tiers.${tier}`) })}</h1>
      <p className="mt-1 text-muted">{t('learn.upgradeBody')}</p>
      <ButtonLink to="/plans" size="lg" className="mt-5">{t('learn.upgradeCta')} <ArrowRight className="h-5 w-5" /></ButtonLink>
    </Card>
  )
}

export default function Lesson() {
  const { slug = '' } = useParams()
  const { t, pick, pickList } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data, isLoading, isError, error, refetch } = useLesson(slug)
  const [params] = useSearchParams()
  const fromDay = Number(params.get('day')) || null
  const stepCount = fromDay ? DAY_STEPS : STEPS.length
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [items, setItems] = useState<GenItem[]>([])
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    setStep(0)
    setAnswers({})
    setItems([])
    setFinished(false)
  }, [slug])

  const progress = useMutation({
    mutationFn: (body: { step: number; complete?: boolean; quiz_correct?: number }) => api.post(`learn/${slug}/progress`, body),
  })
  const save = useMutation({
    mutationFn: () => api.post('content', { kind: data?.ai_kind, items, source: `lesson:${slug}` }),
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-32" /><Skeleton className="h-10 w-3/4" /><Skeleton className="h-12" /><Skeleton className="h-64" /></div>
  if (isError && error instanceof ApiError && error.status === 402) return <UpgradeCard tier={String(error.data.min_tier ?? 'growth')} />
  if (isError && error instanceof ApiError && error.code === 'lesson_not_open') return <NotOpenCard day={Number(error.data.day)} />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const choices = pickList(data.try_choices)
  const quizDone = data.quiz.every((_, i) => answers[i] !== undefined)
  const correctCount = data.quiz.filter((q, i) => answers[i] === q.correct).length
  const kind = data.ai_kind as AiKind

  function goto(n: number) {
    setStep(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    progress.mutate({ step: n, ...(n === 3 ? { quiz_correct: correctCount } : {}) })
    track('lesson_step', { lesson: slug, step: STEPS[n] })
  }

  async function finish(withSave: boolean) {
    if (withSave && items.length) await save.mutateAsync()
    await progress.mutateAsync({ step: fromDay ? DAY_STEPS - 1 : 4, complete: true, quiz_correct: correctCount })
    await Promise.all(['learn', 'home', 'content', 'path', 'challenge'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })))
    if (fromDay) {
      // Back to the day: the lesson was step 1, the task is step 2.
      toast.success(t('path.lessonDoneToast'))
      nav(`/app/challenge/${fromDay}`)
      return
    }
    setFinished(true)
  }

  if (finished) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-success-soft text-success">
          <PConfetti weight="fill" className="h-10 w-10" />
        </motion.div>
        <h1 className="mt-5 text-2xl font-extrabold">{t('learn.finishedTitle')}</h1>
        <p className="mt-1 text-muted">{t('learn.finishedBody')}</p>
        <div className="mt-6 flex flex-col gap-2">
          {data.next_slug && <Button size="lg" onClick={() => nav(`/app/learn/${data.next_slug}`)}>{t('learn.nextCta')} <ArrowRight className="h-5 w-5" /></Button>}
          <ButtonLink to="/app/learn" variant="ghost">{t('learn.backToPlan')}</ButtonLink>
        </div>
      </Card>
    )
  }

  return (
    <div className="pb-44 lg:pb-28">
      <Link to={fromDay ? `/app/challenge/${fromDay}` : '/app/learn'} className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
        <ArrowLeft className="h-4 w-4" /> {fromDay ? t('path.backToDay', { n: fromDay }) : t('learn.backToPlan')}
      </Link>
      <p className="mt-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-success">
        {fromDay ? t('path.dayLesson', { n: fromDay }) : `#${data.order}`} <span className="inline-flex items-center gap-1 text-muted"><Clock className="h-3.5 w-3.5" />{t('common.min', { n: fromDay ? Math.max(2, data.minutes - 3) : data.minutes })}</span>
        {data.progress.completed && <Badge tone="leaf">{t('learn.completed')}</Badge>}
      </p>
      <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{pick(data.title)}</h1>

      <nav className={cn('mt-5 grid gap-1.5', fromDay ? 'grid-cols-3' : 'grid-cols-5')} aria-label="Lesson steps">
        {STEPS.slice(0, stepCount).map((s, i) => (
          <button
            key={s}
            onClick={() => i <= step && setStep(i)}
            disabled={i > step}
            aria-current={i === step ? 'step' : undefined}
            className={cn(
              'flex h-10 items-center justify-center gap-1 rounded-full text-[13px] font-semibold transition-colors sm:text-sm',
              i === step ? 'bg-primary text-white' : i < step ? 'bg-success-soft text-success' : 'bg-surface text-subtle',
            )}
          >
            {i < step && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            {t(`learn.steps.${s}`)}
          </button>
        ))}
      </nav>

      <div key={step} className="mt-5 animate-fade-up space-y-4">
        {step === 0 && (
          <>
            <Card className="p-6">
              <p className="text-xs font-bold uppercase tracking-wide text-success">{t('learn.why')}</p>
              <p className="mt-2 text-xl font-bold leading-snug text-fg">{pick(data.why)}</p>
              <p className="mt-5 text-xs font-bold uppercase tracking-wide text-success">{t('learn.idea')}</p>
              <p className="mt-2 text-[17px] text-fg/85">{pick(data.idea)}</p>
            </Card>
            {data.image && <LessonImage src={data.image} alt={pick(data.image_alt) || pick(data.title)} />}
            <Card className="p-6">
              <p className="flex items-center gap-3 font-bold"><IconTile icon={PLightbulb} tone="sun" size="sm" />{t('learn.points')}</p>
              <ul className="mt-3 space-y-2.5">
                {pickList(data.points).map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[16px] text-fg"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-success" />{p}</li>
                ))}
              </ul>
            </Card>
          </>
        )}

        {step === 1 && (
          <>
            {data.video_url && <LessonVideo url={data.video_url} title={pick(data.title)} />}
            <Card className="p-6">
              <p className="text-xs font-bold uppercase tracking-wide text-success">{t('learn.examples')}</p>
              <ul className="mt-4 space-y-3">
                {data.examples.map((ex, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-2xl border border-line p-4">
                    <Badge tone="brand" className="mt-0.5 shrink-0">{pick(ex.tag)}</Badge>
                    <span className="text-[16px] font-medium text-fg">{pick(ex.text)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}

        {step === 2 && (
          <Card className="p-6">
            <p className="text-xs font-bold uppercase tracking-wide text-success">{pick(data.try_prompt)}</p>
            <ul className="mt-4 space-y-5">
              {data.quiz.map((q, i) => {
                const picked = answers[i]
                const answered = picked !== undefined
                const right = answered && picked === q.correct
                return (
                  <li key={i} className="border-b border-line pb-5 last:border-0 last:pb-0">
                    <p className="text-[16px] font-semibold text-fg">{pick(q.text)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {choices.map((c, ci) => (
                        <Chip
                          key={c}
                          selected={picked === ci}
                          disabled={answered && picked !== ci}
                          onClick={() => !answered && setAnswers((a) => ({ ...a, [i]: ci }))}
                          className={cn(answered && ci === q.correct && picked !== ci && 'border-success text-success', answered && picked === ci && !right && 'border-danger bg-danger')}
                        >
                          {c}
                        </Chip>
                      ))}
                    </div>
                    {answered && (
                      <p className={cn('mt-2 flex items-center gap-1.5 text-sm font-bold', right ? 'text-success' : 'text-danger')} role="status">
                        {right ? <CheckCircle2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
                        {right ? t('learn.right') : t('learn.wrong', { answer: choices[q.correct] })}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
            {quizDone && <p className="mt-5 rounded-2xl bg-success-soft p-3 text-center font-semibold text-success">{t('learn.tryDone')} {correctCount}/{data.quiz.length}</p>}
          </Card>
        )}

        {step === 3 && (
          <Card className="p-6">
            <p className="text-xs font-bold uppercase tracking-wide text-success">{t('learn.useTitle')}</p>
            <p className="mb-4 mt-2 text-[16px] text-fg/85">{pick(data.use_prompt)}</p>
            {kind ? (
              <Generator
                kind={kind}
                source={`lesson:${slug}`}
                label={pick(data.use_input_label)}
                placeholder={pick(data.use_input_placeholder)}
                optional={OPTIONAL_TOPIC.includes(kind)}
                showSave={false}
                onGenerated={setItems}
              />
            ) : null}
          </Card>
        )}

        {step === 4 && (
          <Card className="p-6">
            <p className="flex items-center gap-3 text-lg font-bold"><IconTile icon={PBookmarkSimple} tone="brand" size="sm" />{t('learn.saveTitle')}</p>
            <p className="mt-2 text-muted">{pick(data.save_text)}</p>
            {items.length > 0 && (
              <ul className="mt-4 space-y-2">
                {items.map((it, i) => (
                  <li key={i} className="rounded-2xl bg-surface-2 p-3 text-sm text-fg">
                    {it.label && <span className="mr-2 font-bold text-primary">{it.label}:</span>}
                    {it.text.length > 140 ? `${it.text.slice(0, 140)}…` : it.text}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line/70 bg-surface/95 backdrop-blur lg:bottom-0">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          {step > 0 && (
            <Button variant="secondary" size="lg" className="shrink-0" onClick={() => goto(step - 1)} aria-label={t('common.back')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          {step < stepCount - 1 ? (
            <Button size="lg" block onClick={() => goto(step + 1)} disabled={step === 2 && !quizDone}>
              {t('common.next')}: {t(`learn.steps.${STEPS[step + 1]}`)} <ArrowRight className="h-5 w-5" />
            </Button>
          ) : fromDay ? (
            <Button size="lg" block variant="success" loading={progress.isPending} disabled={!quizDone} onClick={() => finish(false)}>
              <CheckCircle2 className="h-5 w-5" /> {t('path.finishLesson')}
            </Button>
          ) : items.length ? (
            <Button size="lg" block variant="success" loading={save.isPending || progress.isPending} onClick={() => finish(true)}>
              <Bookmark className="h-5 w-5" /> {t('learn.saveBtn', { n: items.length })}
            </Button>
          ) : (
            <Button size="lg" block variant="success" loading={progress.isPending} onClick={() => finish(false)}>
              <CheckCircle2 className="h-5 w-5" /> {t('learn.finish')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
