import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { EASE, ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { ActionPlan, CombinedOpportunity, Disclaimer, OpportunityMap } from '@/components/opportunity'
import { RevealScreen, type RevealData } from '@/components/reveal'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { loadGuestAnswers } from '@/lib/onboarding'
import { useMe } from '@/lib/queries'
import type { Opportunity } from '@/lib/types'

type Data = RevealData & { opportunity: Opportunity }

/** Fixed bottom bar for screens 2-4: back, and the next step. */
function Bar({ onBack, onNext, label, note }: { onBack: () => void; onNext: () => void; label: string; note?: string }) {
  const { t } = useT()
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pb-safe pt-6">
      <div className="mx-auto max-w-xl px-4 pb-4">
        <div className="flex gap-2">
          <Button size="xl" variant="secondary" onClick={onBack} aria-label={t('opp.back')}><ArrowLeft className="h-5 w-5" /></Button>
          <Button size="xl" variant="glow" block className="h-auto min-h-14 whitespace-normal py-3 leading-snug" onClick={onNext}>{label} <ArrowRight className="h-5 w-5" /></Button>
        </div>
        {note && <p className="mt-2 flex items-center justify-center gap-1.5 text-[13px] text-muted"><Lock className="h-3.5 w-3.5 shrink-0" />{note}</p>}
      </div>
    </div>
  )
}

/**
 * The owner answered the questions without an account. Four screens (spec section 7):
 * 1 Growth Score, 2 Your Revenue Opportunity, 3 combined opportunity, 4 action plan -> Start my 7 free days -> OTP.
 */
export default function Score() {
  const { t } = useT()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const step = Math.min(4, Math.max(1, Number(params.get('s')) || 1))
  const go = (s: number) => setParams(s === 1 ? {} : { s: String(s) })
  const { data: me, isLoading: meLoading } = useMe()
  const [answers] = useState(loadGuestAnswers)
  const has = Object.keys(answers).length > 0
  const q = useQuery({
    queryKey: ['guest-score', answers],
    queryFn: () => api.post<Data>('onboarding/score', { answers }),
    enabled: has && !meLoading && !me,
    staleTime: Infinity,
    retry: false,
  })
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [step])

  if (meLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (me) return <Navigate to={me.interview_completed ? '/results' : '/interview'} replace />
  if (!has) return <Navigate to="/interview" replace />
  if (q.isLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (q.isError || !q.data) return <FlowLayout><ErrorState onRetry={() => q.refetch()} /></FlowLayout>
  const d = q.data

  if (step === 1) {
    return (
      <FlowLayout>
        <RevealScreen data={d} cta={t('opp.scoreCta')} onDone={() => go(2)} />
      </FlowLayout>
    )
  }
  const head = (eyebrow: string, title: string, sub?: string) => (
    <div className="text-center">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
      <h1 className="mt-2 text-[28px] leading-tight text-balance sm:text-[34px]">{title}</h1>
      {sub && <p className="mx-auto mt-2 max-w-lg text-[15px] text-muted">{sub}</p>}
    </div>
  )
  return (
    <FlowLayout wide>
      <div className="mx-auto max-w-3xl pb-40">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.4, ease: EASE }}>
            {step === 2 && (
              <div className="space-y-5">
                {head('2 / 4', t('opp.title'), t('opp.sub'))}
                <OpportunityMap opp={d.opportunity} />
                <Disclaimer />
              </div>
            )}
            {step === 3 && (
              <div className="mx-auto max-w-xl space-y-5">
                {head('3 / 4', t('opp.combinedEyebrow'), t('opp.principle'))}
                <CombinedOpportunity opp={d.opportunity} />
              </div>
            )}
            {step === 4 && (
              <div className="mx-auto max-w-xl space-y-5">
                {head('4 / 4', t('opp.actionsTitle'))}
                <ActionPlan opp={d.opportunity} guest />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      {step < 4
        ? <Bar onBack={() => go(step - 1)} onNext={() => go(step + 1)} label={t('opp.next')} />
        : <Bar onBack={() => go(3)} onNext={() => nav('/start?from=onboarding')} label={t('opp.startFree')} note={t('opp.startNote')} />}
    </FlowLayout>
  )
}
