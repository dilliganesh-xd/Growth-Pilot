import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Flag, Lightbulb, Sparkles, Sun } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Generator, useErrorText } from '@/components/generator'
import { ErrorState } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Skeleton, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll, useChallengeDay } from '@/lib/queries'
import type { AiKind, ChallengeState } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONAL_TOPIC: AiKind[] = ['profile', 'plan', 'replies']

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
    mutationFn: () => api.post<ChallengeState>(`challenge/${day}/done`, { note }),
    onSuccess: async (state) => {
      toast.success(t('challenge.doneToast', { day }))
      await refreshAll()
      if (state.completed) nav('/app/challenge')
      else if (state.current?.status === 'open') nav(`/app/challenge/${state.current.day}`)
      else nav('/app')
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-40" /><Skeleton className="h-12 w-3/4" /><Skeleton className="h-40" /><Skeleton className="h-60" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const steps = pickList(data.steps)
  const kind = data.ai_kind as AiKind
  const isDone = data.status === 'done'

  return (
    <div className="space-y-4 pb-6">
      <Link to="/app/challenge" className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
        <ArrowLeft className="h-4 w-4" /> {t('challenge.back')}
      </Link>

      <div>
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-leaf-600">
          {t('home.progress', { n: data.day, total: data.total })}
          <span className="inline-flex items-center gap-1 text-muted"><Clock className="h-3.5 w-3.5" />{t('common.min', { n: data.minutes })}</span>
        </p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{pick(data.title)}</h1>
      </div>

      {data.status === 'locked' && (
        <Card className="p-5 text-muted">{t('challenge.lockedDay')}</Card>
      )}
      {data.status === 'tomorrow' && (
        <Card className="flex items-start gap-3 border-sun-100 bg-sun-50 p-5 text-sun-700">
          <Sun className="mt-0.5 h-5 w-5 shrink-0" /> {t('challenge.tomorrowNote')}
        </Card>
      )}

      <Card className="flex gap-3 p-5">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-sun-500" />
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
                  className={cn('flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors', on ? 'bg-leaf-50' : 'hover:bg-canvas')}
                >
                  <span className={cn('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2', on ? 'border-leaf-600 bg-leaf-600 text-white' : 'border-line-strong')}>
                    {on && <Check className="h-4 w-4" strokeWidth={3} />}
                  </span>
                  <span className={cn('text-[16px]', on ? 'text-leaf-700' : 'text-ink')}>{s}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      {kind && (
        <Card className="border-brand-100 p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold"><Sparkles className="h-5 w-5 text-brand-600" />{t('challenge.aiHelper')}</h2>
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
        <Flag className="mt-0.5 h-5 w-5 shrink-0 text-leaf-600" />
        <div>
          <h2 className="font-bold">{t('challenge.result')}</h2>
          <p className="mt-1 text-muted">{pick(data.result)}</p>
        </div>
      </Card>

      {data.status === 'open' && (
        <Card className="space-y-3 p-5">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('challenge.notePlaceholder')} maxLength={300} aria-label={t('challenge.notePlaceholder')} />
          <Button size="lg" block variant="success" loading={done.isPending} onClick={() => done.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('challenge.markDone', { day })}
          </Button>
        </Card>
      )}

      {isDone && (
        <div className="flex flex-col items-center gap-3 rounded-card bg-leaf-50 p-5 text-center">
          <p className="flex items-center gap-2 font-bold text-leaf-700"><CheckCircle2 className="h-5 w-5" />{t('challenge.status.done')}</p>
          {data.note && <p className="text-sm text-muted">"{data.note}"</p>}
          {day < data.total && (
            <ButtonLink to={`/app/challenge/${day + 1}`} variant="secondary">{t('challenge.nextDay', { day: day + 1 })} <ArrowRight className="h-4 w-4" /></ButtonLink>
          )}
        </div>
      )}
    </div>
  )
}
