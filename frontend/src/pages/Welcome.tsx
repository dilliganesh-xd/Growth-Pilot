import { Target as PTarget } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowRight, Check, CheckCircle2, Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { GOAL_ICONS } from '@/components/daily'
import { useErrorText } from '@/components/generator'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useDailyGoals, useMe } from '@/lib/queries'
import type { DailyData } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Right after payment: one question, "what do you want from this plan?". The goals are written
 * around the owner's own shop, and the suggested number fits the plan length. Then straight to Day 1.
 */
export default function Welcome() {
  const { t, pick } = useT()
  const nav = useNavigate()
  const errText = useErrorText()
  const [params] = useSearchParams()
  const justPaid = params.has('tier')
  const { data: me } = useMe()
  const { data, isLoading, isError, refetch } = useDailyGoals()
  const [key, setKey] = useState('')
  const [target, setTarget] = useState(0)

  useEffect(() => {
    if (data?.goal && !key) {
      setKey(data.goal.key)
      setTarget(data.goal.target)
    }
  }, [data, key])

  const save = useMutation({
    mutationFn: () => api.post<DailyData>('daily/goal', { key, target }),
    onSuccess: (d) => {
      queryClient.setQueryData(['daily'], d)
      queryClient.invalidateQueries({ queryKey: ['daily-goals'] })
      nav(d.done_count === 0 && d.current ? `/app/day/${d.current.day}` : '/app', { replace: true })
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <PageLoader />
  if (isError || !data) return <FlowLayout><ErrorState onRetry={() => refetch()} /></FlowLayout>

  const chosen = data.goals.find((g) => g.key === key)
  const pickGoal = (k: string) => {
    setKey(k)
    setTarget(data.goals.find((g) => g.key === k)?.target ?? 1)
  }

  return (
    <FlowLayout>
      <div className="mx-auto max-w-md pb-28">
        {justPaid && (
          <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-5 flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 text-[15px] font-semibold text-success">
            <CheckCircle2 className="h-5 w-5 shrink-0" /> {t('daily.paid', { name: me?.first_name ?? '' })}
          </motion.p>
        )}
        <IconTile icon={PTarget} tone="brand" size="lg" />
        <h1 className="mt-4 text-[28px] leading-tight tracking-[-0.03em] sm:text-[34px]">{t('daily.goalTitle', { n: data.plan_days })}</h1>
        <p className="mt-2 text-muted">{t('daily.goalSub')}</p>

        <div className="mt-6 space-y-3" role="radiogroup" aria-label={t('daily.goalTitle', { n: data.plan_days })}>
          {data.goals.map((g) => {
            const on = g.key === key
            const Icon = GOAL_ICONS[g.icon] ?? PTarget
            return (
              <button key={g.key} type="button" role="radio" aria-checked={on} onClick={() => pickGoal(g.key)}
                className={cn('flex w-full cursor-pointer items-center gap-4 rounded-card border-2 bg-surface p-4 text-left shadow-card transition-colors',
                  on ? 'border-primary bg-primary-soft/40' : 'border-line hover:border-primary/40')}>
                <IconTile icon={Icon} tone={on ? 'brand' : 'muted'} size="md" variant={on ? 'solid' : 'tint'} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-bold text-fg">{pick(g.title)}</span>
                  <span className="mt-0.5 block text-sm text-muted">{pick(g.sub)}</span>
                </span>
                <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary bg-primary text-white' : 'border-line-strong')}>
                  {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>

        {chosen && (
          <Card className="mt-5 animate-fade-up p-5">
            <p className="text-sm font-semibold text-fg">{t('daily.target')}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <Button variant="secondary" size="icon" aria-label="-" onClick={() => setTarget((n) => Math.max(1, n - (n > 20 ? 10 : 1)))}><Minus className="h-5 w-5" /></Button>
              <p className="text-center">
                <span className="block font-display text-4xl font-extrabold tabular-nums text-fg">{target}</span>
                <span className="text-sm font-semibold text-muted">{pick(chosen.unit)}</span>
              </p>
              <Button variant="secondary" size="icon" aria-label="+" onClick={() => setTarget((n) => Math.min(100000, n + (n >= 20 ? 10 : 1)))}><Plus className="h-5 w-5" /></Button>
            </div>
            <p className="mt-3 text-center text-xs text-muted">{t('daily.targetHint')}</p>
          </Card>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/90 px-4 pt-3 backdrop-blur" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
        <div className="mx-auto max-w-md">
          <Button size="xl" block disabled={!chosen} loading={save.isPending} onClick={() => save.mutate()}>
            {data.goal ? t('daily.saveGoal') : t('daily.startDay1')} <ArrowRight className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </FlowLayout>
  )
}
