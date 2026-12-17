import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'

type AuthFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'className' | 'onChange' | 'type' | 'value'
> & {
  label: string
  icon: ReactNode
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'password'
  error?: string
  hint?: string
  labelHint?: string
}

export function AuthField({
  label,
  icon,
  value,
  onChange,
  type = 'text',
  error,
  hint,
  labelHint,
  id,
  ...inputProps
}: AuthFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const errorId = `${fieldId}-error`
  const hintId = `${fieldId}-hint`
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={fieldId}>
        {label}
        {labelHint ? <span>{labelHint}</span> : null}
      </label>

      <div className={`auth-input-wrap${error ? ' is-invalid' : ''}`}>
        {icon}
        <input
          {...inputProps}
          id={fieldId}
          type={isPassword && visible ? 'text' : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        {isPassword ? (
          <button
            type="button"
            className="auth-toggle"
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={visible}
          >
            {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="auth-error" id={errorId}>
          <AlertCircle aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="auth-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
