import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import { AuthField } from '@/features/auth/AuthField'
import { useResetPassword } from '@/features/auth/hooks'
import {
  resetPasswordSchema,
  zodFieldErrors,
  type AuthFormErrors,
} from '@/features/auth/schemas'

type ResetFormValues = {
  password: string
  confirmPassword: string
}

const initialValues: ResetFormValues = {
  password: '',
  confirmPassword: '',
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = (searchParams.get('token') ?? '').trim()
  const resetPassword = useResetPassword()

  const [values, setValues] = useState<ResetFormValues>(initialValues)
  const [errors, setErrors] = useState<AuthFormErrors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const loading = resetPassword.isPending

  function updateValue(field: keyof ResetFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setApiError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || !token) return

    const result = resetPasswordSchema.safeParse({ token, ...values })
    if (!result.success) {
      setErrors(zodFieldErrors(result.error, ['password', 'confirmPassword']))
      return
    }

    setErrors({})
    setApiError(null)

    try {
      await resetPassword.mutateAsync({
        token: result.data.token,
        password: result.data.password,
      })
      setDone(true)
      setValues(initialValues)
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'No pudimos restablecer tu contraseña.')
    }
  }

  return (
    <div className="auth-screen">
      <main className="auth-form-panel">
        <div className="auth-form-top">
          <Link to="/login" className="auth-back-link">
            <ArrowLeft size={14} aria-hidden="true" />
            Volver al ingreso
          </Link>
          <span className="auth-secure">
            <ShieldCheck size={12} aria-hidden="true" />
            Token de un solo uso
          </span>
        </div>

        <section className="auth-card" aria-labelledby="reset-title">
          {!token ? (
            <>
              <div className="auth-card-head">
                <span className="auth-eyebrow">ENLACE INVÁLIDO</span>
                <h2 id="reset-title">Este enlace no es válido.</h2>
                <p>Solicita un nuevo correo de recuperación para continuar.</p>
              </div>
              <div className="auth-alert is-error" role="alert">
                <AlertCircle aria-hidden="true" />
                <span>El enlace no incluye un token de recuperación.</span>
              </div>
              <Link className="button button-primary auth-submit" to="/login">
                Ir al ingreso
              </Link>
            </>
          ) : done ? (
            <>
              <div className="auth-card-head">
                <span className="auth-eyebrow">CONTRASEÑA ACTUALIZADA</span>
                <h2 id="reset-title">Todo listo.</h2>
                <p>Tu contraseña cambió correctamente. Por seguridad, cerramos todas tus sesiones.</p>
              </div>
              <div className="auth-alert is-success" role="status">
                <CheckCircle2 aria-hidden="true" />
                <span>Ya puedes ingresar con tu nueva contraseña.</span>
              </div>
              <Link className="button button-primary auth-submit" to="/login">
                Ingresar a mi espacio
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <div className="auth-card-head">
                <span className="auth-eyebrow">RECUPERAR ACCESO</span>
                <h2 id="reset-title">Crea una nueva contraseña.</h2>
                <p>Usa al menos 8 caracteres, con una letra y un número.</p>
              </div>

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {apiError ? (
                  <div className="auth-alert is-error" role="alert">
                    <AlertCircle aria-hidden="true" />
                    <span>{apiError}</span>
                  </div>
                ) : null}

                <AuthField
                  id="reset-password"
                  name="password"
                  type="password"
                  label="Nueva contraseña"
                  labelHint="Mín. 8 caracteres"
                  hint="Incluye al menos una letra y un número."
                  placeholder="Crea una contraseña"
                  autoComplete="new-password"
                  icon={<Lock aria-hidden="true" />}
                  value={values.password}
                  onChange={(value) => updateValue('password', value)}
                  error={errors.password}
                  required
                />

                <AuthField
                  id="reset-confirm-password"
                  name="confirmPassword"
                  type="password"
                  label="Confirmar contraseña"
                  placeholder="Repite tu contraseña"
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
                      Actualizando...
                    </>
                  ) : (
                    <>
                      Guardar nueva contraseña
                      <ArrowRight size={16} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </section>

        <p className="auth-footer">ASOCIA · Ecuador · USD</p>
      </main>
    </div>
  )
}

export default ResetPasswordPage
