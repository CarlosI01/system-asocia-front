import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { AuthField } from '@/features/auth/AuthField'
import { useChangePassword } from '@/features/auth/hooks'
import {
  changePasswordSchema,
  zodFieldErrors,
  type FieldErrors,
} from '@/features/auth/schemas'

type ChangeFormValues = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

const initialValues: ChangeFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

export function ChangePasswordPage() {
  const changePassword = useChangePassword()
  const [values, setValues] = useState<ChangeFormValues>(initialValues)
  const [errors, setErrors] = useState<FieldErrors<keyof ChangeFormValues>>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const loading = changePassword.isPending

  function updateValue(field: keyof ChangeFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setApiError(null)
    setDone(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return

    const result = changePasswordSchema.safeParse(values)
    if (!result.success) {
      setErrors(zodFieldErrors(result.error, ['currentPassword', 'newPassword', 'confirmPassword']))
      return
    }

    setErrors({})
    setApiError(null)

    try {
      await changePassword.mutateAsync(result.data)
      setValues(initialValues)
      setDone(true)
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'No pudimos cambiar tu contraseña.')
    }
  }

  return (
    <div className="auth-screen">
      <main className="auth-form-panel">
        <div className="auth-form-top">
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={14} aria-hidden="true" />
            Volver al panel
          </Link>
          <span className="auth-secure">
            <ShieldCheck size={12} aria-hidden="true" />
            Sesión protegida
          </span>
        </div>

        <section className="auth-card" aria-labelledby="change-password-title">
          <div className="auth-card-head">
            <span className="auth-eyebrow">SEGURIDAD DE LA CUENTA</span>
            <h2 id="change-password-title">Cambia tu contraseña.</h2>
            <p>Al guardar, se cerrarán las demás sesiones activas y esta continuará vigente.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {apiError ? (
              <div className="auth-alert is-error" role="alert">
                <AlertCircle aria-hidden="true" />
                <span>{apiError}</span>
              </div>
            ) : null}

            {done ? (
              <div className="auth-alert is-success" role="status">
                <CheckCircle2 aria-hidden="true" />
                <span>Contraseña actualizada. Las demás sesiones fueron revocadas.</span>
              </div>
            ) : null}

            <AuthField
              id="change-current-password"
              name="currentPassword"
              type="password"
              label="Contraseña actual"
              placeholder="Tu contraseña actual"
              autoComplete="current-password"
              icon={<Lock aria-hidden="true" />}
              value={values.currentPassword}
              onChange={(value) => updateValue('currentPassword', value)}
              error={errors.currentPassword}
              required
            />

            <AuthField
              id="change-new-password"
              name="newPassword"
              type="password"
              label="Nueva contraseña"
              labelHint="Mín. 8 caracteres"
              hint="Incluye al menos una letra y un número."
              placeholder="Crea una contraseña"
              autoComplete="new-password"
              icon={<KeyRound aria-hidden="true" />}
              value={values.newPassword}
              onChange={(value) => updateValue('newPassword', value)}
              error={errors.newPassword}
              required
            />

            <AuthField
              id="change-confirm-password"
              name="confirmPassword"
              type="password"
              label="Confirmar nueva contraseña"
              placeholder="Repite tu nueva contraseña"
              autoComplete="new-password"
              icon={<KeyRound aria-hidden="true" />}
              value={values.confirmPassword}
              onChange={(value) => updateValue('confirmPassword', value)}
              error={errors.confirmPassword}
              required
            />

            <button
              type="submit"
              className="button button-primary auth-submit"
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="auth-spinner" size={16} aria-hidden="true" />
                  Guardando...
                </>
              ) : (
                'Guardar contraseña'
              )}
            </button>
          </form>
        </section>

        <p className="auth-footer">ASOCIA · Ecuador · USD</p>
      </main>
    </div>
  )
}

export default ChangePasswordPage
