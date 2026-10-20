import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cn } from '@/lib/utils'

export const buttonStyles = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,box-shadow,border-color,opacity] duration-200 disabled:opacity-55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200',
  {
    variants: {
      variant: {
        primary: 'bg-brand-600 text-white shadow-raised hover:bg-brand-700 active:bg-brand-800',
        success: 'bg-leaf-600 text-white shadow-[0_10px_24px_-10px_rgb(85_127_20/0.6)] hover:bg-leaf-700',
        outline: 'border-2 border-brand-600 bg-white text-brand-700 hover:bg-brand-50',
        secondary: 'border border-line bg-white text-ink shadow-card hover:border-line-strong hover:bg-canvas',
        ghost: 'text-brand-700 hover:bg-brand-50',
        soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
        danger: 'bg-rose-500 text-white hover:bg-rose-700',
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
