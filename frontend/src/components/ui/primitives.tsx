import type { IconWeight } from '@phosphor-icons/react'
import { Check } from 'lucide-react'
import { forwardRef, type ComponentType, type CSSProperties, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export type Tone = 'brand' | 'leaf' | 'sun' | 'rose' | 'muted' | 'accent' | 'info'

const softTones: Record<Tone, string> = {
  brand: 'bg-primary-soft text-primary',
  leaf: 'bg-success-soft text-success',
  sun: 'bg-warning-soft text-warning',
  rose: 'bg-danger-soft text-danger',
  muted: 'bg-surface-2 text-muted',
  accent: 'bg-accent-soft text-accent',
  info: 'bg-info-soft text-info',
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-line bg-surface shadow-card', className)} {...props} />
}

export function Eyebrow({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('label-mono text-muted', className)} {...props} />
}

export function Badge({ className, tone = 'brand', ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', softTones[tone], className)} {...props} />
}

interface ChipProps extends Omit<HTMLAttributes<HTMLButtonElement>, 'onClick'> {
  selected?: boolean
  disabled?: boolean
  multi?: boolean
  onClick?: () => void
  trailing?: ReactNode
}

export function Chip({ selected, disabled, multi, className, children, trailing, onClick, ...props }: ChipProps) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-left text-[15px] font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.97]',
        selected
          ? 'border-primary bg-primary text-primary-fg shadow-primary'
          : 'border-line bg-surface text-fg hover:border-primary/50 hover:bg-primary-soft',
        disabled && 'cursor-not-allowed border-line bg-surface-2 text-subtle hover:border-line hover:bg-surface-2',
        className,
      )}
      {...props}
    >
      {multi && (
        <span className={cn('grid h-5 w-5 place-items-center rounded-md border-2', selected ? 'border-white bg-white text-primary' : 'border-line-strong')}>
          {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
      )}
      {children}
      {trailing}
    </button>
  )
}

/** Large tappable answer card used by the onboarding flow (one choice per row). */
export function ChoiceCard({
  selected, multi, onClick, icon, accent, children, hint, className, disabled,
}: {
  selected?: boolean
  multi?: boolean
  onClick?: () => void
  icon?: ReactNode
  /** Colour for the icon tile (any CSS colour). Tinted at rest, solid when selected. */
  accent?: string
  children: ReactNode
  hint?: ReactNode
  className?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'group flex min-h-15 w-full items-center gap-3.5 rounded-tile border px-4 py-3.5 text-left transition-[background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985]',
        selected
          ? 'border-primary bg-primary-soft shadow-[0_0_0_1px_var(--primary),0_14px_30px_-18px_var(--primary)]'
          : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
        disabled && 'opacity-50',
        className,
      )}
    >
      {icon && (
        <span
          className={cn(
            'grid h-11 w-11 shrink-0 place-items-center rounded-[13px] text-lg text-white transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]',
            'group-hover:-translate-y-px',
            selected && 'scale-[1.08] -rotate-6',
          )}
          style={solidTile(accent ?? 'var(--primary)', selected)}
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold leading-snug text-fg">{children}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-muted">{hint}</span>}
      </span>
      <span
        className={cn(
          'grid h-6 w-6 shrink-0 place-items-center border-2 transition-all duration-200',
          multi ? 'rounded-lg' : 'rounded-full',
          selected ? 'scale-100 border-primary bg-primary text-primary-fg' : 'border-line-strong text-transparent',
        )}
        aria-hidden
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3.2} />
      </span>
    </button>
  )
}

export function Progress({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'leaf' | 'rose' }) {
  const tones = { brand: 'bg-brand', leaf: 'bg-success', rose: 'bg-danger' }
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-surface-3', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]', tones[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} aria-hidden />
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary', className)} role="status" aria-label="Loading" />
}

const fieldBase =
  'w-full rounded-2xl border border-line bg-surface-2 px-4 text-base text-fg placeholder:text-subtle transition-[border-color,box-shadow,background-color] focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/20'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldBase, 'h-13', className)} {...props} />
))
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(fieldBase, 'py-3', className)} {...props} />
))
Textarea.displayName = 'Textarea'

