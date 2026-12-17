import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const inputClass =
  'h-10 w-full rounded-lg border border-[var(--input)] bg-white px-3 text-[13.5px] text-[var(--foreground)] outline-none transition placeholder:text-[#98a49d] hover:border-[#c6d0c9] focus:border-[var(--ring)] focus:ring-[3px] focus:ring-[rgba(45,106,79,0.14)] disabled:cursor-not-allowed disabled:bg-[var(--muted)] disabled:text-[#8b968f]'

export const selectClass = cn(inputClass, 'pr-8')
export const textareaClass = cn(inputClass, 'h-auto min-h-24 py-2.5')

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: ReactNode
  htmlFor?: string
  error?: string
  hint?: ReactNode
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-[12px] font-semibold leading-5 text-[#33463c]">
        {label}
        {required ? <span className="ml-1 text-[var(--destructive)]">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="flex items-start gap-1.5 text-[11.5px] font-medium leading-relaxed text-[var(--destructive)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">{hint}</p>
      ) : null}
    </div>
  )
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...props} />
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(selectClass, className)} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(textareaClass, className)} {...props} />
}

export function FormGrid({ children, cols = 2 }: { children: ReactNode; cols?: 1 | 2 | 3 }) {
  return (
    <div
      className={cn(
        'grid gap-4',
        cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3',
      )}
    >
      {children}
    </div>
  )
}
