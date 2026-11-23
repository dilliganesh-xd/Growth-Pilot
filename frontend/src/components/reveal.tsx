import { ArrowRight, Lock } from 'lucide-react'
import { motion } from 'motion/react'
import { EASE } from './layout'
import { AreaDonut, ScoreLabel, useCountUp } from './score'
import { GlowRing } from './visual'
import { Button } from './ui/button'
import { useT } from '@/i18n'
import { AREA_KEYS, type Opportunity, type Results } from '@/lib/types'

export interface RevealData {
  score: Pick<Results['score'], 'overall' | 'areas' | 'label'>
  opportunity?: Opportunity | null
}

/**
 * Screen 1, the Growth Score (spec 7): the overall score across all six dimensions, the strongest and
 * weakest ones and the top 3 growth priorities. No rupees here: the score only finds the gaps.
 */
export function RevealScreen({ data, onDone, cta, note }: { data: RevealData; onDone: () => void; cta?: string; note?: string }) {
  const { t } = useT()
  const shown = useCountUp(data.score.overall, 1600, 500)
  const opp = data.opportunity
  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col items-center pb-36 text-center">
      <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: EASE }} className="mt-4">
        <GlowRing size={232}>
          <span className="block font-display text-[84px] font-bold leading-none tracking-[-0.05em] text-fg tabular">{shown}</span>
          <span className="mt-1 block text-[15px] font-semibold text-muted">/ 100</span>
        </GlowRing>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.7, ease: EASE }} className="mt-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{t('ds.revealEyebrow')}</p>
        <h1 className="mt-2 text-[30px] sm:text-4xl">{t('results.scoreTitle')}</h1>
        <div className="mt-3"><ScoreLabel label={data.score.label} /></div>
      </motion.div>
      {opp && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.1, duration: 0.6, ease: EASE }}
          className="mt-6 w-full max-w-md rounded-[24px] border border-line bg-surface p-4 text-left">
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-subtle">{t('opp.biggest')}</p>
          <p className="mt-1 text-[16px] font-bold leading-snug text-fg">{opp.priorities.map((k) => t(`areas.${k}`)).join(' • ')}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
            <div className="rounded-xl bg-success-soft p-2.5">
              <p className="font-semibold text-success">{t('opp.strongest')}</p>
              <p className="mt-0.5 text-fg">{opp.strongest.map((k) => t(`areas.${k}`)).join(', ')}</p>
            </div>
            <div className="rounded-xl bg-danger-soft p-2.5">
              <p className="font-semibold text-danger">{t('opp.weakest')}</p>
              <p className="mt-0.5 text-fg">{opp.weakest.map((k) => t(`areas.${k}`)).join(', ')}</p>
            </div>
          </div>
        </motion.div>
      )}
      <div className="mt-7 grid w-full max-w-md grid-cols-3 gap-y-5">
        {AREA_KEYS.map((k, i) => (
          <motion.div
            key={k} className="flex flex-col items-center gap-1.5"
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.5 + i * 0.1, duration: 0.5, ease: EASE }}
          >
            <AreaDonut area={k} value={data.score.areas[k] ?? 0} size={58} delay={2500 + i * 100} />
            <span className="line-clamp-2 px-1 text-[11.5px] font-medium leading-tight text-muted">{t(`areas.${k}`)}</span>
          </motion.div>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pb-safe pt-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.6, duration: 0.6, ease: EASE }} className="mx-auto max-w-xl px-4 pb-4">
          <Button size="xl" variant="glow" block className="h-auto min-h-14 whitespace-normal py-3 leading-snug" onClick={onDone}>{cta ?? t('ds.revealCta')} <ArrowRight className="h-5 w-5" /></Button>
          {note && <p className="mt-2 flex items-center justify-center gap-1.5 text-[13px] text-muted"><Lock className="h-3.5 w-3.5 shrink-0" />{note}</p>}
        </motion.div>
      </div>
    </div>
  )
}
