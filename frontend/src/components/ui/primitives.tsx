import { Check } from 'lucide-react'
import { forwardRef, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-line/70 bg-surface shadow-card', className)} {...props} />
}

export function Eyebrow({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs font-bold uppercase tracking-[0.08em] text-leaf-600', className)} {...props} />
}

export function Badge({ className, tone = 'brand', ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: 'brand' | 'leaf' | 'sun' | 'rose' | 'muted' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    leaf: 'bg-leaf-50 text-leaf-700',
    sun: 'bg-sun-50 text-sun-700',
    rose: 'bg-rose-50 text-rose-700',
    muted: 'bg-canvas text-muted',
  }
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)} {...props} />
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
        'inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 py-2 text-left text-[15px] font-medium transition-colors duration-150',
        selected
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-line bg-white text-ink hover:border-brand-300 hover:bg-brand-50',
        disabled && 'cursor-not-allowed border-line bg-canvas text-subtle hover:border-line hover:bg-canvas',
        className,
      )}
      {...props}
    >
      {multi && (
        <span className={cn('grid h-5 w-5 place-items-center rounded-md border-2', selected ? 'border-white bg-white text-brand-600' : 'border-line-strong')}>
          {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
      )}
      {children}
      {trailing}
    </button>
  )
}

export function Progress({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'leaf' | 'rose' }) {
  const tones = { brand: 'bg-brand-600', leaf: 'bg-leaf-500', rose: 'bg-rose-500' }
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-brand-50', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', tones[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-line/70', className)} aria-hidden />
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600', className)} role="status" aria-label="Loading" />
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-13 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink placeholder:text-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100',
      className,
    )}
    {...props}
  />
))
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-2xl border-2 border-line bg-white px-4 py-3 text-base text-ink placeholder:text-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100',
      className,
    )}
    {...props}
  />
))
Textarea.displayName = 'Textarea'

export function Field({ label, htmlFor, hint, error, children }: { label: ReactNode; htmlFor: string; hint?: ReactNode; error?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink">{label}</label>
      {children}
      {error ? (
        <p className="text-sm font-medium text-rose-700" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export function IconBubble({ children, tone = 'brand', className }: { children: ReactNode; tone?: 'brand' | 'leaf' | 'sun' | 'rose'; className?: string }) {
  const tones = { brand: 'bg-brand-50 text-brand-600', leaf: 'bg-leaf-50 text-leaf-600', sun: 'bg-sun-50 text-sun-700', rose: 'bg-rose-50 text-rose-700' }
  return <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', tones[tone], className)}>{children}</span>
}
