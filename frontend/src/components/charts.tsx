import { Check, X } from '@phosphor-icons/react'
import { motion, useInView } from 'motion/react'
import { useId, useMemo, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { EASE } from './layout'

/* ---------- Smooth growth line ---------- */

type Pt = { value: number; tag?: string }

/** Catmull-Rom through the points, as cubic Béziers: a smooth line that still passes through every dot. */
function smoothPath(xy: [number, number][]) {
  if (xy.length < 2) return ''
  let d = `M${xy[0][0]},${xy[0][1]}`
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i]
    const p1 = xy[i]
    const p2 = xy[i + 1]
    const p3 = xy[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return d
}

/**
 * Animated growth chart (draws itself when scrolled into view): gradient line and area, dots that pop,
 * optional milestone tags, a faint fan of "possible paths", x-axis labels and a value bubble.
 * No y-axis on purpose: it shows a direction, not a promise.
 */
export function GrowthChart({
  points, xLabels, fan = false, bubble, className, height = 190,
}: {
  points: Pt[]
  xLabels?: string[]
  fan?: boolean
  bubble?: { value: ReactNode; label: ReactNode }
  className?: string
  height?: number
}) {
  const id = useId().replace(/:/g, '')
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const W = 320
  const H = height
  const padX = 22
  const top = 34
  const bottom = H - 30
  const values = points.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(1, max - min)
  const xy = useMemo<[number, number][]>(
    () => points.map((p, i) => [padX + (i / (points.length - 1)) * (W - padX * 2), bottom - ((p.value - min) / span) * (bottom - top)]),
    [points, min, span, bottom],
  )
  const line = smoothPath(xy)
  const area = `${line} L${xy[xy.length - 1][0]},${H} L${xy[0][0]},${H} Z`
  const fanLines = fan
    ? [0.15, 0.4, 0.7, 1.15, 1.45].map((k) =>
        smoothPath(xy.map(([x, y], i) => [x, xy[0][1] - (xy[0][1] - y) * (1 + (k - 1) * (i / (xy.length - 1)))] as [number, number])),
      )
    : []

  return (
    <div ref={ref} className={cn('relative', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-hidden>
        <defs>
          <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--brand-a)" />
            <stop offset="0.6" stopColor="var(--brand-b)" />
            <stop offset="1" stopColor="var(--brand-c)" />
          </linearGradient>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--brand-b)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--brand-b)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={padX} x2={W - padX} y1={top + (bottom - top) * f} y2={top + (bottom - top) * f} stroke="var(--line)" strokeDasharray="3 5" />
        ))}
        {fanLines.map((d, i) => (
          <motion.path
            key={i} d={d} fill="none" stroke="var(--brand-a)" strokeOpacity="0.35" strokeWidth="1"
            initial={{ pathLength: 0 }} animate={inView ? { pathLength: 1 } : undefined}
            transition={{ duration: 1.4, delay: 0.25 + i * 0.06, ease: EASE }}
          />
        ))}
        <motion.path d={area} fill={`url(#${id}a)`} initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : undefined} transition={{ duration: 0.8, delay: 0.9 }} />
        <motion.path
          d={line} fill="none" stroke={`url(#${id}l)`} strokeWidth="3.5" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={inView ? { pathLength: 1 } : undefined}
          transition={{ duration: 1.4, ease: EASE }}
        />
        {xy.map(([x, y], i) => (
          <motion.circle
            key={i} cx={x} cy={y} r={i === xy.length - 1 ? 6 : 4.5}
            fill="var(--surface)" stroke={i === xy.length - 1 ? 'var(--brand-c)' : 'var(--brand-b)'} strokeWidth="2.5"
            initial={{ scale: 0, opacity: 0 }} animate={inView ? { scale: 1, opacity: 1 } : undefined}
            transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 0.25 + (i / (xy.length - 1)) * 1.1 }}
            style={{ transformOrigin: `${x}px ${y}px` }}
          />
        ))}
        {xLabels?.map((l, i) => (
          <text key={l + i} x={padX + (i / (xLabels.length - 1)) * (W - padX * 2)} y={H - 6} textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'} className="fill-[var(--fg-subtle)] text-[10.5px] font-medium">
            {l}
          </text>
        ))}
      </svg>
      {/* Milestone tags sit in HTML so long Tamil/Hindi text wraps and stays crisp. */}
      {points.map((p, i) =>
        p.tag ? (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 6 }} animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 0.5, delay: 0.5 + (i / (points.length - 1)) * 1.1, ease: EASE }}
            className="badge-glass pointer-events-none absolute max-w-[46%] -translate-x-1/2 truncate rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-fg"
            style={{
              left: `${Math.min(84, Math.max(16, (xy[i][0] / W) * 100))}%`,
              top: `calc(${(xy[i][1] / H) * 100}% - ${xy[i][1] < H / 2 ? -14 : 34}px)`,
            }}
          >
            {p.tag}
          </motion.span>
        ) : null,
      )}
      {bubble && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }} animate={inView ? { opacity: 1, scale: 1 } : undefined}
          transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 1.3 }}
          className="badge-glass absolute left-2 top-0 rounded-2xl px-3 py-2 shadow-card"
        >
          <p className="font-display text-xl font-semibold leading-none tracking-[-0.03em] text-fg tabular">{bubble.value}</p>
          <p className="mt-1 text-[11.5px] font-medium text-muted">{bubble.label}</p>
        </motion.div>
      )}
    </div>
  )
}

