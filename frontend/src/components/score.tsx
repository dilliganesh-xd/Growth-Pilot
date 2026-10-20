import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { AREA_KEYS, type AreaKey, type Score } from '@/lib/types'
import { cn } from '@/lib/utils'

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return value
}

export function ScoreRing({ value, size = 132, stroke = 12, className, label }: { value: number; size?: number; stroke?: number; className?: string; label?: string }) {
  const shown = useCountUp(value)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2FB" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ring)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)}
        />
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6A9A1F" />
            <stop offset="100%" stopColor="#436510" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center" role="img" aria-label={`${value} / 100`}>
        <div>
          <div className="font-extrabold leading-none text-ink" style={{ fontSize: size * 0.3 }}>{shown}</div>
          {label && <div className="mt-1 text-xs font-medium text-muted">{label}</div>}
        </div>
      </div>
    </div>
  )
}

export function AreaBars({ areas, previous, className }: { areas: Score['areas']; previous?: Score['areas'] | null; className?: string }) {
  const { t } = useT()
  const values = AREA_KEYS.map((k) => areas[k] ?? 0)
  const max = Math.max(...values)
  const min = Math.min(...values)
  return (
    <ul className={cn('space-y-3.5', className)}>
      {AREA_KEYS.map((k: AreaKey) => {
        const v = areas[k] ?? 0
        const delta = previous ? v - (previous[k] ?? 0) : 0
        const tone = v === min ? 'bg-rose-500' : v === max ? 'bg-leaf-500' : 'bg-brand-600'
        return (
          <li key={k}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[15px]">
              <span className="font-semibold text-ink">{t(`areas.${k}`)}</span>
              <span className="flex items-baseline gap-2 tabular-nums">
                {delta !== 0 && (
                  <span className={cn('text-xs font-bold', delta > 0 ? 'text-leaf-600' : 'text-rose-700')}>
                    {delta > 0 ? `+${delta}` : delta}
                  </span>
                )}
                <span className="font-bold text-ink">{v}</span>
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-brand-50">
              <div className={cn('h-full rounded-full transition-[width] duration-1000 ease-out', tone)} style={{ width: `${v}%` }} />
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
    just_starting: 'bg-sun-50 text-sun-700',
    getting_traction: 'bg-leaf-50 text-leaf-700',
    growing_well: 'bg-leaf-100 text-leaf-700',
    strong: 'bg-brand-50 text-brand-700',
  }
  return <span className={cn('inline-flex rounded-full px-3 py-1 text-sm font-bold', tones[label])}>{t(`scoreLabel.${label}`)}</span>
}

export function Sparkline({ points, className }: { points: number[]; className?: string }) {
  if (points.length < 2) return null
  const w = 240
  const h = 56
  const min = Math.min(...points) - 5
  const max = Math.max(...points) + 5
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - ((p - min) / (max - min || 1)) * h])
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-14 w-full overflow-visible', className)} aria-hidden>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill="#E2F0C8" opacity="0.6" />
      <path d={d} fill="none" stroke="#557F14" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 4.5 : 3} fill={i === xy.length - 1 ? '#557F14' : '#fff'} stroke="#557F14" strokeWidth="2" />
      ))}
    </svg>
  )
}
