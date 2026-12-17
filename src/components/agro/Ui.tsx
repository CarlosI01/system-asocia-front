import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export type Tone = 'green' | 'orange' | 'gold' | 'brown' | 'neutral' | 'success' | 'danger'

/* ------------------------------------------------------------------ */
/* Botones                                                             */
/* ------------------------------------------------------------------ */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'terracotta' | 'secondary' | 'ghost' | 'outline-orange' | 'dark' | 'danger-ghost'
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  iconRight?: ReactNode
  fullWidth?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  fullWidth,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn('btn', `btn-${variant}`, `btn-${size}`, fullWidth && 'btn-full', className)}
      {...rest}
    >
      {icon ? <span className="btn-icon">{icon}</span> : null}
      {children ? <span className="btn-label">{children}</span> : null}
      {iconRight ? <span className="btn-icon btn-icon-right">{iconRight}</span> : null}
    </button>
  )
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  tone?: 'neutral' | 'green' | 'orange' | 'danger'
  size?: 'sm' | 'md'
}

export function IconButton({ label, tone = 'neutral', size = 'md', className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn('icon-btn', `icon-btn-${tone}`, `icon-btn-${size}`, className)}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Tarjetas y badges                                                   */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className,
  id,
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  id?: string
  as?: 'section' | 'article' | 'div'
}) {
  return (
    <Tag id={id} className={cn('card', className)}>
      {children}
    </Tag>
  )
}

export function CardHeader({
  kicker,
  title,
  subtitle,
  action,
  className,
}: {
  kicker?: string
  title: string
  subtitle?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('card-head', className)}>
      <div className="card-head-copy">
        {kicker ? <span className="card-kicker">{kicker}</span> : null}
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action ? <div className="card-head-action">{action}</div> : null}
    </header>
  )
}

export function Badge({
  tone = 'neutral',
  children,
  dot,
  className,
}: {
  tone?: Tone
  children: ReactNode
  dot?: boolean
  className?: string
}) {
  return (
    <span className={cn('badge', `badge-${tone}`, className)}>
      {dot ? <span className="badge-dot" aria-hidden="true" /> : null}
      {children}
    </span>
  )
}