export function Field({ label, htmlFor, hint, error, children }: { label: ReactNode; htmlFor: string; hint?: ReactNode; error?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-fg">{label}</label>
      {children}
      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/**
 * Apple-style app tile: a colour gradient lit from the top, a soft gloss on the upper half,
 * a hairline inner edge and a coloured shadow. `lifted` adds a glow ring (selected state).
 */
export function solidTile(c: string, lifted = false): CSSProperties {
  return {
    background: [
      'radial-gradient(120% 70% at 30% 0%, rgb(255 255 255 / 0.42) 0%, rgb(255 255 255 / 0) 60%)',
      `linear-gradient(160deg, color-mix(in oklab, ${c} 62%, white) 0%, ${c} 55%, color-mix(in oklab, ${c} 82%, black) 100%)`,
    ].join(', '),
    boxShadow: [
      'inset 0 1px 0 rgb(255 255 255 / 0.45)',
      'inset 0 0 0 1px rgb(255 255 255 / 0.12)',
      'inset 0 -2px 3px rgb(0 0 0 / 0.10)',
      lifted ? `0 0 0 3px color-mix(in oklab, ${c} 28%, transparent)` : '',
      `0 ${lifted ? 10 : 6}px ${lifted ? 20 : 14}px -7px color-mix(in oklab, ${c} 75%, transparent)`,
    ].filter(Boolean).join(', '),
    color: '#fff',
    borderColor: 'transparent',
  }
}

const toneColor: Record<Tone, string> = {
  brand: 'var(--primary)', leaf: 'var(--success)', sun: 'var(--warning)', rose: 'var(--danger)',
  muted: 'var(--fg-muted)', accent: 'var(--accent)', info: 'var(--info)',
}

const tileSize = {
  sm: ['h-8 w-8 rounded-[9px]', 'h-[17px] w-[17px]'],
  md: ['h-10 w-10 rounded-[11px]', 'h-[21px] w-[21px]'],
  lg: ['h-12 w-12 rounded-[13px]', 'h-6 w-6'],
  xl: ['h-16 w-16 rounded-[18px]', 'h-8 w-8'],
} as const

/** Any icon component: Phosphor (preferred, takes `weight`) or Lucide. */
export type AppIcon = ComponentType<{ className?: string; style?: CSSProperties; weight?: IconWeight }>

/**
 * The one icon container, Apple style.
 * `solid` (default) = iOS-like squircle: colour gradient, white filled glyph, soft top highlight.
 * `tint` = soft colour wash with a filled glyph in the colour. `ink` = solid black (white in dark). `line` = white tile with a border.
 */
export function IconTile({
  icon: Icon, tone = 'brand', color, size = 'md', variant = 'solid', className, children,
}: { icon?: AppIcon; tone?: Tone; color?: string; size?: keyof typeof tileSize; variant?: 'solid' | 'tint' | 'ink' | 'line'; className?: string; children?: ReactNode }) {
  const c = color ?? toneColor[tone]
  const [box, ico] = tileSize[size]
  const style: CSSProperties | undefined =
    variant === 'solid'
      ? solidTile(c)
      : variant === 'tint'
        ? { color: c, background: `color-mix(in oklab, ${c} 12%, var(--surface))`, borderColor: `color-mix(in oklab, ${c} 22%, transparent)` }
        : undefined
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center border',
        box,
        variant === 'ink' && 'border-transparent bg-contrast text-contrast-fg',
        variant === 'line' && 'border-line bg-surface text-fg',
        className,
      )}
      style={style}
      aria-hidden
    >
      {Icon ? <Icon className={ico} weight={variant === 'line' ? 'regular' : 'fill'} /> : children}
    </span>
  )
}

/** Kept for existing callers: a solid (Apple-style) IconTile around a child glyph. */
export function IconBubble({ children, tone = 'brand', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <IconTile tone={tone} size="lg" variant="solid" className={cn('[&>svg]:h-[22px] [&>svg]:w-[22px]', className)}>{children}</IconTile>
}

/** Headline text with its last `n` words in the italic serif accent. */
export function AccentText({ text, n = 1, className }: { text: string; n?: number; className?: string }) {
  const words = text.trim().split(/\s+/)
  if (words.length <= n) return <span className={cn('accent-word', className)}>{text}</span>
  return (
    <>
      {words.slice(0, -n).join(' ')} <span className={cn('accent-word', className)}>{words.slice(-n).join(' ')}</span>
    </>
  )
}

/** Section label: a glass pill with a numbered badge, e.g. (01) What we measure. */
export function SectionLabel({ n, children, className }: { n?: number | string; children?: ReactNode; className?: string }) {
  return (
    <p className={cn('badge-glass inline-flex items-center gap-2.5 rounded-full py-1 pl-1 text-[13px] font-semibold text-fg', children ? 'pr-3.5' : 'pr-1', className)}>
      {n !== undefined && (
        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-contrast px-1.5 text-[11px] font-bold tabular text-contrast-fg">{String(n).padStart(2, '0')}</span>
      )}
      {children}
    </p>
  )
}

/** Compact metric tile, used across the report and dashboards. */
export function StatTile({
  icon, label, value, sub, tone = 'brand', className,
}: { icon: ReactNode; label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: Tone; className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-tile border border-line bg-surface p-4', className)}>
      <span className={cn('pointer-events-none absolute -right-8 -top-8 hidden h-24 w-24 rounded-full opacity-60 dark:block', softTones[tone])} aria-hidden />
      <IconBubble tone={tone} className="relative h-9 w-9 rounded-xl">{icon}</IconBubble>
      <p className="relative mt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">{label}</p>
      <p className="relative mt-0.5 font-display text-2xl font-bold tabular text-fg">{value}</p>
      {sub && <p className="relative mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  )
}
