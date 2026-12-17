import type { ReactNode } from 'react'
import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function LoadingState({ label = 'Cargando.' }: { label?: string }) {
  return (
    <div className="flex min-h-36 items-center justify-center gap-2 px-4 py-9 text-[12.5px] text-[var(--muted-foreground)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--primary-soft)]" aria-hidden="true" />
      {label}
    </div>
  )
}

export function EmptyState({
  title = 'Sin información',
  description,
  action,
  icon,
}: {
  title?: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-12 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--accent)] text-[var(--primary-soft)]">
        {icon ?? <Inbox size={19} />}
      </span>
      <p className="text-sm font-semibold text-[var(--foreground)]">{title}</p>
      {description ? (
        <p className="max-w-md text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">{description}</p>
      ) : null}
      {action}
    </div>
  )
}

export function ErrorState({
  title = 'No pudimos cargar la información',
  message,
  onRetry,
}: {
  title?: string
  message?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-11 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-[#fbeceb] text-[#a8403c] ring-1 ring-inset ring-[#f0d2d1]">
        <AlertCircle size={19} />
      </span>
      <div>
        <p className="text-sm font-semibold text-[var(--foreground)]">{title}</p>
        {message ? (
          <p className="mt-1 max-w-md text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">{message}</p>
        ) : null}
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={onRetry}>
          Reintentar
        </Button>
      ) : null}
    </div>
  )
}

export function Alert({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'success' | 'error' | 'warning'
  title?: string
  children: ReactNode
}) {
  const styles = {
    info: 'border-[#d6e4ee] bg-[#f4f8fb] text-[#3c6078]',
    success: 'border-[#cfe6da] bg-[#f2f9f5] text-[#1b6f56]',
    error: 'border-[#f0d2d3] bg-[var(--danger-soft)] text-[#a24a4e]',
    warning: 'border-[#efdfc5] bg-[#fdf9f2] text-[#94651f]',
  }[tone]

  return (
    <div className={`rounded-lg border px-3.5 py-3 text-[12px] leading-relaxed ${styles}`} role={tone === 'error' ? 'alert' : 'status'}>
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      <div>{children}</div>
    </div>
  )
}
