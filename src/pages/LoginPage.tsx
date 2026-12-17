import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  Lock,
  ShieldCheck,
  Sparkles,
  Sprout,
  Target,
  TrendingUp,
  UserRound,
} from 'lucide-react'
import { forgotPasswordRequest, loginWithIdentifier } from '@/api/agroAuth'
import { getErrorMessage } from '@/lib/forms'
import { useAuthStore } from '@/stores/useAuthStore'
import { cn } from '@/lib/utils'

type Mode = 'login' | 'forgot'
type LoadingState = 'form' | 'demo-admin' | 'demo-member' | 'forgot' | null

const DEMO_ADMIN = { email: 'admin@innovacionagro.ec', password: 'AdminAgro2026!' }
const DEMO_MEMBER = { email: 'luis.vera@innovacionagro.ec', password: 'SocioAgro2026!' }

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const state = location.state as { from?: unknown } | null
  const redirectTo = typeof state?.from === 'string' && state.from.startsWith('/') ? state.from : '/'

  const isAuthenticated = useAuthStore((store) => store.isAuthenticated)
  const setSession = useAuthStore((store) => store.setSession)

  const [mode, setMode] = useState<Mode>('login')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState<LoadingState>(null)
  const [forgotSent, setForgotSent] = useState(false)

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  async function performLogin(loginIdentifier: string, loginPassword: string) {
    try {
      const session = await loginWithIdentifier(loginIdentifier, loginPassword)
      queryClient.clear()
      setSession(session)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setLoading(null)
    }
  }

  function validateLogin(): boolean {
    const nextErrors: typeof errors = {}
    if (!identifier.trim()) nextErrors.identifier = 'Ingresa tu correo, usuario o número de cédula.'
    if (!password) nextErrors.password = 'Ingresa tu contraseña.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setFormError('')

    if (mode === 'forgot') {
      const clean = identifier.trim()
      if (!clean) {
        setErrors({ identifier: 'Ingresa el correo electrónico asociado a tu cuenta.' })
        return
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        setErrors({ identifier: 'Ingresa un correo electrónico válido.' })
        return
      }
      setErrors({})
      setLoading('forgot')
      try {
        await forgotPasswordRequest(clean)
        setForgotSent(true)
      } catch (error) {
        setFormError(getErrorMessage(error))
      } finally {
        setLoading(null)
      }
      return
    }

    if (!validateLogin()) return
    setLoading('form')
    await performLogin(identifier, password)
  }

  async function handleDemoLogin(kind: 'admin' | 'member') {
    if (loading) return
    const credentials = kind === 'admin' ? DEMO_ADMIN : DEMO_MEMBER
    setMode('login')
    setForgotSent(false)
    setErrors({})
    setFormError('')
    setIdentifier(credentials.email)
    setPassword(credentials.password)
    setLoading(kind === 'admin' ? 'demo-admin' : 'demo-member')
    await performLogin(credentials.email, credentials.password)
  }

  function goToForgot() {
    setMode('forgot')
    setForgotSent(false)
    setErrors({})
    setFormError('')
    setPassword('')
  }

  function backToLogin() {
    setMode('login')
    setForgotSent(false)
    setErrors({})
    setFormError('')
    setPassword('')
  }

  const busy = loading !== null

  return (
    <div className="login-page">
      {/*<aside className="login-story" aria-label="Bienvenida a la Caja de Ahorro Innovación del Agro">*/}
      {/*  <div className="story-orb story-orb-one" aria-hidden="true" />*/}
      {/*  <div className="story-orb story-orb-two" aria-hidden="true" />*/}

      {/*  <div className="story-top">*/}
      {/*    <span className="story-mark" aria-hidden="true">*/}
      {/*      <Sprout size={17} strokeWidth={2.2} />*/}
      {/*    </span>*/}
      {/*    <span className="story-top-label">Caja de Ahorro</span>*/}
      {/*    <span className="story-top-tag">Desde el campo, para ti</span>*/}
      {/*  </div>*/}

      {/*  <div className="story-copy">*/}
      {/*    <span className="story-kicker">Innovación del Agro</span>*/}
      {/*    <h1>*/}
      {/*      Tu esfuerzo de hoy,*/}
      {/*      <br />*/}
      {/*      <em>la cosecha</em> de mañana.*/}
      {/*    </h1>*/}
      {/*    <p>*/}
      {/*      Ahorra con propósito, haz crecer tu dinero y alcanza las metas que imaginas para tu familia y tu tierra.*/}
      {/*    </p>*/}
      {/*  </div>*/}

      {/*  <div className="story-art" aria-hidden="true">*/}
      {/*    <svg viewBox="0 0 560 310" fill="none" xmlns="http://www.w3.org/2000/svg">*/}
      {/*      <defs>*/}
      {/*        <linearGradient id="agro-hill-back" x1="280" y1="120" x2="280" y2="310" gradientUnits="userSpaceOnUse">*/}
      {/*          <stop stopColor="#8FAF58" stopOpacity=".38" />*/}
      {/*          <stop offset="1" stopColor="#8FAF58" stopOpacity=".05" />*/}
      {/*        </linearGradient>*/}
      {/*        <linearGradient id="agro-hill-mid" x1="280" y1="160" x2="280" y2="310" gradientUnits="userSpaceOnUse">*/}
      {/*          <stop stopColor="#F4C414" stopOpacity=".22" />*/}
      {/*          <stop offset="1" stopColor="#F4C414" stopOpacity=".02" />*/}
      {/*        </linearGradient>*/}
      {/*        <linearGradient id="agro-hill-front" x1="280" y1="210" x2="280" y2="310" gradientUnits="userSpaceOnUse">*/}
      {/*          <stop stopColor="#FFFFFF" stopOpacity=".16" />*/}
      {/*          <stop offset="1" stopColor="#FFFFFF" stopOpacity=".03" />*/}
      {/*        </linearGradient>*/}
      {/*        <linearGradient id="agro-growth" x1="40" y1="250" x2="430" y2="80" gradientUnits="userSpaceOnUse">*/}
      {/*          <stop stopColor="#F4C414" />*/}
      {/*          <stop offset="1" stopColor="#FFFFFF" />*/}
      {/*        </linearGradient>*/}
      {/*      </defs>*/}

      {/*      <circle cx="436" cy="64" r="74" stroke="#FFFFFF" strokeOpacity=".1" strokeDasharray="3 10" />*/}
      {/*      <circle cx="436" cy="64" r="48" fill="#F4C414" />*/}
      {/*      <circle cx="436" cy="64" r="48" stroke="#FFFFFF" strokeOpacity=".28" />*/}
      {/*      <circle cx="422" cy="50" r="9" fill="#FFFFFF" fillOpacity=".28" />*/}

      {/*      <path d="M0 214C86 168 166 174 250 203C330 231 430 217 560 150V310H0V214Z" fill="url(#agro-hill-back)" />*/}
      {/*      <path d="M0 252C104 208 178 220 272 247C362 273 452 253 560 200V310H0V252Z" fill="url(#agro-hill-mid)" />*/}
      {/*      <path d="M0 286C110 254 190 262 300 282C388 298 478 282 560 252V310H0V286Z" fill="url(#agro-hill-front)" />*/}
      {/*      <path d="M0 300C120 274 220 280 330 296" stroke="#FFFFFF" strokeOpacity=".16" strokeWidth="1.5" />*/}
      {/*      <path d="M30 268C128 236 208 240 300 260" stroke="#FFFFFF" strokeOpacity=".1" strokeWidth="1.5" />*/}
      {/*      <path d="M310 232C392 220 470 200 548 166" stroke="#FFFFFF" strokeOpacity=".12" strokeWidth="1.5" />*/}

      {/*      <path*/}
      {/*        d="M44 268C112 258 150 244 206 212C262 180 306 170 356 142C386 126 406 104 430 78"*/}
      {/*        stroke="url(#agro-growth)"*/}
      {/*        strokeWidth="3.5"*/}
      {/*        strokeLinecap="round"*/}
      {/*      />*/}
      {/*      {[*/}
      {/*        [44, 268],*/}
      {/*        [112, 250],*/}
      {/*        [168, 230],*/}
      {/*        [226, 202],*/}
      {/*        [286, 174],*/}
      {/*        [344, 147],*/}
      {/*        [398, 108],*/}
      {/*        [430, 78],*/}
      {/*      ].map(([cx, cy], index) => (*/}
      {/*        <g key={`${cx}-${cy}`}>*/}
      {/*          <circle cx={cx} cy={cy} r={index === 7 ? 9 : 5} fill={index === 7 ? '#F4C414' : '#FFFFFF'} />*/}
      {/*          {index === 7 ? <circle cx={cx} cy={cy} r="16" stroke="#F4C414" strokeOpacity=".45" /> : null}*/}
      {/*        </g>*/}
      {/*      ))}*/}

      {/*      <g transform="translate(478 214)">*/}
      {/*        <path d="M18 58V14" stroke="#F4C414" strokeWidth="3.5" strokeLinecap="round" />*/}
      {/*        <path d="M18 34C4 34 -4 23 -5 8C9 8 18 18 18 34Z" fill="#F4C414" />*/}
      {/*        <path d="M18 24C32 24 40 13 41 -2C27 -2 18 8 18 24Z" fill="#FFFFFF" fillOpacity=".85" />*/}
      {/*        <ellipse cx="18" cy="60" rx="24" ry="4" fill="#000000" fillOpacity=".18" />*/}
      {/*      </g>*/}
      {/*    </svg>*/}
      {/*  </div>*/}

      {/*  <ul className="story-points">*/}
      {/*    <li>*/}
      {/*      <span className="story-point-icon">*/}
      {/*        <Target size={18} />*/}
      {/*      </span>*/}
      {/*      <div>*/}
      {/*        <b>Ahorro con propósito</b>*/}
      {/*        <small>Planifica y mira crecer tus sueños.</small>*/}
      {/*      </div>*/}
      {/*    </li>*/}
      {/*    <li>*/}
      {/*      <span className="story-point-icon">*/}
      {/*        <TrendingUp size={18} />*/}
      {/*      </span>*/}
      {/*      <div>*/}
      {/*        <b>Ahorro que crece</b>*/}
      {/*        <small>Rendimientos que premian tu constancia.</small>*/}
      {/*      </div>*/}
      {/*    </li>*/}
      {/*    <li>*/}
      {/*      <span className="story-point-icon">*/}
      {/*        <Leaf size={18} />*/}
      {/*      </span>*/}
      {/*      <div>*/}
      {/*        <b>Crédito justo</b>*/}
      {/*        <small>Impulso para tu producción y tu hogar.</small>*/}
      {/*      </div>*/}
      {/*    </li>*/}
      {/*  </ul>*/}

      {/*  <div className="story-footer">*/}
      {/*    <span>Innovación del Agro · Ecuador</span>*/}
      {/*    <span className="story-footer-line" aria-hidden="true" />*/}
      {/*    <span>Socios que cosechan futuro</span>*/}
      {/*  </div>*/}
      {/*</aside>*/}

      {/*<main className="login-panel">*/}
      <div className="login-container">
        <section className="login-card" aria-labelledby="login-title">
          <div className="login-logo">
            <img
              src="/assets/logo-agro.jpeg"
              alt="Logo de Caja de Ahorro Innovación del Agro"
              width={152}
              height={152}
            />
          </div>

          <div className="login-heading">
            <h1 id="login-title">Innovación del Agro</h1>
            <p className="login-slogan">Ahorra y fortalece tu futuro</p>
          </div>

          {mode === 'forgot' ? (
            <div className="login-form-wrap">
              <div className="login-form-intro">
                <h2>Recupera tu acceso</h2>
                <p>Escribe el correo electrónico de tu cuenta y te enviaremos las instrucciones para crear una nueva contraseña.</p>
              </div>

              {forgotSent ? (
                <div className="login-success" role="status">
                  <span className="login-success-icon">
                    <CheckCircle2 size={22} />
                  </span>
                  <div>
                    <b>Revisa tu correo</b>
                    <p>
                      Si el correo coincide con una cuenta registrada, recibirás un enlace de recuperación en los próximos
                      minutos. Recuerda revisar la carpeta de spam.
                    </p>
                  </div>
                </div>
              ) : (
                <form className="login-form" onSubmit={handleSubmit} noValidate>
                  {formError ? (
                    <div className="login-alert" role="alert">
                      <AlertCircle size={17} aria-hidden="true" />
                      <span>{formError}</span>
                    </div>
                  ) : null}
                  <div className={cn('login-field', errors.identifier && 'has-error')}>
                    <label htmlFor="forgot-identifier">Correo electrónico</label>
                    <div className="login-input-shell">
                      <UserRound size={18} aria-hidden="true" />
                      <input
                        id="forgot-identifier"
                        name="identifier"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="nombre@correo.com"
                        value={identifier}
                        onChange={(event) => {
                          setIdentifier(event.target.value)
                          setErrors({})
                          setFormError('')
                        }}
                        disabled={busy}
                        autoFocus
                      />
                    </div>
                    {errors.identifier ? (
                      <p className="login-field-error" role="alert">
                        <AlertCircle size={13} /> {errors.identifier}
                      </p>
                    ) : null}
                  </div>

                  <button type="submit" className="login-submit" disabled={busy}>
                    {loading === 'forgot' ? (
                      <>
                        <span className="spinner" aria-hidden="true" /> Enviando instrucciones…
                      </>
                    ) : (
                      <>
                        Enviar instrucciones <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </form>
              )}

              <button type="button" className="login-back" onClick={backToLogin}>
                <ArrowLeft size={15} /> Volver a iniciar sesión
              </button>
            </div>
          ) : (
            <>
              <form className="login-form" onSubmit={handleSubmit} noValidate>
                {formError ? (
                  <div className="login-alert" role="alert">
                    <AlertCircle size={17} aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <div className={cn('login-field', errors.identifier && 'has-error')}>
                  <label htmlFor="login-identifier">Correo, usuario o cédula</label>
                  <div className="login-input-shell">
                    <UserRound size={18} aria-hidden="true" />
                    <input
                      id="login-identifier"
                      name="identifier"
                      type="text"
                      inputMode="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="admin@innovacionagro.ec"
                      value={identifier}
                      onChange={(event) => {
                        setIdentifier(event.target.value)
                        setErrors((current) => ({ ...current, identifier: undefined }))
                        setFormError('')
                      }}
                      disabled={busy}
                      aria-invalid={errors.identifier ? true : undefined}
                    />
                  </div>
                  {errors.identifier ? (
                    <p className="login-field-error" role="alert">
                      <AlertCircle size={13} /> {errors.identifier}
                    </p>
                  ) : null}
                </div>

                <div className={cn('login-field', errors.password && 'has-error')}>
                  <label htmlFor="login-password">Contraseña</label>
                  <div className="login-input-shell">
                    <Lock size={18} aria-hidden="true" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Ingresa tu contraseña"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        setErrors((current) => ({ ...current, password: undefined }))
                        setFormError('')
                      }}
                      disabled={busy}
                      aria-invalid={errors.password ? true : undefined}
                    />
                    <button
                      type="button"
                      className="login-eye"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password ? (
                    <p className="login-field-error" role="alert">
                      <AlertCircle size={13} /> {errors.password}
                    </p>
                  ) : null}
                </div>

                <div className="login-helper-row">
                  <span className="login-secure">
                    <ShieldCheck size={14} /> Conexión segura
                  </span>
                  <button type="button" className="login-forgot" onClick={goToForgot}>
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>

                <button type="submit" className="login-submit" disabled={busy}>
                  {loading === 'form' ? (
                    <>
                      <span className="spinner" aria-hidden="true" /> Ingresando…
                    </>
                  ) : (
                    <>
                      Iniciar Sesión <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>

              <div className="login-divider" aria-hidden="true">
                <span />
                <em>o explora con una cuenta de demostración</em>
                <span />
              </div>

              {/*<div className="login-demo">*/}
              {/*  <div className="login-demo-copy">*/}
              {/*    <span className="login-demo-icon" aria-hidden="true">*/}
              {/*      <Sparkles size={17} />*/}
              {/*    </span>*/}
              {/*    <div>*/}
              {/*      <b>Cuentas de demostración · API real</b>*/}
              {/*      <p>*/}
              {/*        <strong>Administración:</strong> <code>{DEMO_ADMIN.email}</code> · <code>{DEMO_ADMIN.password}</code>*/}
              {/*        <br />*/}
              {/*        <strong>Socio:</strong> <code>{DEMO_MEMBER.email}</code> · <code>{DEMO_MEMBER.password}</code>*/}
              {/*      </p>*/}
              {/*    </div>*/}
              {/*  </div>*/}
              {/*  <div className="login-demo-actions">*/}
              {/*    <button*/}
              {/*      type="button"*/}
              {/*      className="login-demo-btn"*/}
              {/*      onClick={() => handleDemoLogin('admin')}*/}
              {/*      disabled={busy}*/}
              {/*    >*/}
              {/*      {loading === 'demo-admin' ? (*/}
              {/*        <>*/}
              {/*          <span className="spinner spinner-dark" aria-hidden="true" /> Entrando…*/}
              {/*        </>*/}
              {/*      ) : (*/}
              {/*        <>*/}
              {/*          Entrar como administrador <ArrowRight size={15} />*/}
              {/*        </>*/}
              {/*      )}*/}
              {/*    </button>*/}
              {/*    <button*/}
              {/*      type="button"*/}
              {/*      className="login-demo-btn is-secondary"*/}
              {/*      onClick={() => handleDemoLogin('member')}*/}
              {/*      disabled={busy}*/}
              {/*    >*/}
              {/*      {loading === 'demo-member' ? (*/}
              {/*        <>*/}
              {/*          <span className="spinner spinner-dark" aria-hidden="true" /> Entrando…*/}
              {/*        </>*/}
              {/*      ) : (*/}
              {/*        'Entrar como socio'*/}
              {/*      )}*/}
              {/*    </button>*/}
              {/*  </div>*/}
              {/*</div>*/}
            </>
          )}
        </section>
        <p className="login-copyright">
          © {new Date().getFullYear()} Caja de Ahorro Innovación del Agro · Ahorra y fortalece tu futuro
        </p>
      </div>
      {/*</main>*/}
    </div>
  )
}
