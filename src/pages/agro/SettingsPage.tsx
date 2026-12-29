import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Percent,
  Phone,
  PiggyBank,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  IconButton,
  PageHeader,
  SelectField,
  TextField,
} from '@/components/agro/Ui'
import {
  Button as UiButton,
  Card as UiCard,
  Input,
  Label,
} from '@/components/ui'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import { changePasswordRequest } from '@/api/agroAuth'
import { formatDate, formatDateLong, initials, money, parseAmount } from '@/lib/agroFormat'
import { ratePercent } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import { membersApi } from '@/features/members/api'
import { configurationApi } from '@/features/configuration/api'
import { CommitteeAuthoritiesCard } from '@/features/configuration/SettingsPage'
import { useAuthStore } from '@/stores/useAuthStore'
import { cn } from '@/lib/utils'

type SettingsTab = 'perfil' | 'seguridad' | 'plan'

const TABS: Array<{ value: SettingsTab; label: string; icon: typeof UserRound }> = [
  { value: 'perfil', label: 'Perfil', icon: UserRound },
  { value: 'seguridad', label: 'Seguridad', icon: ShieldCheck },
  { value: 'plan', label: 'Plan de ahorro', icon: PiggyBank },
]

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador general',
  treasurer: 'Tesorería',
  member: 'Socio',
}

function statusText(status?: string): string {
  switch (status) {
    case 'active':
      return 'Activo'
    case 'pending':
      return 'Pendiente'
    case 'warning':
      return 'En advertencia'
    case 'suspended':
      return 'Suspendido'
    case 'withdrawn':
      return 'Retirado'
    default:
      return status ?? 'Activo'
  }
}

function contactValue(memberDetail: ReturnType<typeof useMember>['memberDetail'], kind: string): string {
  const contact = memberDetail?.contacts?.find((item) => item.kind === kind && item.isPrimary)
  const fallback = memberDetail?.contacts?.find((item) => item.kind === kind)
  return (contact ?? fallback)?.value ?? ''
}

