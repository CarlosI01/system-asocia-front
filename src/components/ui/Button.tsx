import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variants: Record<ButtonVariant, string> = {
  primary:
    'border border-[var(--primary)] bg-[var(--primary)] text-white shadow-[0_1px_2px_rgba(16,40,32,0.12)] hover:border-[var(--primary-hover)] hover:bg-[var(--primary-hover)] focus-visible:outline-[var(--primary)]',
  secondary:
    'border border-[var(--border)] bg-white text-[var(--foreground)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] hover:border-[#cfd6d1] hover:bg-[#f5f7f5]',
  ghost:
    'border border-transparent bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
  danger:
    'border border-[var(--destructive)] bg-[var(--destructive)] text-white shadow-[0_1px_2px_rgba(80,20,20,0.12)] hover:border-[#9a3834] hover:bg-[#9a3834]',
  subtle:
    'border border-[#d6e7dd] bg-[var(--accent)] text-[var(--accent-foreground)] hover:border-[#c4dbcd] hover:bg-[#dfeee5]',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  icon?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold transition-[background-color,border-color,color,box-shadow,transform] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0',
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  )
}
