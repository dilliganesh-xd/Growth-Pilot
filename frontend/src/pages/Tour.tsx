import { useMutation } from '@tanstack/react-query'
import { BellRinging as PBell, BookOpenText as PLearn, MagicWand as PMake, PaperPlaneTilt as PPost } from '@phosphor-icons/react'
import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTourSeen } from '@/components/journey'
import { PushToggle } from '@/components/week-plan'
import { EASE, FlowLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

const STEPS = [
  { key: 'learn', icon: PLearn, color: '#1F9D55' },
  { key: 'make', icon: PMake, color: '#8B5CF6' },
  { key: 'post', icon: PPost, color: '#D6336C' },
] as const
const TIMES = ['07:00', '09:00', '12:00', '18:00']

/** Right after sign-up, 30 seconds: how a day works (Learn, Make, Post), then a reminder time. */
export default function Tour() {
  const { t } = useT()
  const nav = useNavigate()
  const { mark } = useTourSeen()
  const [i, setI] = useState(0)
  const [time, setTime] = useState('09:00')
  const remind = useMutation({ mutationFn: (tm: string) => api.patch('daily/reminder', { enabled: true, time: tm }) })
  const last = i === STEPS.length
  const finish = async () => {
    mark()
    await remind.mutateAsync(time).catch(() => undefined)
    nav('/app', { replace: true })
  }
  const skip = () => {
    mark()
    nav('/app', { replace: true })
  }
  return (
    <FlowLayout>
      <div className="mx-auto max-w-md pb-40 pt-2 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{t('journey.tourEyebrow')}</p>
        <h1 className="mt-2 text-[28px] leading-tight">{t('journey.tourTitle')}</h1>
        <div className="mt-6 flex justify-center gap-2" aria-hidden>
          {[...STEPS, null].map((_, k) => <span key={k} className={cn('h-2 rounded-full transition-all duration-300', k === i ? 'w-7 bg-primary' : 'w-2 bg-surface-3')} />)}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35, ease: EASE }} className="mt-8">
            {!last ? (
              <>
                <span className="mx-auto grid h-24 w-24 place-items-center rounded-[28px] text-white shadow-pop" style={{ background: STEPS[i].color }}>
                  {(() => { const Icon = STEPS[i].icon; return <Icon weight="fill" className="h-12 w-12" /> })()}
                </span>
                <p className="mt-6 text-sm font-bold text-subtle">{i + 1} / {STEPS.length}</p>
                <h2 className="mt-1 text-[24px] font-bold">{t(`journey.tour.${STEPS[i].key}.t`)}</h2>
                <p className="mt-2 text-[16px] leading-relaxed text-muted">{t(`journey.tour.${STEPS[i].key}.b`)}</p>
              </>
            ) : (
              <>
                <span className="mx-auto grid h-24 w-24 place-items-center rounded-[28px] bg-warning text-white shadow-pop"><PBell weight="fill" className="h-12 w-12" /></span>
                <h2 className="mt-6 text-[24px] font-bold">{t('journey.remindTitle')}</h2>
                <p className="mt-2 text-[16px] text-muted">{t('journey.remindSub')}</p>
                <PushToggle className="mt-5 text-left" />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {TIMES.map((tm) => (
                    <button key={tm} type="button" onClick={() => setTime(tm)} aria-pressed={time === tm}
                      className={cn('h-14 cursor-pointer rounded-2xl border-2 font-display text-lg font-bold tabular transition-colors',
                        time === tm ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-fg hover:border-primary/40')}>
                      {tm}
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pb-safe pt-6">
        <div className="mx-auto max-w-md px-4 pb-4">
          <Button size="xl" variant="glow" block loading={remind.isPending} onClick={() => (last ? finish() : setI(i + 1))}>
            {last ? t('journey.tourStart') : t('opp.next')} <ArrowRight className="h-5 w-5" />
          </Button>
          {!last && <button type="button" onClick={skip} className="mt-1 h-10 w-full cursor-pointer text-sm font-semibold text-muted hover:text-fg">{t('journey.tourSkip')}</button>}
        </div>
      </div>
    </FlowLayout>
  )
}
