import { Lock as PLock, Star as PStar, Sun as PSun } from '@phosphor-icons/react'
import { Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import type { DayStatus, PathData, Tr } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Days the owner can open: today's day, days done, and tomorrow's (it shows when it opens). */
export const canOpen = (d: { status: DayStatus }) => d.status !== 'locked'

/** A stop on the road: any day with a number, a title and a status. */
export interface RoadDay { day: number; title: Tr; status: DayStatus }

function Node({ d, size, current }: { d: { day: number; status: DayStatus }; size: 'sm' | 'lg'; current?: boolean }) {
  const box = size === 'lg' ? 'h-16 w-16 text-xl' : 'h-11 w-11 text-[15px]'
  const ico = size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'
  if (d.status === 'done') {
    return (
      <span className={cn('grid shrink-0 place-items-center rounded-full bg-success text-white shadow-[0_4px_0_color-mix(in_oklab,var(--success)_70%,black)]', box, current && 'ring-4 ring-success/25')}>
        <Check className={ico} strokeWidth={3} />
      </span>
    )
  }
  if (d.status === 'open') {
    return (
      <span className={cn('relative grid shrink-0 place-items-center rounded-full bg-primary font-display font-extrabold text-white shadow-[0_4px_0_color-mix(in_oklab,var(--primary)_65%,black)]', box, 'ring-4 ring-primary/20')}>
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/25 [animation-duration:2.2s]" aria-hidden />
        <span className="relative">{d.day}</span>
      </span>
    )
  }
  if (d.status === 'tomorrow') {
    return (
      <span className={cn('grid shrink-0 place-items-center rounded-full border-2 border-dashed border-warning bg-warning-soft text-warning', box)}>
        <PSun weight="fill" className={ico} />
      </span>
    )
  }
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-full border-2 border-line bg-surface-2 text-subtle', box)}>
      <PLock weight="fill" className={size === 'lg' ? 'h-6 w-6' : 'h-4 w-4'} />
    </span>
  )
}

/** Compact strip of every day, on top of a day screen. The day on screen is marked; locked days do nothing. */
export function DayStrip({ path, day }: { path: PathData; day: number }) {
  const { t } = useT()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [day])
  return (
    <div ref={ref} className="-mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={t('roadmap.strip')}>
      <ol className="flex w-max items-start">
        {path.weeks.map((w) => w.days.map((d, i) => {
          const first = i === 0
          const node = (
            <span className="flex flex-col items-center gap-1">
              <Node d={d} size="sm" current={d.day === day} />
              <span className={cn('text-[11px] font-bold', d.day === day ? 'text-fg' : 'text-subtle')}>{t('common.day', { n: d.day })}</span>
            </span>
          )
          return (
            <li key={d.day} className="flex items-start" data-current={d.day === day ? '' : undefined}>
              {first && (
                <span className="mr-2 mt-3 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
                  {t('common.week', { n: w.number })}
                </span>
              )}
              <span className={cn('rounded-2xl p-1', d.day === day && 'bg-surface shadow-card ring-1 ring-line')}>
                {canOpen(d) && d.day !== day
                  ? <Link to={`/app/challenge/${d.day}`} aria-label={t('common.day', { n: d.day })}>{node}</Link>
                  : <span aria-current={d.day === day ? 'step' : undefined}>{node}</span>}
              </span>
              <span className={cn('mx-0.5 mt-[26px] h-1 w-5 rounded-full', d.status === 'done' ? 'bg-success' : 'bg-line')} aria-hidden />
            </li>
          )
        }))}
        <li className="mt-1.5 grid h-11 w-11 place-items-center rounded-full bg-warning-soft text-warning" aria-hidden>
          <PStar weight="fill" className="h-5 w-5" />
        </li>
      </ol>
    </div>
  )
}

const OFFSETS = [0, 1, 2, 1, 0, -1, -2, -1] // a gentle zig-zag, like a road
const ROW = 104
const STEP = 54

/** The whole course as a winding road: one stop per day, today's stop big, locked stops greyed. */
export function RoadMap({ days, href = (n) => `/app/challenge/${n}` }: { days: RoadDay[]; href?: (day: number) => string }) {
  const { t, pick } = useT()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-open]')?.scrollIntoView({ block: 'center' })
  }, [])
  const xs = days.map((_, i) => OFFSETS[i % OFFSETS.length] * STEP)
  const height = days.length * ROW
  // A smooth road through every stop (x is relative to the centre line).
  const pts = xs.map((x, i) => [x, i * ROW + ROW / 2] as const)
  const road = (upto: number) => pts.slice(0, upto + 1).map(([x, y], i) => {
    if (i === 0) return `M ${x} ${y}`
    const [px, py] = pts[i - 1]
    const my = (py + y) / 2
    return `C ${px} ${my}, ${x} ${my}, ${x} ${y}`
  }).join(' ')
  const lastDone = days.reduce((n, d, i) => (d.status === 'done' ? i : n), -1)

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-md" style={{ height }}>
      <svg className="absolute left-1/2 top-0 overflow-visible" width="1" height={height} aria-hidden>
        <path d={road(days.length - 1)} fill="none" stroke="var(--line)" strokeWidth="10" strokeLinecap="round" strokeDasharray="2 16" />
        {lastDone >= 0 && <path d={road(Math.min(days.length - 1, lastDone + 1))} fill="none" stroke="var(--success)" strokeWidth="10" strokeLinecap="round" opacity="0.9" />}
      </svg>
      {days.map((d, i) => {
        const x = xs[i]
        const labelLeft = x > 0
        const open = d.status === 'open'
        const body = (
          <>
            {open && (
              <span className="absolute -top-9 left-1/2 -translate-x-1/2 animate-bounce whitespace-nowrap rounded-xl bg-primary px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white shadow-pop [animation-duration:1.6s]">
                {t('roadmap.start')}
              </span>
            )}
            <Node d={d} size={open ? 'lg' : 'sm'} />
          </>
        )
        return (
          <div key={d.day} className="absolute left-1/2" style={{ top: i * ROW + ROW / 2, transform: `translate(calc(${x}px - 50%), -50%)` }} data-open={open ? '' : undefined}>
            <div className="relative">
              {canOpen(d) ? <Link to={href(d.day)} aria-label={`${t('common.day', { n: d.day })}: ${pick(d.title)}`} className="relative block">{body}</Link> : <span className="relative block">{body}</span>}
              <div className={cn('absolute top-1/2 w-[116px] -translate-y-1/2 sm:w-[160px]', labelLeft ? 'right-full mr-3 text-right' : 'left-full ml-3')}>
                <p className={cn('text-[11px] font-bold uppercase tracking-wide', open ? 'text-primary' : d.status === 'done' ? 'text-success' : 'text-subtle')}>
                  {t('common.day', { n: d.day })}{open ? ` · ${t('path.today')}` : ''}
                </p>
                <p className={cn('text-[13px] font-semibold leading-snug', d.status === 'locked' ? 'text-subtle' : 'text-fg')}>{pick(d.title)}</p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