export default function SettingsPage() {
  const { toast } = useFinanceUi()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    memberId,
    memberName,
    memberCode,
    memberStatus,
    memberDetail,
    savings,
    configuration,
    isStaff,
    canEditProfile,
    canEditConfig,
    invalidateAll,
    scope,
  } = useMember()
  const authUser = useAuthStore((state) => state.user)
  const roles = useAuthStore((state) => state.roles)

  const initialTab = (searchParams.get('tab') as SettingsTab) || 'perfil'
  const [tab, setTab] = useState<SettingsTab>(
    initialTab === 'seguridad' || initialTab === 'plan' ? initialTab : 'perfil',
  )

  useEffect(() => {
    const requested = searchParams.get('tab')
    if (requested === 'perfil' || requested === 'seguridad' || requested === 'plan') setTab(requested)
  }, [searchParams])

  function selectTab(next: SettingsTab) {
    setTab(next)
    setSearchParams({ tab: next }, { replace: true })
  }

  /* ---------------- Perfil ---------------- */
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [profileErrors, setProfileErrors] = useState<{ email?: string; phone?: string }>({})
  const [profileError, setProfileError] = useState('')

  useEffect(() => {
    if (!memberDetail) return
    setEmail(contactValue(memberDetail, 'email') || authUser?.email || '')
    setPhone(contactValue(memberDetail, 'phone') || '')
    setAddress(contactValue(memberDetail, 'address') || '')
    setProfileErrors({})
    setProfileError('')
  }, [memberDetail, authUser?.email])

  const profileMutation = useMutation({
    mutationFn: async () => {
      if (!memberId || !memberDetail) throw new Error('No hay un socio seleccionado.')
      return membersApi.update(memberId, {
        email: email.trim(),
        phone: phone.trim(),
        ...(address.trim() ? { address: address.trim() } : {}),
        version: memberDetail.member.version,
      })
    },
    onSuccess: () => {
      invalidateAll()
      toast('Los datos de contacto se actualizaron correctamente en la Caja.', 'success')
    },
    onError: (error) => setProfileError(getErrorMessage(error)),
  })

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEditProfile) return
    const errors: typeof profileErrors = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Ingresa un correo electrónico válido.'
    if (phone.trim().length < 7) errors.phone = 'Ingresa un teléfono de contacto válido.'
    setProfileErrors(errors)
    setProfileError('')
    if (Object.keys(errors).length > 0) return
    profileMutation.mutate()
  }

  /* ---------------- Seguridad ---------------- */
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [passwordErrors, setPasswordErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  const [passwordError, setPasswordError] = useState('')

  const passwordMutation = useMutation({
    mutationFn: () => changePasswordRequest(currentPassword, newPassword),
    onSuccess: (response) => {
      const revoked = response?.revokedOtherSessions ?? 0
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordErrors({})
      setPasswordError('')
      toast(
        `Contraseña actualizada correctamente.${revoked > 0 ? ` Se cerraron ${revoked} sesión${revoked === 1 ? '' : 'es'} en otros dispositivos.` : ''}`,
        'success',
      )
    },
    onError: (error) => setPasswordError(getErrorMessage(error)),
  })

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: typeof passwordErrors = {}
    if (!currentPassword) errors.current = 'Escribe tu contraseña actual.'
    if (!newPassword) errors.next = 'Crea una nueva contraseña.'
    else if (newPassword.length < 8) errors.next = 'Usa al menos 8 caracteres.'
    else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      errors.next = 'Incluye al menos una letra y un número.'
    } else if (newPassword === currentPassword) {
      errors.next = 'La nueva contraseña debe ser diferente a la actual.'
    }
    if (!confirmPassword) errors.confirm = 'Confirma tu nueva contraseña.'
    else if (confirmPassword !== newPassword) errors.confirm = 'Las contraseñas no coinciden.'
    setPasswordErrors(errors)
    setPasswordError('')
    if (Object.keys(errors).length > 0) return
    passwordMutation.mutate()
  }

  const req = {
    length: newPassword.length >= 8,
    letter: /[A-Za-z]/.test(newPassword),
    number: /\d/.test(newPassword),
    different: newPassword.length > 0 && newPassword !== currentPassword,
  }

  /* ---------------- Plan de ahorro / configuración ---------------- */
  const [cfgContribution, setCfgContribution] = useState('')
  const [cfgInitialContribution, setCfgInitialContribution] = useState('')
  const [cfgClosingMonth, setCfgClosingMonth] = useState('12')
  const [cfgMinVoluntary, setCfgMinVoluntary] = useState('')
  const [cfgWithdrawalDays, setCfgWithdrawalDays] = useState('')
  const [cfgAdminExpense, setCfgAdminExpense] = useState('')
  const [cfgMonthlyAdminExpense, setCfgMonthlyAdminExpense] = useState('')
  const [cfgAttendanceFine, setCfgAttendanceFine] = useState('')
  const [cfgAllowException, setCfgAllowException] = useState(false)
  const [cfgErrors, setCfgErrors] = useState<Record<string, string>>({})
  const [cfgError, setCfgError] = useState('')
  const [cfgCreditRate, setCfgCreditRate] = useState('2.0000')
  const [creditRateError, setCreditRateError] = useState('')
  const [creditRateNotice, setCreditRateNotice] = useState('')

  useEffect(() => {
    if (!configuration) return
    setCfgCreditRate(String(configuration.tasaInteresCreditoMensual ?? '2.0000'))
    setCfgContribution(String(Number(configuration.montoAportacionMensual) || 0))
    setCfgInitialContribution(
      String(
        Number(
          configuration.montoAportacionInicial ??
            configuration.initialContributionAmount ??
            0,
        ) || 0,
      ),
    )
    setCfgClosingMonth(String(configuration.mesCierreAnual))
    setCfgMinVoluntary(String(Number(configuration.montoMinimoFondoVoluntario) || 0))
    setCfgWithdrawalDays(String(configuration.plazoMinimoRetiroAhorroDias))
    setCfgAdminExpense(String(Number(configuration.montoGastoAdministrativo) || 0))
    setCfgMonthlyAdminExpense(
      String(Number(configuration.montoGastoAdministrativoAhorroMensual ?? 1) || 0),
    )
    setCfgAttendanceFine(String(Number(configuration.montoMultaInasistenciaReunion) || 0))
    setCfgAllowException(Boolean(configuration.permiteExcepcionMonto))
    setCfgErrors({})
    setCfgError('')
  }, [configuration])

  const configMutation = useMutation({
    mutationFn: () =>
      configurationApi.update({
        montoAportacionMensual: parseAmount(cfgContribution).toFixed(2),
        montoAportacionInicial: parseAmount(cfgInitialContribution).toFixed(2),
        permiteExcepcionMonto: cfgAllowException,
        mesCierreAnual: Number(cfgClosingMonth),
        montoMinimoFondoVoluntario: parseAmount(cfgMinVoluntary).toFixed(2),
        montoGastoAdministrativo: parseAmount(cfgAdminExpense).toFixed(2),
        montoGastoAdministrativoAhorroMensual: parseAmount(cfgMonthlyAdminExpense).toFixed(2),
        plazoMinimoRetiroAhorroDias: Number(cfgWithdrawalDays),
        montoMultaInasistenciaReunion: parseAmount(cfgAttendanceFine).toFixed(2),
      }),
    onSuccess: () => {
      invalidateAll()
      void queryClient.invalidateQueries({ queryKey: ['configuration'] })
      void queryClient.invalidateQueries({ queryKey: ['members'] })
      void queryClient.invalidateQueries({ queryKey: ['savings'] })
      toast('Los parámetros de la Caja se actualizaron. El cambio aplica a todos los socios.', 'success')
    },
    onError: (error) => setCfgError(getErrorMessage(error)),
  })

  const creditRateMutation = useMutation({
    mutationFn: (rate: string) =>
      configurationApi.update({
        tasaInteresCreditoMensual: rate,
        reason: 'Actualización de tasa de interés mensual para créditos desde Configuración.',
      }),
    onSuccess: () => {
      invalidateAll()
      void queryClient.invalidateQueries({ queryKey: ['configuration'] })
      void queryClient.invalidateQueries({ queryKey: ['credit'] })
      setCreditRateError('')
      setCreditRateNotice(
        'Tasa mensual actualizada. Se congelará en los próximos créditos; los créditos existentes conservan su tasa original.',
      )
      toast('Tasa de interés mensual para créditos actualizada.', 'success')
    },
    onError: (error) => {
      setCreditRateNotice('')
      setCreditRateError(getErrorMessage(error))
    },
  })

  function handleCreditRateSubmit() {
    setCreditRateError('')
    setCreditRateNotice('')
    const raw = cfgCreditRate.trim().replace(',', '.')
    if (!/^\d{1,3}(\.\d{1,4})?$/.test(raw)) {
      setCreditRateError('Usa un porcentaje positivo con hasta 4 decimales (ej. 2 o 1.75).')
      return
    }
    const numeric = Number(raw)
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
      setCreditRateError('La tasa mensual debe estar entre 0% y 100%.')
      return
    }
    creditRateMutation.mutate(numeric.toFixed(4))
  }

  function handleConfigSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEditConfig) return
    const errors: Record<string, string> = {}
    if (parseAmount(cfgContribution) <= 0) errors.contribution = 'El monto de aportación debe ser mayor a cero.'
    if (parseAmount(cfgInitialContribution) < 0) errors.initialContribution = 'El monto del aporte inicial no puede ser negativo.'
    if (parseAmount(cfgMinVoluntary) < 0) errors.minVoluntary = 'El monto no puede ser negativo.'
    if (parseAmount(cfgAdminExpense) < 0) errors.adminExpense = 'El monto no puede ser negativo.'
    if (parseAmount(cfgMonthlyAdminExpense) < 0) {
      errors.monthlyAdminExpense = 'El monto no puede ser negativo.'
    }
    if (parseAmount(cfgAttendanceFine) < 0) errors.fine = 'El monto no puede ser negativo.'
    const days = Number(cfgWithdrawalDays)
    if (!Number.isInteger(days) || days < 0 || days > 3650) errors.days = 'Ingresa un número entero entre 0 y 3650 días.'
    setCfgErrors(errors)
    setCfgError('')
    if (Object.keys(errors).length > 0) return
    configMutation.mutate()
  }

  const identityNumber = memberDetail?.person.identityNumber ?? ''
  const username = memberDetail?.user?.username ?? ''
  const joinedOn = memberDetail?.member.joinedOn ?? savings?.member.joinedOn
  const roleLabel = roles.map((role) => ROLE_LABELS[role] ?? role).join(' · ')
  const plan = savings?.plan
  const lastUpdated = configuration?.updatedAt ? formatDateLong(configuration.updatedAt) : formatDateLong(new Date())

  const planSummary = useMemo(
    () => [
      { label: 'Aporte mensual vigente', value: money(Number(configuration?.montoAportacionMensual ?? plan?.amount ?? 0)) },
      {
        label: 'Aporte inicial',
        value: money(
          Number(
            configuration?.montoAportacionInicial ??
              configuration?.initialContributionAmount ??
              0,
          ),
        ),
      },
      { label: 'Día de vencimiento', value: plan ? `Día ${plan.dueDay} de cada mes` : '—' },
      { label: 'Días de gracia', value: plan ? `${plan.graceDays} días` : '—' },
      { label: 'Mes de cierre anual', value: MONTHS[(configuration?.mesCierreAnual ?? 12) - 1] ?? 'Diciembre' },
      {
        label: 'Permanencia mínima de retiro',
        value: `${configuration?.plazoMinimoRetiroAhorroDias ?? 365} días`,
      },
      { label: 'Gasto administrativo (Ahorro Anual)', value: money(Number(configuration?.montoGastoAdministrativo ?? 0)) },
      {
        label: 'Gasto administrativo por ahorro mensual',
        value: money(Number(configuration?.montoGastoAdministrativoAhorroMensual ?? 1)),
      },
      { label: 'Multa por inasistencia', value: money(Number(configuration?.montoMultaInasistenciaReunion ?? 0)) },
      {
        label: 'Tasa de interés mensual para créditos',
        value: `${ratePercent(configuration?.tasaInteresCreditoMensual ?? 0)} mensual`,
      },
    ],
    [configuration, plan],
  )

  return (
    <div className="page-stack settings-page">
      <PageHeader
        eyebrow="Tu cuenta"
        title="Configuración"
        subtitle="Consulta y actualiza tus datos, protege tu acceso y revisa los parámetros reales del plan de ahorro de la Caja."
      />

      <div className="settings-tabs" role="tablist" aria-label="Secciones de configuración">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            className={cn('settings-tab', tab === item.value && 'is-active')}
            onClick={() => selectTab(item.value)}
          >
            <item.icon size={17} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="settings-layout">
        <aside className="settings-aside">
          <Card className="profile-summary-card">
            <div className="profile-summary-top">
              <span className="avatar avatar-green avatar-xl">{initials(memberName)}</span>
              <Badge tone={memberStatus === 'active' ? 'green' : 'orange'} dot>
                {statusText(memberStatus)}
              </Badge>
            </div>
            <h2>{memberName}</h2>
            <p>
              {memberCode ? `${memberCode} · ` : ''}Socio desde {joinedOn ? formatDate(joinedOn) : '—'}
            </p>

            <dl className="profile-facts">
              <div>
                <dt>
                  <CreditCard size={15} /> Cédula
                </dt>
                <dd>{identityNumber || 'No registrada'}</dd>
              </div>
              <div>
                <dt>
                  <UserRound size={15} /> Usuario
                </dt>
                <dd>{username || authUser?.email || '—'}</dd>
              </div>
              <div>
                <dt>
                  <Mail size={15} /> Correo
                </dt>
                <dd>{email || '—'}</dd>
              </div>
              <div>
                <dt>
                  <Phone size={15} /> Teléfono
                </dt>
                <dd>{phone || '—'}</dd>
              </div>
              {address ? (
                <div>
                  <dt>
                    <MapPin size={15} /> Dirección
                  </dt>
                  <dd>{address}</dd>
                </div>
              ) : null}
            </dl>

            <div className="demo-access">
              <span className="demo-access-icon" aria-hidden="true">
                <ShieldCheck size={15} />
              </span>
              <div>
                <b>Sesión vinculada a la API</b>
                <p>
                  {authUser?.name} · {authUser?.email}
                  <br />
                  Rol: {roleLabel || 'Usuario'}
                </p>
              </div>
            </div>

            {isStaff && savings ? (
              <div className="profile-plan-chip">
                <PiggyBank size={15} />
                <span>
                  Plan {plan?.code ?? '—'} · Aporte {money(Number(plan?.amount ?? configuration?.montoAportacionMensual ?? 0))}
                </span>
              </div>
            ) : null}
          </Card>
        </aside>

        <div className="settings-main">
          {configuration ? (
            <div className="mb-4">
              <CommitteeAuthoritiesCard configuration={configuration} />
            </div>
          ) : null}

          {tab === 'perfil' ? (
            <Card className="settings-panel">
              <div className="settings-panel-head">
                <div>
                  <span className="card-kicker">Datos personales</span>
                  <h2>Perfil del socio</h2>
                  <p>
                    {canEditProfile
                      ? 'Como administración puedes actualizar los datos de contacto del socio seleccionado. Los cambios quedan auditados en la Caja.'
                      : 'Tus datos personales son administrados por la Caja. Para actualizarlos, acércate a Secretaría o Tesorería.'}
                  </p>
                </div>
                <span className="round-icon round-icon-green" aria-hidden="true">
                  <UserRound size={18} />
                </span>
              </div>

              <form className="form-stack settings-form" onSubmit={handleProfileSubmit} noValidate>
                <TextField
                  id="profile-name"
                  label="Nombre completo"
                  icon={<UserRound size={17} />}
                  value={memberName}
                  readOnly
                  hint="El nombre legal solo puede modificarse mediante el procedimiento de la Caja."
                  autoComplete="name"
                />

                <div className="form-grid-2">
                  <TextField
                    id="profile-email"
                    label="Correo electrónico"
                    type="email"
                    icon={<Mail size={17} />}
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setProfileErrors((current) => ({ ...current, email: undefined }))
                      setProfileError('')
                    }}
                    error={profileErrors.email}
                    readOnly={!canEditProfile}
                    autoComplete="email"
                  />
                  <TextField
                    id="profile-phone"
                    label="Teléfono"
                    type="tel"
                    icon={<Phone size={17} />}
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value)
                      setProfileErrors((current) => ({ ...current, phone: undefined }))
                      setProfileError('')
                    }}
                    error={profileErrors.phone}
                    readOnly={!canEditProfile}
                    autoComplete="tel"
                  />
                </div>

                <TextField
                  id="profile-address"
                  label="Dirección"
                  icon={<MapPin size={17} />}
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  readOnly={!canEditProfile}
                  optional
                  autoComplete="street-address"
                />

                <div className="form-grid-2">
                  <TextField
                    id="profile-member-code"
                    label="Código de socio"
                    icon={<CreditCard size={17} />}
                    value={memberCode}
                    readOnly
                    hint="Identificador interno del padrón."
                  />
                  <TextField
                    id="profile-joined"
                    label="Fecha de ingreso"
                    icon={<Bell size={17} />}
                    value={joinedOn ? formatDate(joinedOn) : '—'}
                    readOnly
                  />
                </div>

                {profileError ? (
                  <div className="form-alert" role="alert">
                    <AlertCircle size={16} />
                    <span>{profileError}</span>
                  </div>
                ) : null}

                {canEditProfile ? (
                  <div className="settings-form-actions">
                    <span className="settings-form-note">
                      Los cambios se guardan en la base de datos de la Caja y se reflejan de inmediato.
                    </span>
                    <Button type="submit" variant="primary" icon={<Save size={16} />} disabled={profileMutation.isPending}>
                      {profileMutation.isPending ? 'Guardando…' : 'Guardar cambios'}
                    </Button>
                  </div>
                ) : (
                  <div className="settings-info-strip">
                    <CheckCircle2 size={17} />
                    <span>Modo solo lectura: tu rol no tiene permiso para editar el padrón de socios.</span>
                  </div>
                )}
              </form>
            </Card>
          ) : null}

          {tab === 'seguridad' ? (
            <div className="settings-stack">
              <Card className="settings-panel">
                <div className="settings-panel-head">
                  <div>
                    <span className="card-kicker">Protege tu cuenta</span>
                    <h2>Cambiar contraseña</h2>
                    <p>Elige una contraseña segura que no uses en otros sitios. Se validará contra el servidor de la Caja.</p>
                  </div>
                  <span className="round-icon round-icon-orange" aria-hidden="true">
                    <ShieldCheck size={18} />
                  </span>
                </div>

                <form className="form-stack settings-form" onSubmit={handlePasswordSubmit} noValidate>
                  <TextField
                    id="security-current"
                    label="Contraseña actual"
                    type={showPasswords ? 'text' : 'password'}
                    icon={<Lock size={17} />}
                    value={currentPassword}
                    onChange={(event) => {
                      setCurrentPassword(event.target.value)
                      setPasswordErrors((current) => ({ ...current, current: undefined }))
                      setPasswordError('')
                    }}
                    error={passwordErrors.current}
                    autoComplete="current-password"
                    rightSlot={
                      <IconButton
                        label={showPasswords ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
                        size="sm"
                        onClick={() => setShowPasswords((current) => !current)}
                      >
                        {showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}
                      </IconButton>
                    }
                  />

                  <div className="form-grid-2">
                    <TextField
                      id="security-new"
                      label="Nueva contraseña"
                      type={showPasswords ? 'text' : 'password'}
                      icon={<Lock size={17} />}
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value)
                        setPasswordErrors((current) => ({ ...current, next: undefined }))
                        setPasswordError('')
                      }}
                      error={passwordErrors.next}
                      autoComplete="new-password"
                    />
                    <TextField
                      id="security-confirm"
                      label="Confirmar nueva contraseña"
                      type={showPasswords ? 'text' : 'password'}
                      icon={<Lock size={17} />}
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value)
                        setPasswordErrors((current) => ({ ...current, confirm: undefined }))
                        setPasswordError('')
                      }}
                      error={passwordErrors.confirm}
                      autoComplete="new-password"
                    />
                  </div>

                  <div className="password-rules" aria-label="Requisitos de la nueva contraseña">
                    <span className={cn(req.length && 'is-ok')}>
                      <i>{req.length ? <Check size={12} strokeWidth={3} /> : null}</i> Mínimo 8 caracteres
                    </span>
                    <span className={cn(req.letter && 'is-ok')}>
                      <i>{req.letter ? <Check size={12} strokeWidth={3} /> : null}</i> Al menos una letra
                    </span>
                    <span className={cn(req.number && 'is-ok')}>
                      <i>{req.number ? <Check size={12} strokeWidth={3} /> : null}</i> Al menos un número
                    </span>
                    <span className={cn(req.different && 'is-ok')}>
                      <i>{req.different ? <Check size={12} strokeWidth={3} /> : null}</i> Diferente a la actual
                    </span>
                  </div>

                  {passwordError ? (
                    <div className="form-alert" role="alert">
                      <AlertCircle size={16} />
                      <span>{passwordError}</span>
                    </div>
                  ) : null}

                  <div className="settings-form-actions">
                    <span className="settings-form-note">
                      Al cambiarla, se revocan las demás sesiones activas de tu usuario.
                    </span>
                    <Button type="submit" variant="primary" icon={<ShieldCheck size={16} />} disabled={passwordMutation.isPending}>
                      {passwordMutation.isPending ? 'Actualizando…' : 'Actualizar contraseña'}
                    </Button>
                  </div>
                </form>
              </Card>

              <div className="security-tip">
                <span className="security-tip-icon" aria-hidden="true">
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <b>Seguridad gestionada por la API de la Caja</b>
                  <p>
                    Tu contraseña se cifra con bcrypt en el servidor. La sesión usa tokens de acceso breves con renovación
                    automática y se cierra por completo al recargar la página.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'plan' ? (
            <div className="settings-stack">
              <Card className="settings-panel">
                <div className="settings-panel-head">
                  <div>
                    <span className="card-kicker">Parámetros vigentes</span>
                    <h2>Plan de ahorro de la Caja</h2>
                    <p>
                      Estos valores provienen de la configuración real de la organización y se aplican a todos los socios.
                      Última actualización: {lastUpdated}.
                    </p>
                  </div>
                  <span className="round-icon round-icon-gold" aria-hidden="true">
                    <PiggyBank size={18} />
                  </span>
                </div>

                <div className="plan-summary-grid">
                  {planSummary.map((item) => (
                    <div key={item.label} className="plan-summary-item">
                      <span>{item.label}</span>
                      <b>{item.value}</b>
                    </div>
                  ))}
                </div>

                {plan ? (
                  <div className="settings-info-strip">
                    <CheckCircle2 size={17} />
                    <span>
                      Plan asignado a {memberName}: <b>{plan.code}</b> · Aporte de {money(Number(plan.amount))} · Vence el día{' '}
                      {plan.dueDay} · Vigente desde {formatDate(plan.effectiveFrom)}.
                    </span>
                  </div>
                ) : null}
              </Card>

              <UiCard className="border-slate-200 bg-white text-slate-950 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <div className="flex items-start justify-between gap-4 p-6 pb-0">
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
                      Créditos
                    </p>
                    <h2 className="text-base font-bold text-slate-950">
                      Tasa de interés mensual para créditos
                    </h2>
                    <p className="text-xs font-medium leading-relaxed text-slate-600">
                      Se lee al crear cada crédito nuevo y se guarda congelada en ese crédito. Cambiarla
                      no modifica créditos anteriores ni sus cronogramas.
                    </p>
                  </div>
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-[#eef4e4] text-[var(--green-dark)]"
                    aria-hidden="true"
                  >
                    <Percent size={18} />
                  </span>
                </div>
                <div className="space-y-3 p-6 pt-4">
                  <div className="max-w-sm space-y-1.5">
                    <Label htmlFor="cfg-credit-rate" className="text-slate-950">
                      % de interés mensual para créditos
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="cfg-credit-rate"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        inputMode="decimal"
                        value={cfgCreditRate}
                        onChange={(event) => {
                          setCfgCreditRate(event.target.value)
                          setCreditRateError('')
                          setCreditRateNotice('')
                        }}
                        disabled={!canEditConfig || creditRateMutation.isPending}
                        className="h-10 bg-white text-slate-950"
                      />
                      <span className="shrink-0 text-sm font-semibold text-slate-700">% mensual</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      Ejemplo: 2 = 2% mensual. Rango permitido: 0% a 100%. Los créditos ya creados
                      conservan la tasa que tenían al desembolsarse.
                    </p>
                  </div>
                  {creditRateError ? (
                    <p className="text-[11.5px] font-medium text-[var(--destructive)]" role="alert">
                      {creditRateError}
                    </p>
                  ) : null}
                  {creditRateNotice ? (
                    <p className="text-[11.5px] font-medium text-[#1b6b4a]" role="status">
                      {creditRateNotice}
                    </p>
                  ) : null}
                  {canEditConfig ? (
                    <UiButton
                      icon={<Save size={15} />}
                      loading={creditRateMutation.isPending}
                      onClick={handleCreditRateSubmit}
                    >
                      Guardar tasa de crédito
                    </UiButton>
                  ) : (
                    <p className="text-[11.5px] text-slate-600">
                      Solo Administración o Tesorería pueden modificar la tasa de créditos.
                    </p>
                  )}
                </div>
              </UiCard>

              <Card className="settings-panel">
                <div className="settings-panel-head">
                  <div>
                    <span className="card-kicker">Administración</span>
                    <h2>Editar parámetros de la Caja</h2>
                    <p>
                      {canEditConfig
                        ? 'Los cambios afectan a todos los socios y quedan registrados en la auditoría. Verifica los montos antes de guardar.'
                        : 'Solo Administración o Tesorería pueden modificar estos parámetros.'}
                    </p>
                  </div>
                  <span className="round-icon round-icon-orange" aria-hidden="true">
                    <CreditCard size={18} />
                  </span>
                </div>

                <form className="form-stack settings-form" onSubmit={handleConfigSubmit} noValidate>
                  <div className="form-grid-2">
                    <TextField
                      id="cfg-contribution"
                      label="Aporte mensual"
                      prefix="$"
                      inputMode="decimal"
                      value={cfgContribution}
                      onChange={(event) => {
                        setCfgContribution(event.target.value.replace(/[^0-9.,]/g, ''))
                        setCfgErrors((current) => ({ ...current, contribution: '' }))
                      }}
                      error={cfgErrors.contribution}
                      readOnly={!canEditConfig}
                      hint="Monto de la aportación obligatoria mensual."
                    />
                    <SelectField
                      id="cfg-closing-month"
                      label="Mes de cierre anual"
                      value={cfgClosingMonth}
                      onChange={(event) => setCfgClosingMonth(event.target.value)}
                      disabled={!canEditConfig}
                      hint="Durante este mes se habilitan los retiros del Fondo de la Caja."
                    >
                      {MONTHS.map((month, index) => (
                        <option key={month} value={index + 1}>
                          {month}
                        </option>
                      ))}
                    </SelectField>
                  </div>

                  <div className="form-grid-2">
                    <TextField
                      id="cfg-initial-contribution"
                      label="Aporte inicial (USD)"
                      prefix="$"
                      inputMode="decimal"
                      value={cfgInitialContribution}
                      onChange={(event) => {
                        setCfgInitialContribution(event.target.value.replace(/[^0-9.,]/g, ''))
                        setCfgErrors((current) => ({ ...current, initialContribution: '' }))
                      }}
                      error={cfgErrors.initialContribution}
                      readOnly={!canEditConfig}
                      hint="Monto referencial para el pago único del alta de socios. Usa 0 para no exigir aporte inicial."
                    />
                    <TextField
                      id="cfg-withdrawal-days"
                      label="Permanencia mínima de retiro (días)"
                      type="number"
                      min={0}
                      max={3650}
                      value={cfgWithdrawalDays}
                      onChange={(event) => {
                        setCfgWithdrawalDays(event.target.value)
                        setCfgErrors((current) => ({ ...current, days: '' }))
                      }}
                      error={cfgErrors.days}
                      readOnly={!canEditConfig}
                    />
                  </div>

                  <div className="form-grid-2">
                    <TextField
                      id="cfg-admin-expense"
                      label="Gasto administrativo por retiro (Ahorro Anual)"
                      prefix="$"
                      inputMode="decimal"
                      value={cfgAdminExpense}
                      onChange={(event) => {
                        setCfgAdminExpense(event.target.value.replace(/[^0-9.,]/g, ''))
                        setCfgErrors((current) => ({ ...current, adminExpense: '' }))
                      }}
                      error={cfgErrors.adminExpense}
                      readOnly={!canEditConfig}
                    />
                    <TextField
                      id="cfg-fine"
                      label="Multa por inasistencia"
                      prefix="$"
                      inputMode="decimal"
                      value={cfgAttendanceFine}
                      onChange={(event) => {
                        setCfgAttendanceFine(event.target.value.replace(/[^0-9.,]/g, ''))
                        setCfgErrors((current) => ({ ...current, fine: '' }))
                      }}
                      error={cfgErrors.fine}
                      readOnly={!canEditConfig}
                    />
                  </div>

                  <div className="form-grid-2">
                    <TextField
                      id="cfg-monthly-admin-expense"
                      label="Gasto administrativo por ahorro mensual ($)"
                      prefix="$"
                      inputMode="decimal"
                      value={cfgMonthlyAdminExpense}
                      onChange={(event) => {
                        setCfgMonthlyAdminExpense(event.target.value.replace(/[^0-9.,]/g, ''))
                        setCfgErrors((current) => ({ ...current, monthlyAdminExpense: '' }))
                      }}
                      error={cfgErrors.monthlyAdminExpense}
                      readOnly={!canEditConfig}
                      hint="Se descuenta en cada pago de Ahorro Mensual. Ej. $25.00 → ahorro neto $24.00 + gasto administrativo $1.00."
                    />
                  </div>

                  <div className="cfg-switch-row">
                    <div>
                      <b>Permitir excepción de monto</b>
                      <p>Habilita que Tesorería acepte aportaciones con un monto distinto al del plan, bajo justificación.</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={cfgAllowException}
                      aria-label="Permitir excepción de monto"
                      className={cn('switch', cfgAllowException && 'is-on')}
                      onClick={() => canEditConfig && setCfgAllowException((current) => !current)}
                      disabled={!canEditConfig}
                    >
                      <span className="switch-thumb" />
                    </button>
                  </div>

                  {cfgError ? (
                    <div className="form-alert" role="alert">
                      <AlertCircle size={16} />
                      <span>{cfgError}</span>
                    </div>
                  ) : null}

                  {canEditConfig ? (
                    <div className="settings-form-actions">
                      <span className="settings-form-note">
                        Los cambios se aplican de inmediato a todo el padrón y quedan auditados.
                      </span>
                      <Button type="submit" variant="primary" icon={<Save size={16} />} disabled={configMutation.isPending}>
                        {configMutation.isPending ? 'Guardando…' : 'Guardar parámetros'}
                      </Button>
                    </div>
                  ) : (
                    <div className="settings-info-strip">
                      <ShieldCheck size={17} />
                      <span>Modo solo lectura: no tienes permiso para modificar la configuración de la Caja.</span>
                    </div>
                  )}
                </form>
              </Card>
            </div>
          ) : null}
        </div>
      </div>

      <p className="settings-footnote">
        Datos obtenidos en tiempo real de la API de la Caja · {formatDateLong(new Date())} · {scope ? 'Sesión autenticada' : ''}
      </p>
    </div>
  )
}
