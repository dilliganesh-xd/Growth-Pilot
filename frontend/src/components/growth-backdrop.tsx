import { cn } from '@/lib/utils'

/*
 * Animated background that reads as "growth":
 *  1. soft lavender / pink / peach light drifting (Lumio),
 *  2. a band of upward chevrons that keeps rising (Gojiberry-style facets),
 *  3. thin stems that curve up and out from the bottom, with light pulses travelling upward,
 *  4. a rising growth curve that draws itself in once.
 * Pure CSS + SVG, no JS loop. Everything stops under prefers-reduced-motion (global rule).
 */

// Stems rise from the lower middle and fan out to the top edge, like a plant growing.
const STEMS = [
  'M600 900 C600 640 330 560 250 0',
  'M585 900 C585 660 260 600 165 0',
  'M570 900 C570 690 190 650 80 0',
  'M555 900 C555 720 120 710 -10 40',
]
const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${1440 - Number(x)} ${y}`)

export function GrowthBackdrop({ className, curve = true }: { className?: string; curve?: boolean }) {
  const stems = [...STEMS, ...STEMS.map(mirror)]
  return (
    <div className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden>
      <div className="growth-mesh absolute inset-0" />
      <div className="growth-chevrons absolute inset-x-0 top-0 h-[58%]" />
      <svg className="growth-lines absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="gb-pulse" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--brand-c)" stopOpacity="0" />
            <stop offset="60%" stopColor="var(--brand-b)" />
            <stop offset="100%" stopColor="var(--brand-c)" />
          </linearGradient>
          <linearGradient id="gb-curve" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--brand-a)" stopOpacity="0" />
            <stop offset="45%" stopColor="var(--brand-a)" />
            <stop offset="80%" stopColor="var(--brand-b)" />
            <stop offset="100%" stopColor="var(--brand-c)" />
          </linearGradient>
        </defs>
        {stems.map((d, i) => (
          <path key={`s${i}`} d={d} fill="none" stroke="var(--line-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity={0.9 - (i % 4) * 0.15} />
        ))}
        {stems.map((d, i) => (
          <path
            key={`p${i}`}
            d={d}
            pathLength={1000}
            fill="none"
            stroke="url(#gb-pulse)"
            strokeWidth="1.6"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="growth-pulse"
            style={{ animationDelay: `${(i * 1.15) % 7}s`, animationDuration: `${6 + (i % 4)}s` }}
          />
        ))}
        {curve && (
          <path
            d="M-20 820 C 260 800, 420 760, 600 700 S 900 620, 1060 520 S 1300 330, 1460 250"
            pathLength={1}
            fill="none"
            stroke="url(#gb-curve)"
            strokeWidth="2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="growth-curve"
          />
        )}
      </svg>
    </div>
  )
}