/* ---------- Before / After ---------- */

/** Two cards side by side: what it's like now, and with Growth Pilot. */
export function BeforeAfter({ before, after, beforeLabel, afterLabel }: { before: string[]; after: string[]; beforeLabel: string; afterLabel: string }) {
  return (
    <div className="relative grid grid-cols-2 gap-3">
      <motion.div
        initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, ease: EASE }}
        className="rounded-[22px] border border-line bg-surface-2 p-4"
      >
        <p className="font-display text-lg font-semibold text-muted">{beforeLabel}</p>
        <ul className="mt-3 space-y-2.5">
          {before.map((b) => (
            <li key={b} className="flex items-start gap-2 text-[13.5px] leading-snug text-muted">
              <X weight="bold" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" /> {b}
            </li>
          ))}
        </ul>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, x: 16, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
        className="relative overflow-hidden rounded-[22px] p-4 text-white shadow-pop"
        style={{ background: 'linear-gradient(160deg, var(--logo-a) 0%, var(--logo-b) 70%, var(--logo-c) 130%)' }}
      >
        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/20 blur-2xl" aria-hidden />
        <p className="relative font-display text-lg font-semibold">{afterLabel}</p>
        <ul className="relative mt-3 space-y-2.5">
          {after.map((a, i) => (
            <motion.li
              key={a}
              initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.12, duration: 0.4, ease: EASE }}
              className="flex items-start gap-2 text-[13.5px] font-medium leading-snug"
            >
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/25"><Check weight="bold" className="h-2.5 w-2.5" /></span> {a}
            </motion.li>
          ))}
        </ul>
      </motion.div>
      <motion.span
        initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 300, damping: 16 }}
        className="badge-glass absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-primary shadow-card"
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </motion.span>
    </div>
  )
}

/* ---------- Big number + tumbling chips ---------- */

/** A big number with chips that drop in and settle in a loose pile (like a word cloud). */
export function ChipCloud({ eyebrow, value, caption, chips }: { eyebrow: string; value: ReactNode; caption: string; chips: string[] }) {
  // Fixed, hand-tuned tilt per chip so the pile looks natural but never overlaps text.
  const tilts = [-8, 6, -3, 9, -6, 4, -10, 7, -2, 5]
  return (
    <div className="flex flex-col items-center text-center">
      <p className="label-mono text-accent">{eyebrow}</p>
      <motion.p
        initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}
        className="mt-2 font-display text-[96px] font-semibold leading-none tracking-[-0.06em] text-fg tabular"
      >
        {value}
      </motion.p>
      <p className="mt-3 max-w-xs text-[15px] text-muted">{caption}</p>
      <div className="mt-8 flex max-w-md flex-wrap justify-center gap-2">
        {chips.map((c, i) => (
          <motion.span
            key={c}
            initial={{ opacity: 0, y: -60, rotate: tilts[i % tilts.length] * 3 }}
            animate={{ opacity: 1, y: 0, rotate: tilts[i % tilts.length] }}
            transition={{ type: 'spring', stiffness: 180, damping: 13, delay: 0.35 + i * 0.07 }}
            className="badge-glass rounded-full px-3.5 py-2 text-[13px] font-semibold text-fg"
          >
            {c}
          </motion.span>
        ))}
      </div>
    </div>
  )
}
