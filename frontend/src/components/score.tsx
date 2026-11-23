import { motion } from 'motion/react'
import { useEffect, useId, useState } from 'react'
import { useT } from '@/i18n'
import { AREA_KEYS, type AreaKey, type Score } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Fixed colour per area, so owners learn them once and read every chart faster. */
export const AREA_COLOR: Record<AreaKey, string> = {
  discovery: 'var(--a-online)',
  conversion: 'var(--a-followup)',
  repeat_business: 'var(--a-repeat)',
  reactivation: 'var(--a-ai)',
  consistency: 'var(--a-social)',
  engagement: 'var(--a-offers)',
}

export function useCountUp(target: number, duration = 1100, delay = 0) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return
    }
    let raf = 0
    const start = performance.now() + delay
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - start) / duration))
      setValue(Math.round(target * (1 - Math.pow(1 - p, 4))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration, delay])
  return value
}

export function ScoreRing({ value, size = 132, stroke = 12, className, label, suffix }: { value: number; size?: number; stroke?: number; className?: string; label?: string; suffix?: string }) {
  const shown = useCountUp(value)
  const id = useId().replace(/:/g, '')
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <div className="absolute inset-[12%] rounded-full bg-primary/10 blur-2xl dark:bg-primary/25" aria-hidden />
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="relative -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="60%" stopColor="var(--pink)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center" role="img" aria-label={`${value} / 100`}>
        <div>
          <div className="font-display font-bold leading-none tracking-[-0.04em] text-fg tabular" style={{ fontSize: size * 0.32 }}>
            {shown}{suffix && <span className="ml-0.5 align-top font-semibold text-muted" style={{ fontSize: size * 0.14 }}>{suffix}</span>}
          </div>
          {label && <div className="mt-1 text-xs font-medium text-muted">{label}</div>}
        </div>
      </div>
    </div>
  )
}

/** Small ring with a percentage, one per area (as in a session report). */
export function AreaDonut({ area, value, size = 64, delay = 0 }: { area: AreaKey; value: number; size?: number; delay?: number }) {
  const shown = useCountUp(value, 1000, delay)
  const stroke = Math.max(5, size * 0.1)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={AREA_COLOR[area]} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-[15px] font-bold tabular text-fg" style={{ fontSize: size * 0.26 }}>{shown}</span>
    </div>
  )
}

export function AreaBars({ areas, previous, className }: { areas: Score['areas']; previous?: Score['areas'] | null; className?: string }) {
  const { t } = useT()
  return (
    <ul className={cn('space-y-4', className)}>
      {AREA_KEYS.map((k: AreaKey, i) => {
        const v = areas[k] ?? 0
        const delta = previous ? v - (previous[k] ?? 0) : 0
        return (
          <li key={k}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[15px]">
              <span className="flex items-center gap-2 font-semibold text-fg">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: AREA_COLOR[k] }} aria-hidden />
                {t(`areas.${k}`)}
              </span>
              <span className="flex items-baseline gap-2 tabular">
                {delta !== 0 && (
                  <span className={cn('text-xs font-bold', delta > 0 ? 'text-success' : 'text-danger')}>
                    {delta > 0 ? `+${delta}` : delta}
                  </span>
                )}
                <span className="font-display font-bold text-fg">{v}</span>
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
              <motion.div
                className="h-full rounded-full"
                style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${AREA_COLOR[k]} 55%, transparent), ${AREA_COLOR[k]})` }}
                initial={{ width: 0 }}
                whileInView={{ width: `${v}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function ScoreLabel({ label }: { label: Score['label'] }) {
  const { t } = useT()
  const tones: Record<Score['label'], string> = {
    just_starting: 'bg-warning-soft text-warning',
    getting_traction: 'bg-info-soft text-info',
    growing_well: 'bg-success-soft text-success',
    strong: 'bg-primary-soft text-primary',
  }
  return <span className={cn('inline-flex rounded-full px-3 py-1 text-sm font-bold', tones[label])}>{t(`scoreLabel.${label}`)}</span>
}

export function Sparkline({ points, className }: { points: number[]; className?: string }) {
  const id = useId().replace(/:/g, '')
  if (points.length < 2) return null
  const w = 240
  const h = 56
  const min = Math.min(...points) - 5
  const max = Math.max(...points) + 5
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - ((p - min) / (max - min || 1)) * h])
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-14 w-full overflow-visible', className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 4.5 : 3} fill={i === xy.length - 1 ? 'var(--primary)' : 'var(--surface)'} stroke="var(--primary)" strokeWidth="2" />
      ))}
    </svg>
  )
}
