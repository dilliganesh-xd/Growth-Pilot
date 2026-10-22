import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cn } from '@/lib/utils'

export const buttonStyles = cva(
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[-0.01em] transition-[background-color,color,box-shadow,border-color,opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30',
  {
    variants: {
      variant: {
        primary: 'btn-glass bg-action text-action-fg hover:bg-action-hover',
        glow: 'btn-glass bg-action text-action-fg hover:bg-action-hover dark:bg-brand dark:hover:brightness-110',
        contrast: 'bg-contrast text-contrast-fg shadow-[0_14px_34px_-16px_var(--contrast)] hover:opacity-90',
        glass: 'btn-frost text-fg',
        success: 'bg-success text-white shadow-[0_12px_28px_-12px_var(--success)] hover:brightness-105',
        outline: 'border-2 border-primary/60 bg-transparent text-primary hover:bg-primary-soft',
        secondary: 'border border-line bg-surface text-fg shadow-card hover:border-line-strong hover:bg-surface-2',
        ghost: 'text-primary hover:bg-primary-soft',
        soft: 'bg-primary-soft text-primary hover:bg-primary/20',
        danger: 'bg-danger text-white hover:brightness-110',
        whatsapp: 'bg-[#1F9D55] text-white hover:bg-[#178347]',
      },
      size: {
        sm: 'h-9 px-3.5 text-sm',
        md: 'h-11 px-5 text-[15px]',
        lg: 'h-13 px-6 text-base',
        xl: 'h-14 px-7 text-[17px]',
        icon: 'h-11 w-11',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

type Variants = VariantProps<typeof buttonStyles>

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Variants {
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, block, loading, disabled, children, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonStyles({ variant, size, block }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  ),
)
Button.displayName = 'Button'

export function ButtonLink({ className, variant, size, block, ...props }: LinkProps & Variants) {
  return <Link className={cn(buttonStyles({ variant, size, block }), className)} {...props} />
}
