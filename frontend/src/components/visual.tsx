import { ArrowsClockwise, CalendarCheck, ChatCircleDots, Handshake, MagnifyingGlass, UserCirclePlus } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import type { AreaKey } from '@/lib/types'
import { cn } from '@/lib/utils'
import { IconTile, type AppIcon } from './ui/primitives'
import { AREA_COLOR } from './score'

export const AREA_ICON: Record<AreaKey, AppIcon> = {
  discovery: MagnifyingGlass,
  conversion: ChatCircleDots,
  repeat_business: ArrowsClockwise,
  reactivation: UserCirclePlus,
  consistency: CalendarCheck,
  engagement: Handshake,
}

/** Tinted icon tile in the area's fixed colour. */
export function AreaIcon({ area, className, size = 'md' }: { area: AreaKey; className?: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return <IconTile icon={AREA_ICON[area]} color={AREA_COLOR[area]} size={size} className={className} />
}

/** Slowly turning gradient ring with a soft glow; holds a logo, a number or nothing. */
export function GlowRing({ size = 160, children, className, spin = true }: { size?: number; children?: ReactNode; className?: string; spin?: boolean }) {
  return (
    <div className={cn('relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size }} aria-hidden={!children || undefined}>
      <div className="absolute inset-[10%] rounded-full bg-accent/15 blur-2xl dark:bg-primary/30" />
      <div
        className={cn('absolute inset-0 rounded-full', spin && 'animate-[spin_9s_linear_infinite]')}
        style={{
          background: 'conic-gradient(from 0deg, var(--primary), var(--pink), var(--accent), transparent 70%, var(--primary))',
          mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), black calc(100% - 2px))',
          WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), black calc(100% - 2px))',
        }}
      />
      <div className="absolute inset-[9%] rounded-full border border-line bg-surface/80 backdrop-blur-sm" />
      <div className="relative">{children}</div>
    </div>
  )
}
