import { createContext, useContext, useEffect, useRef, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

type DialogContextValue = {
  onClose: () => void
}

const DialogContext = createContext<DialogContextValue | null>(null)

/**
 * Diálogo modal con API estilo shadcn/ui (`Dialog`, `DialogContent`,
 * `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`).
 * Se renderiza en un portal con foco atrapado básico, cierre con Escape y
 * bloqueo del scroll del documento.
 */
export function Dialog({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    const previous = document.body.style.overflow
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
      document.body.style.overflow = previous
      previousFocus?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <DialogContext.Provider value={{ onClose }}>
      <div
        className="admin-legacy fixed inset-0 z-[90] flex items-end justify-center bg-[#0f2119]/55 p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
        role="presentation"
      >
        {children}
      </div>
    </DialogContext.Provider>,
    document.body,
  )
}

export function DialogContent({
  children,
  className,
  size = 'lg',
  ref,
}: {
  children: ReactNode
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  ref?: Ref<HTMLElement>
}) {
  const context = useContext(DialogContext)
  return (
    <section
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      className={cn(
        'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-[0_30px_80px_rgba(12,35,26,0.24)] outline-none sm:rounded-2xl',
        size === 'sm' && 'sm:max-w-md',
        size === 'md' && 'sm:max-w-xl',
        size === 'lg' && 'sm:max-w-3xl',
        size === 'xl' && 'sm:max-w-5xl',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => context?.onClose()}
        className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-[var(--muted-foreground)] transition hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
        aria-label="Cerrar"
      >
        <X size={17} />
      </button>
      {children}
    </section>
  )
}

export function DialogHeader({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        'border-b border-[var(--border)] px-5 py-4 pr-14 sm:px-6',
        className,
      )}
    >
      {children}
    </header>
  )
}

export function DialogTitle({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <h2
      className={cn(
        'text-[16px] font-semibold tracking-[-0.01em] text-[var(--foreground)]',
        className,
      )}
    >
      {children}
    </h2>
  )
}

export function DialogDescription({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <p
      className={cn(
        'mt-1 text-[12px] leading-relaxed text-[var(--muted-foreground)]',
        className,
      )}
    >
      {children}
    </p>
  )
}

export function DialogBody({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6', className)}>
      {children}
    </div>
  )
}

export function DialogFooter({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <footer
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border)] bg-[#fafbfa] px-5 py-3.5 sm:px-6',
        className,
      )}
    >
      {children}
    </footer>
  )
}
