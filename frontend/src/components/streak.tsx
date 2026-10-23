import { Fire } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useT } from '@/i18n'
import type { Streak } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { EASE } from './layout'

/** Language-app style streak: flame + count, and this week's days as dots (filled when active). */
export function StreakStrip({ streak, className }: { streak: Streak; className?: string }) {
  const { t, tl } = useT()
  const days = tl<string[]>('weekly.weekDays')
  const lit = streak.count > 0
  return (
    <div className={cn('flex items-center gap-4 rounded-card border border-line bg-surface p-4 shadow-card', className)}>
      <div className="flex shrink-0 items-center gap-2.5">
        <motion.span
          initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}
          className={cn('grid h-11 w-11 place-items-center rounded-[13px]', lit ? 'text-white' : 'bg-surface-2 text-subtle')}
          style={lit ? { background: 'linear-gradient(180deg, #FFB25B 0%, #FF6A3D 100%)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.35), 0 8px 18px -10px #FF6A3D' } : undefined}
          aria-hidden
        >
          <Fire weight="fill" className="h-6 w-6" />
        </motion.span>
        <div>
          <p className="font-display text-lg font-semibold leading-tight text-fg">
            {!lit ? t('streak.zero') : streak.count === 1 ? t('streak.one') : t('streak.days', { n: streak.count })}
          </p>
          <p className="text-[12.5px] text-muted">{streak.active_today ? t('streak.today') : t('streak.keep')}</p>
        </div>
      </div>
      <ol className="ml-auto hidden gap-1.5 min-[400px]:flex" aria-label={t('weekly.activityTitle')}>
        {streak.week.map((d, i) => (
          <li key={d.date} className="flex flex-col items-center gap-1">
            <motion.span
              initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.05 * i, duration: 0.35, ease: EASE }}
              className={cn(
                'grid h-7 w-7 place-items-center rounded-full border text-[10px] font-bold',
                d.active ? 'border-transparent text-white' : 'border-line bg-surface-2 text-subtle',
                d.today && !d.active && 'border-primary/60',
              )}
              style={d.active ? { background: 'linear-gradient(180deg, #FFB25B, #FF6A3D)' } : undefined}
            >
              {d.active ? <Fire weight="fill" className="h-3.5 w-3.5" /> : null}
            </motion.span>
            <span className={cn('text-[10px] font-semibold', d.today ? 'text-primary' : 'text-subtle')}>{days[i]}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
