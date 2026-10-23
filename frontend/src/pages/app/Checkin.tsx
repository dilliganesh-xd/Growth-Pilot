import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader, PageLoader } from '@/components/layout'
import { AreaBars, ScoreRing } from '@/components/score'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Chip, Field, Input } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll } from '@/lib/queries'
import type { Question, Score } from '@/lib/types'

export default function Checkin() {
  const { t, pick } = useT()
  const errText = useErrorText()
  const q = useQuery({
    queryKey: ['checkin'],
    queryFn: () => api.get<{ due: boolean; questions: Question[]; answers: Record<string, string[]> }>('checkin'),
  })
  const [answers, setAnswers] = useState<Record<string, string[]>>({})
  const [result, setResult] = useState<Score | null>(null)
  const [numbers, setNumbers] = useState({ enquiries: '', sales: '', repeat_customers: '' })

  useEffect(() => {
    if (q.data) setAnswers(q.data.answers)
  }, [q.data])

  const submit = useMutation({
    mutationFn: () => api.post<Score>('checkin', { answers, numbers }),
    onSuccess: async (s) => {
      setResult(s)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      await refreshAll()
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (q.isLoading) return <PageLoader />
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />

  if (result) {
    const delta = result.previous ? result.overall - result.previous.overall : 0
    return (
      <Card className="p-6 text-center sm:p-8">
        <ScoreRing value={result.overall} size={140} stroke={13} className="mx-auto" label={t('results.outOf')} />
        <p className={`mt-4 flex items-center justify-center gap-2 text-lg font-bold ${delta > 0 ? 'text-success' : delta < 0 ? 'text-danger' : 'text-fg'}`}>
          {delta > 0 ? <TrendingUp className="h-5 w-5" /> : delta < 0 ? <TrendingDown className="h-5 w-5" /> : null}
          {delta > 0 ? t('checkin.up', { n: delta }) : delta < 0 ? t('checkin.down', { n: -delta }) : t('checkin.same')}
        </p>
        <AreaBars areas={result.areas} previous={result.previous?.areas} className="mt-6 text-left" />
        <ButtonLink to="/app" size="lg" className="mt-6">{t('checkin.backHome')}</ButtonLink>
      </Card>
    )
  }

  return (
    <div className="pb-6">
      <Link to="/app/me" className="-ml-2 mb-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
        <ArrowLeft className="h-4 w-4" /> {t('nav.me')}
      </Link>
      <PageHeader title={t('checkin.title')} sub={t('checkin.sub')} />
      <div className="space-y-4">
        {q.data.questions.map((qq, i) => (
          <Card key={qq.key} className="p-5">
            <p className="text-xs font-bold text-success">{i + 1}/{q.data.questions.length}</p>
            <p className="mt-1 text-[16px] font-semibold text-fg">{pick(qq.text)}</p>
            <div className="mt-3 flex flex-wrap gap-2" role={qq.kind === 'multi' ? 'group' : 'radiogroup'}>
              {qq.options.map((o) => {
                const sel = (answers[qq.key] ?? []).includes(o.value)
                return (
                  <Chip
                    key={o.value}
                    multi={qq.kind === 'multi'}
                    selected={sel}
                    onClick={() =>
                      setAnswers((a) => {
                        const cur = a[qq.key] ?? []
                        if (qq.kind === 'multi') return { ...a, [qq.key]: sel ? cur.filter((v) => v !== o.value) : [...cur, o.value] }
                        return { ...a, [qq.key]: [o.value] }
                      })
                    }
                  >
                    {pick(o.label)}
                  </Chip>
                )
              })}
            </div>
          </Card>
        ))}
        <Card className="p-5">
          <p className="text-[16px] font-semibold text-fg">{t('checkin.numbersTitle')}</p>
          <p className="mt-0.5 text-sm text-muted">{t('checkin.numbersSub')}</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(['enquiries', 'sales', 'repeat_customers'] as const).map((k) => (
              <Field key={k} label={t(`week.${k === 'repeat_customers' ? 'repeat' : k}`)} htmlFor={`n-${k}`}>
                <Input id={`n-${k}`} type="number" inputMode="numeric" min={0} value={numbers[k]} placeholder="0"
                  onChange={(e) => setNumbers((n) => ({ ...n, [k]: e.target.value.replace(/\D/g, '').slice(0, 5) }))} />
              </Field>
            ))}
          </div>
        </Card>
      </div>
      <Button size="lg" block className="mt-6" loading={submit.isPending} onClick={() => submit.mutate()}>{t('checkin.submit')}</Button>
    </div>
  )
}
