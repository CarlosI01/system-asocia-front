import { useEffect, useMemo, useState } from 'react'
import { Building2, KeyRound, Save, ShieldCheck, Users } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Field, FormGrid, Input, Select, Tabs, Textarea } from '@/components/ui'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { useMembers } from '@/features/members/hooks'
import { useConfiguration, useUpdateConfiguration } from '@/features/configuration/hooks'
import { configurationSchema, MONTH_OPTIONS } from '@/features/configuration/schemas'
import {
  useMemberRoles,
  useOrganization,
  useOrganizationSettings,
  usePermissions,
  useRoles,
  useSetMemberRoles,
  useUpdateOrganization,
  useUpdateOrganizationSettings,
} from '@/features/organization/hooks'
import { organizationSchema, settingsSchema } from '@/features/organization/schemas'
import type { Organization, OrganizationSettings, PermissionSummary, RoleSummary } from '@/features/organization/api'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import { dateOnly, statusLabel } from '@/lib/format'

const tabs = [
  { key: 'organization', label: 'Organización', icon: <Building2 size={14} /> },
  { key: 'settings', label: 'Configuración', icon: <ShieldCheck size={14} /> },
  { key: 'roles', label: 'Roles y permisos', icon: <KeyRound size={14} /> },
]

export default function OrganizationPage() {
  const [tab, setTab] = useState('organization')
  const organization = useOrganization()
  const settings = useOrganizationSettings()

  return (
    <div>
      <PageHeader
        eyebrow="Administración institucional"
        title="Organización y seguridad"
        description="Datos de la asociación, reglas de aportación, multas, seguridad y matriz de roles efectiva."
      />
      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />

      {organization.isError || settings.isError ? (
        <ErrorState
          message={getErrorMessage(organization.error ?? settings.error)}
          onRetry={() => {
            void organization.refetch()
            void settings.refetch()
          }}
        />
      ) : null}

      {tab === 'organization' ? (
        organization.isPending ? (
          <LoadingState />
        ) : organization.data ? (
          <OrganizationForm organization={organization.data} />
        ) : null
      ) : null}

      {tab === 'settings' ? (
        settings.isPending ? (
          <LoadingState />
        ) : settings.data ? (
          <div className="space-y-4">
            <ConfigurationCard />
            <SettingsForm settings={settings.data} />
          </div>
        ) : null
      ) : null}

      {tab === 'roles' ? <RolesTab /> : null}
    </div>
  )
}

function OrganizationForm({ organization }: { organization: Organization }) {
  const mutation = useUpdateOrganization()
  const form = useZodForm(organizationSchema, {
    legalName: organization.legalName,
    displayName: organization.displayName,
    timezone: organization.timezone,
    currency: organization.currency,
    reason: '',
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(parsed, { onSuccess: () => form.reset({ ...form.values, reason: '' }) })
  }

  return (
    <Card>
      <CardHeader title="Datos de la organización" description={`Código ${organization.code} · Estado ${statusLabel(organization.status)}`} icon={<Building2 size={16} />} />
      <div className="space-y-4 p-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        {mutation.isSuccess ? <Alert tone="success">Organización actualizada correctamente.</Alert> : null}
        <FormGrid>
          <Field label="Razón social" required error={form.errors.legalName}>
            <Input value={form.values.legalName} onChange={(event) => form.setValue('legalName', event.target.value)} />
          </Field>
          <Field label="Nombre visible" required error={form.errors.displayName}>
            <Input value={form.values.displayName} onChange={(event) => form.setValue('displayName', event.target.value)} />
          </Field>
          <Field label="Zona horaria IANA" required error={form.errors.timezone}>
            <Input value={form.values.timezone} onChange={(event) => form.setValue('timezone', event.target.value)} />
          </Field>
          <Field label="Moneda ISO 4217" required error={form.errors.currency}>
            <Input maxLength={3} value={form.values.currency} onChange={(event) => form.setValue('currency', event.target.value)} />
          </Field>
        </FormGrid>
        <Field label="Motivo del cambio" error={form.errors.reason}>
          <Textarea rows={2} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} />
        </Field>
        <div className="flex justify-end">
          <Button icon={<Save size={15} />} loading={mutation.isPending} onClick={submit}>
            Guardar organización
          </Button>
        </div>
      </div>
    </Card>
  )
}

function ConfigurationCard() {
  const configuration = useConfiguration()

  if (configuration.isPending) return <LoadingState label="Cargando configuración operativa…" />
  if (configuration.isError) {
    return <ErrorState message={getErrorMessage(configuration.error)} onRetry={() => void configuration.refetch()} />
  }
  if (!configuration.data) return null

  return <ConfigurationFormView key={configuration.data.updatedAt} configuration={configuration.data} />
}