export function ProgressBar({
  value,
  tone = 'green',
  height = 8,
  label,
  className,
}: {
  value: number
  tone?: 'green' | 'orange' | 'gold' | 'brown'
  height?: number
  label?: string
  className?: string
}) {
  const safe = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  return (
    <div
      className={cn('progress-track', `progress-${tone}`, className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(safe)}
      aria-label={label}
      style={{ height }}
    >
      <span className="progress-fill" style={{ width: `${safe}%` }} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Formularios                                                         */
/* ------------------------------------------------------------------ */

type FieldShellProps = {
  id: string
  label: string
  hint?: string
  error?: string
  optional?: boolean
  className?: string
  children: ReactNode
}

export function FieldShell({ id, label, hint, error, optional, className, children }: FieldShellProps) {
  return (
    <div className={cn('field', error && 'field-invalid', className)}>
      <label htmlFor={id} className="field-label">
        <span>{label}</span>
        {optional ? <em>Opcional</em> : null}
      </label>
      {children}
      {error ? (
        <p className="field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  id: string
  label: string
  hint?: string
  error?: string
  icon?: ReactNode
  prefix?: string
  rightSlot?: ReactNode
  optional?: boolean
  fieldClassName?: string
}

export function TextField({
  id,
  label,
  hint,
  error,
  icon,
  prefix,
  rightSlot,
  optional,
  fieldClassName,
  className,
  ...rest
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={fieldClassName}>
      <div className={cn('input-shell', error && 'is-invalid', prefix && 'has-prefix')}>
        {icon ? <span className="input-icon">{icon}</span> : null}
        {prefix ? <span className="input-prefix">{prefix}</span> : null}
        <input
          id={id}
          className={cn('input-control', className)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          {...rest}
        />
        {rightSlot ? <span className="input-right">{rightSlot}</span> : null}
      </div>
    </FieldShell>
  )
}

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  id: string
  label: string
  hint?: string
  error?: string
  fieldClassName?: string
}

export function SelectField({ id, label, hint, error, fieldClassName, className, children, ...rest }: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={fieldClassName}>
      <div className={cn('select-shell', error && 'is-invalid')}>
        <select
          id={id}
          className={cn('select-control', className)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          {...rest}
        >
          {children}
        </select>
      </div>
    </FieldShell>
  )
}

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  id: string
  label: string
  hint?: string
  error?: string
  optional?: boolean
  fieldClassName?: string
}

export function TextAreaField({ id, label, hint, error, optional, fieldClassName, className, ...rest }: TextAreaFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} className={fieldClassName}>
      <textarea
        id={id}
        className={cn('textarea-control', error && 'is-invalid', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...rest}
      />
    </FieldShell>
  )
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  icon?: ReactNode
  tone?: Tone
  size?: 'sm' | 'md' | 'lg'
  children: ReactNode
  footer?: ReactNode
}

export function Modal({ open, onClose, title, subtitle, icon, tone = 'green', size = 'md', children, footer }: ModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const getFocusable = () => {
      const card = cardRef.current
      if (!card) return [] as HTMLElement[]
      return Array.from(
        card.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null || element === document.activeElement)
    }

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const card = cardRef.current
      if (!card) return
      const focusable = getFocusable()
      if (focusable.length === 0) {
        event.preventDefault()
        card.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !card.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !card.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKey)
    const timer = window.setTimeout(() => {
      const card = cardRef.current
      const target = card?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [data-autofocus]',
      )
      ;(target ?? card)?.focus()
    }, 40)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
      window.clearTimeout(timer)
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={cardRef}
        className={cn('modal-card', `modal-${size}`)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="modal-head">
          <div className="modal-head-copy">
            {icon ? <span className={cn('modal-icon', `tone-${tone}`)}>{icon}</span> : null}
            <div>
              <h2>{title}</h2>
              {subtitle ? <p>{subtitle}</p> : null}
            </div>
          </div>
          <IconButton label="Cerrar" onClick={onClose} size="sm">
            <X size={18} />
          </IconButton>
        </header>
        <div className="modal-body">{children}</div>
        {footer ? <footer className="modal-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}

type ConfirmDialogProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'green' | 'orange'
  icon?: ReactNode
  loading?: boolean
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  icon,
  loading,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      tone={tone === 'danger' ? 'orange' : tone}
      icon={icon ?? <AlertTriangle size={20} />}
    >
      <p className="confirm-text">{message}</p>
      <div className="modal-actions-row">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={tone === 'danger' ? 'terracotta' : 'primary'}
          onClick={onConfirm}
          disabled={loading}
          data-autofocus
        >
          {loading ? 'Procesando…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Cabecera de página y estados vacíos                                 */
/* ------------------------------------------------------------------ */

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string
  title: string
  subtitle: string
  actions?: ReactNode
}) {
  return (
    <header className="page-head">
      <div className="page-head-copy">
        <span className="page-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">{icon}</span>
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function StatusNote({
  tone = 'green',
  children,
}: {
  tone?: 'green' | 'gold' | 'orange' | 'neutral' | 'brown'
  children: ReactNode
}) {
  const icon =
    tone === 'gold' || tone === 'orange' ? <Info size={15} /> : tone === 'green' ? <CheckCircle2 size={15} /> : <Info size={15} />
  return (
    <div className={cn('status-note', `note-${tone}`)}>
      <span className="status-note-icon">{icon}</span>
      <div>{children}</div>
    </div>
  )
}

export function useAutoId(prefix: string) {
  const id = useId()
  return `${prefix}-${id.replace(/:/g, '')}`
}