function ConfigurationFormView({
  configuration,
}: {
  configuration: import('@/features/configuration/api').SystemConfiguration
}) {
  const mutation = useUpdateConfiguration()
  const form = useZodForm(configurationSchema, {
    montoAportacionMensual: configuration.montoAportacionMensual,
    permiteExcepcionMonto: configuration.permiteExcepcionMonto,
    mesCierreAnual: configuration.mesCierreAnual,
    montoMinimoFondoVoluntario: configuration.montoMinimoFondoVoluntario ?? '0.00',
    reason: '',
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return

    mutation.mutate(
      {
        montoAportacionMensual: parsed.montoAportacionMensual,
        permiteExcepcionMonto: parsed.permiteExcepcionMonto,
        mesCierreAnual: parsed.mesCierreAnual,
        montoMinimoFondoVoluntario: parsed.montoMinimoFondoVoluntario,
        reason: parsed.reason || undefined,
      },
      { onSuccess: () => form.reset({ ...form.values, reason: '' }) },
    )
  }

  return (
    <Card>
      <CardHeader
        title="Cuota fija, cierre anual y Ahorro Anual"
        description="Cuota de certificados, mes habilitado para retiros de ahorro ordinario y mínimo opcional del Ahorro Anual para crédito."
        icon={<ShieldCheck size={16} />}
      />
      <div className="space-y-4 p-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        {mutation.isSuccess ? <Alert tone="success">Configuración operativa guardada y auditada.</Alert> : null}

        <FormGrid>
          <Field
            label="Monto de aportación mensual"
            required
            error={form.errors.montoAportacionMensual}
            hint="Debe ser estrictamente mayor que cero."
          >
            <Input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={form.values.montoAportacionMensual}
              onChange={(event) => form.setValue('montoAportacionMensual', event.target.value)}
            />
          </Field>
          <Field
            label="¿Permitir montos de excepción?"
            error={form.errors.permiteExcepcionMonto}
            hint="Si se desactiva, tesorería solo podrá registrar exactamente la cuota configurada."
          >
            <Select
              value={form.values.permiteExcepcionMonto ? 'true' : 'false'}
              onChange={(event) => form.setValue('permiteExcepcionMonto', event.target.value === 'true')}
            >
              <option value="false">No, monto fijo obligatorio</option>
              <option value="true">Sí, permitir excepción justificada</option>
            </Select>
          </Field>
          <Field
            label="Mes de cierre anual para retiros"
            required
            error={form.errors.mesCierreAnual}
            hint="Fuera de este mes, el saldo permanece guardado y sigue acumulándose."
          >
            <Select
              value={String(form.values.mesCierreAnual)}
              onChange={(event) => form.setValue('mesCierreAnual', Number(event.target.value))}
            >
              {MONTH_OPTIONS.map((month, index) => (
                <option key={month} value={index + 1}>
                  {month}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Mínimo del Ahorro Anual"
            error={form.errors.montoMinimoFondoVoluntario}
            hint="Usa 0.00 para no exigir un monto mínimo en depósitos voluntarios."
          >
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.values.montoMinimoFondoVoluntario}
              onChange={(event) => form.setValue('montoMinimoFondoVoluntario', event.target.value)}
            />
          </Field>
        </FormGrid>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Field label="Motivo del cambio" className="min-w-[260px] flex-1">
            <Input value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} />
          </Field>
          <Button icon={<Save size={15} />} loading={mutation.isPending} onClick={submit}>
            Guardar cuota y cierre
          </Button>
        </div>
      </div>
    </Card>
  )
}

function SettingsForm({ settings }: { settings: OrganizationSettings }) {
  const mutation = useUpdateOrganizationSettings()
  const contribution = settings.contribution ?? settings.defaults.contribution
  const fines = settings.fines ?? settings.defaults.fines
  const security = settings.security ?? settings.defaults.security
  const form = useZodForm(settingsSchema, {
    contributionAmount: contribution.amount,
    dueDay: String(contribution.dueDay),
    graceDays: String(contribution.graceDays),
    refundable: contribution.refundable,
    finesEnabled: fines.enabled,
    fineAmount: fines.amount,
    mandatoryMeetingTypes: fines.mandatoryMeetingTypes.join(', '),
    justificationDays: String(fines.justificationDays),
    requiresApproval: fines.requiresApproval,
    maxFailedLoginAttempts: String(security.maxFailedLoginAttempts),
    lockoutMinutes: String(security.lockoutMinutes),
    reason: '',
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return

    mutation.mutate(
      {
        contribution: {
          amount: parsed.contributionAmount,
          dueDay: parsed.dueDay,
          graceDays: parsed.graceDays,
          refundable: parsed.refundable,
        },
        fines: {
          enabled: parsed.finesEnabled,
          amount: parsed.fineAmount,
          mandatoryMeetingTypes: parsed.mandatoryMeetingTypes.split(',').map((item) => item.trim()).filter(Boolean),
          justificationDays: parsed.justificationDays,
          requiresApproval: parsed.requiresApproval,
        },
        security: {
          maxFailedLoginAttempts: parsed.maxFailedLoginAttempts,
          lockoutMinutes: parsed.lockoutMinutes,
        },
        reason: parsed.reason || undefined,
      },
      { onSuccess: () => form.reset({ ...form.values, reason: '' }) },
    )
  }

  return (
    <div className="space-y-4">
      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      {mutation.isSuccess ? <Alert tone="success">Configuración guardada y auditada.</Alert> : null}

      <Card>
        <CardHeader title="Aportaciones" description="Plan estándar aplicado a los nuevos períodos." icon={<ShieldCheck size={16} />} />
        <div className="p-4">
          <FormGrid>
            <Field label="Monto mensual" required error={form.errors.contributionAmount}>
              <Input value={form.values.contributionAmount} onChange={(event) => form.setValue('contributionAmount', event.target.value)} />
            </Field>
            <Field label="Día de cobro" required error={form.errors.dueDay}>
              <Input type="number" min={1} max={28} value={form.values.dueDay} onChange={(event) => form.setValue('dueDay', event.target.value)} />
            </Field>
            <Field label="Días de gracia" error={form.errors.graceDays}>
              <Input type="number" min={0} max={60} value={form.values.graceDays} onChange={(event) => form.setValue('graceDays', event.target.value)} />
            </Field>
            <Field label="Reembolsable">
              <Select value={form.values.refundable ? 'true' : 'false'} onChange={(event) => form.setValue('refundable', event.target.value === 'true')}>
                <option value="true">Sí</option>
                <option value="false">No</option>
              </Select>
            </Field>
          </FormGrid>
        </div>
      </Card>

      <Card>
        <CardHeader title="Multas" description="Solo aplican a los tipos de reunión obligatorios." icon={<ShieldCheck size={16} />} />
        <div className="p-4">
          <FormGrid>
            <Field label="Habilitadas">
              <Select value={form.values.finesEnabled ? 'true' : 'false'} onChange={(event) => form.setValue('finesEnabled', event.target.value === 'true')}>
                <option value="false">No</option>
                <option value="true">Sí</option>
              </Select>
            </Field>
            <Field label="Monto" error={form.errors.fineAmount}>
              <Input value={form.values.fineAmount} onChange={(event) => form.setValue('fineAmount', event.target.value)} />
            </Field>
            <Field label="Tipos obligatorios" hint="Separados por coma: assembly, ordinary..." error={form.errors.mandatoryMeetingTypes}>
              <Input value={form.values.mandatoryMeetingTypes} onChange={(event) => form.setValue('mandatoryMeetingTypes', event.target.value)} />
            </Field>
            <Field label="Días para justificar" error={form.errors.justificationDays}>
              <Input type="number" min={0} value={form.values.justificationDays} onChange={(event) => form.setValue('justificationDays', event.target.value)} />
            </Field>
            <Field label="Requiere aprobación">
              <Select value={form.values.requiresApproval ? 'true' : 'false'} onChange={(event) => form.setValue('requiresApproval', event.target.value === 'true')}>
                <option value="true">Sí</option>
                <option value="false">No</option>
              </Select>
            </Field>
          </FormGrid>
        </div>
      </Card>

      <Card>
        <CardHeader title="Seguridad de acceso" description={`Última actualización ${dateOnly(settings.security?.updatedAt)}`} icon={<KeyRound size={16} />} />
        <div className="p-4">
          <FormGrid>
            <Field label="Intentos fallidos permitidos" error={form.errors.maxFailedLoginAttempts}>
              <Input type="number" min={1} value={form.values.maxFailedLoginAttempts} onChange={(event) => form.setValue('maxFailedLoginAttempts', event.target.value)} />
            </Field>
            <Field label="Minutos de bloqueo" error={form.errors.lockoutMinutes}>
              <Input type="number" min={1} value={form.values.lockoutMinutes} onChange={(event) => form.setValue('lockoutMinutes', event.target.value)} />
            </Field>
          </FormGrid>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Field label="Motivo del cambio" className="min-w-[260px] flex-1">
          <Input value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} />
        </Field>
        <Button icon={<Save size={15} />} loading={mutation.isPending} onClick={submit}>
          Guardar configuración
        </Button>
      </div>
    </div>
  )
}

function RolesTab() {
  const roles = useRoles()
  const permissions = usePermissions()
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' })
  const [memberId, setMemberId] = useState('')

  return (
    <div className="space-y-4">
      {roles.isError || permissions.isError ? (
        <ErrorState message={getErrorMessage(roles.error ?? permissions.error)} onRetry={() => void roles.refetch()} />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <Card>
          <CardHeader
            title="Catálogo de roles"
            description={`${roles.data?.length ?? 0} roles del sistema con sus permisos efectivos.`}
            icon={<Users size={16} />}
          />
          {roles.isPending ? (
            <LoadingState />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {(roles.data ?? []).map((role: RoleSummary) => (
                <div key={role.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{role.displayName}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        {role.code} · {role.assignedUsers} usuario(s) · {role.isSystem ? 'Sistema' : 'Personalizado'}
                      </p>
                    </div>
                    <Badge tone={role.assignedUsers > 0 ? 'green' : 'gray'}>{role.assignedUsers} asignados</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {role.permissions.map((permission) => (
                      <span key={permission} className="rounded bg-[var(--muted)] px-1.5 py-0.5 text-[10px] text-[var(--muted-foreground)]">
                        {permission}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Asignar roles a un socio" description="Reemplaza los roles activos y revoca los anteriores." icon={<KeyRound size={16} />} />
            <div className="space-y-4 p-4">
              <Field label="Socio">
                <Select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
                  <option value="">Selecciona un socio…</option>
                  {(members.data?.data ?? []).map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.memberCode} · {member.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {memberId ? <MemberRolesEditor memberId={memberId} roles={roles.data ?? []} /> : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="Catálogo de permisos" description={`${permissions.data?.length ?? 0} permisos atómicos.`} icon={<ShieldCheck size={16} />} />
            <div className="max-h-80 overflow-y-auto p-3">
              <div className="flex flex-wrap gap-1">
                {(permissions.data ?? []).map((permission: PermissionSummary) => (
                  <span key={permission.id} className="rounded bg-[var(--muted)] px-2 py-1 text-[10px] text-[var(--muted-foreground)]">
                    {permission.code}
                  </span>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function MemberRolesEditor({ memberId, roles }: { memberId: string; roles: RoleSummary[] }) {
  const current = useMemberRoles(memberId)
  const mutation = useSetMemberRoles()
  const [selected, setSelected] = useState<string[]>([])
  const [reason, setReason] = useState('')

  useEffect(() => {
    setSelected(current.data?.roles.map((role) => role.code) ?? [])
  }, [current.data])

  const sortedRoles = useMemo(() => [...roles].sort((a, b) => a.displayName.localeCompare(b.displayName)), [roles])

  if (current.isPending) return <LoadingState label="Cargando roles del socio…" />
  if (current.isError) {
    return (
      <Alert tone="error">
        {current.error instanceof Error ? current.error.message : 'El socio no tiene usuario o roles consultables.'}
      </Alert>
    )
  }

  return (
    <div className="space-y-3">
      {current.data ? (
        <div className="rounded-lg bg-[var(--muted)] p-3 text-xs">
          <p className="font-medium">{current.data.member.name}</p>
          <p className="text-[var(--muted-foreground)]">
            {current.data.member.memberCode} · {current.data.user.username} · {statusLabel(current.data.user.status)}
          </p>
        </div>
      ) : null}

      <div className="space-y-1.5">
        {sortedRoles.map((role) => (
          <label key={role.id} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-2 text-xs">
            <input
              type="checkbox"
              checked={selected.includes(role.code)}
              onChange={(event) => {
                setSelected((prev) =>
                  event.target.checked ? [...new Set([...prev, role.code])] : prev.filter((code) => code !== role.code),
                )
              }}
            />
            <span className="font-medium">{role.displayName}</span>
            <span className="ml-auto text-[10px] text-[var(--muted-foreground)]">{role.code}</span>
          </label>
        ))}
      </div>

      <Field label="Motivo (opcional)">
        <Input value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>

      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      {mutation.isSuccess ? <Alert tone="success">Roles actualizados.</Alert> : null}

      <Button
        className="w-full"
        loading={mutation.isPending}
        onClick={() => {
          if (selected.length === 0) {
            mutation.reset()
            return
          }
          mutation.mutate({ memberId, input: { roleCodes: selected, reason: reason || undefined } })
        }}
      >
        Guardar roles
      </Button>
    </div>
  )
}
