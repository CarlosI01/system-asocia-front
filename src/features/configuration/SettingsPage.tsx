import { useEffect, useState } from 'react'
import {
  CalendarClock,
  Coins,
  LockKeyhole,
  Pencil,
  ReceiptText,
  Save,
  Scale,
  Settings2,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FormGrid,
  Input,
  Label,
  PageHeader,
  Select,
  StatCard,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '@/components/ui'
import { ErrorState, LoadingState } from '@/components/ui/States'
import {
  useConfiguration,
  useCreateCommitteeMember,
  useDeleteCommitteeMember,
  useUpdateCommitteeMember,
  useUpdateConfiguration,
} from '@/features/configuration/hooks'
import { institutionalConfigurationSchema, MONTH_OPTIONS } from '@/features/configuration/schemas'
import type {
  CommitteeMember,
  CreditAuthorities,
  SystemConfiguration,
} from '@/features/configuration/api'
import { useAuthStore } from '@/stores/useAuthStore'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import { money, number } from '@/lib/format'

export default function SettingsPage() {
  const configuration = useConfiguration()

  return (
    <div>
      <PageHeader
        eyebrow="Administración institucional"
        title="Parámetros de la Caja"
        description="Valores configurables por la directiva sin modificar código: gasto administrativo, plazo de retiro del Ahorro Anual, multa por inasistencia y período de vigencia de tasas."
      />

      {configuration.isPending ? <LoadingState label="Cargando parámetros de la Caja…" /> : null}
      {configuration.isError ? (
        <ErrorState message={getErrorMessage(configuration.error)} onRetry={() => void configuration.refetch()} />
      ) : null}
      {configuration.data ? (
        <div className="space-y-4">
          <CommitteeAuthoritiesCard configuration={configuration.data} />
          <ConfigurationParameters key={configuration.data.updatedAt} configuration={configuration.data} />
        </div>
      ) : null}
    </div>
  )
}

function ConfigurationParameters({ configuration }: { configuration: SystemConfiguration }) {
  const canEdit = useAuthStore((state) => state.canAny(['members.manage', 'savings.collect', 'governance.manage']))
  const mutation = useUpdateConfiguration()
  const form = useZodForm(institutionalConfigurationSchema, {
    montoAportacionMensual: configuration.montoAportacionMensual,
    montoAportacionInicial: configuration.montoAportacionInicial,
    permiteExcepcionMonto: configuration.permiteExcepcionMonto,
    mesCierreAnual: configuration.mesCierreAnual,
    montoMinimoFondoVoluntario: configuration.montoMinimoFondoVoluntario,
    montoGastoAdministrativo: configuration.montoGastoAdministrativo,
    montoGastoAdministrativoAhorroMensual:
      configuration.montoGastoAdministrativoAhorroMensual ?? '1.00',
    plazoMinimoRetiroAhorroDias: String(configuration.plazoMinimoRetiroAhorroDias),
    montoMultaInasistenciaReunion: configuration.montoMultaInasistenciaReunion,
    periodoVigenciaTasasAnio: String(configuration.periodoVigenciaTasasAnio),
    tasaInteresCreditoMensual: configuration.tasaInteresCreditoMensual ?? '2.0000',
    planillaLuzObligatoria: configuration.planillaLuzObligatoria,
    textoAutorizacionCaja: configuration.textoAutorizacionCaja,
    textoTerminosCondiciones: configuration.textoTerminosCondiciones,
    creditoGastosAdministrativos: configuration.creditoGastosAdministrativos ?? '0.00',
    creditoDesgravamen: configuration.creditoDesgravamen ?? '0.00',
    creditoAutoridades: configuration.creditoAutoridades ?? {
      presidentaNombre: '',
      presidentaCedula: '',
      secretariaNombre: '',
      secretariaCedula: '',
      vocalNombre: '',
      vocalCedula: '',
      gerenteNombre: '',
      gerenteCedula: '',
    },
    ciudadCredito: configuration.ciudadCredito ?? 'Vinces',
    reason: '',
  })

  function updateCreditAuthority(field: keyof CreditAuthorities, value: string) {
    form.setValue('creditoAutoridades', {
      ...form.values.creditoAutoridades,
      [field]: value,
    })
  }

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(
      {
        montoGastoAdministrativo: parsed.montoGastoAdministrativo,
        montoGastoAdministrativoAhorroMensual:
          parsed.montoGastoAdministrativoAhorroMensual,
        plazoMinimoRetiroAhorroDias: parsed.plazoMinimoRetiroAhorroDias,
        montoMultaInasistenciaReunion: parsed.montoMultaInasistenciaReunion,
        periodoVigenciaTasasAnio: parsed.periodoVigenciaTasasAnio,
        tasaInteresCreditoMensual: parsed.tasaInteresCreditoMensual,
        montoAportacionMensual: parsed.montoAportacionMensual,
        montoAportacionInicial: parsed.montoAportacionInicial,
        permiteExcepcionMonto: parsed.permiteExcepcionMonto,
        mesCierreAnual: parsed.mesCierreAnual,
        montoMinimoFondoVoluntario: parsed.montoMinimoFondoVoluntario,
        planillaLuzObligatoria: parsed.planillaLuzObligatoria,
        textoAutorizacionCaja: parsed.textoAutorizacionCaja,
        textoTerminosCondiciones: parsed.textoTerminosCondiciones,
        creditoGastosAdministrativos: parsed.creditoGastosAdministrativos,
        creditoDesgravamen: parsed.creditoDesgravamen,
        creditoAutoridades: Object.fromEntries(
          Object.entries(parsed.creditoAutoridades).map(([key, value]) => [
            key,
            String(value).trim(),
          ]),
        ),
        ciudadCredito: parsed.ciudadCredito.trim(),
        reason: parsed.reason || undefined,
      },
      {
        onSuccess: () => form.reset({ ...form.values, reason: '' }),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Gasto Administrativo"
          value={money(configuration.montoGastoAdministrativo)}
          tone="green"
          icon={<ReceiptText size={15} />}
          hint="Se descuenta en retiros del Ahorro Anual y en la liquidación"
        />
        <StatCard
          label="Permanencia mínima"
          value={`${number(configuration.plazoMinimoRetiroAhorroDias)} días`}
          tone="blue"
          icon={<LockKeyhole size={15} />}
          hint="Desde el primer depósito del ciclo para retirar Ahorro Anual"
        />
        <StatCard
          label="Multa por inasistencia"
          value={money(configuration.montoMultaInasistenciaReunion)}
          tone="amber"
          icon={<Scale size={15} />}
          hint="Falta injustificada registrada por Secretaría"
        />
        <StatCard
          label="Vigencia de tasas"
          value={String(configuration.periodoVigenciaTasasAnio)}
          tone="violet"
          icon={<CalendarClock size={15} />}
          hint="Año del período tarifario vigente"
        />
      </div>

      <Card>
        <CardHeader
          title="Parámetros configurables"
          description="Los cambios quedan auditados con usuario, fecha y motivo."
          icon={<Settings2 size={16} />}
        />
        <div className="space-y-5 p-4">
          {!canEdit ? <Alert tone="info" title="Modo solo lectura">Tu perfil puede consultar los parámetros institucionales, pero no modificarlos. Requiere permiso de administración, cobranza de ahorros o gobernanza.</Alert> : null}
          {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
          {mutation.isSuccess ? <Alert tone="success">Parámetros guardados y auditados correctamente.</Alert> : null}

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Reglas de negocio de la directiva</p>
            <FormGrid>
              <Field
                label="Gasto Administrativo por retiro (USD)"
                required
                error={form.errors.montoGastoAdministrativo}
                hint="Valor automático por retiro de Ahorro Anual y por liquidación de haberes. Se registra como ingreso administrativo."
              >
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.montoGastoAdministrativo}
                  onChange={(event) => form.setValue('montoGastoAdministrativo', event.target.value)}
                />
              </Field>
              <Field
                label="Plazo mínimo de retiro del Ahorro Anual (días)"
                required
                error={form.errors.plazoMinimoRetiroAhorroDias}
                hint="Por defecto 365 días desde el primer depósito del ciclo. Usa 0 para no exigir permanencia."
              >
                <Input
                  type="number"
                  min="0"
                  max="3650"
                  step="1"
                  value={form.values.plazoMinimoRetiroAhorroDias}
                  onChange={(event) => form.setValue('plazoMinimoRetiroAhorroDias', event.target.value)}
                />
              </Field>
              <Field
                label="Multa por inasistencia a reunión (USD)"
                required
                error={form.errors.montoMultaInasistenciaReunion}
                hint="Se genera automáticamente como multa pendiente al registrar Falta injustificada en Secretaría."
              >
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.montoMultaInasistenciaReunion}
                  onChange={(event) => form.setValue('montoMultaInasistenciaReunion', event.target.value)}
                />
              </Field>
              <Field
                label="Período de vigencia de tasas (año)"
                required
                error={form.errors.periodoVigenciaTasasAnio}
                hint="Año del tarifario de crédito vigente. Editable anualmente."
              >
                <Input
                  type="number"
                  min="2000"
                  max="2100"
                  step="1"
                  value={form.values.periodoVigenciaTasasAnio}
                  onChange={(event) => form.setValue('periodoVigenciaTasasAnio', event.target.value)}
                />
              </Field>
              <Field
                label="% de interés mensual para créditos"
                required
                error={form.errors.tasaInteresCreditoMensual}
                hint="Tasa mensual aplicada a los créditos nuevos. Los créditos ya creados conservan su tasa congelada."
              >
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.tasaInteresCreditoMensual}
                  onChange={(event) =>
                    form.setValue('tasaInteresCreditoMensual', event.target.value)
                  }
                />
              </Field>
            </FormGrid>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Operación de aportaciones y ahorro</p>
            <FormGrid>
              <Field
                label="Gasto administrativo por ahorro mensual ($)"
                required
                error={form.errors.montoGastoAdministrativoAhorroMensual}
                hint="Se descuenta de cada pago de Ahorro Mensual. Ej. pago $25.00 → ahorro neto $24.00 + gasto administrativo $1.00."
              >
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.montoGastoAdministrativoAhorroMensual}
                  onChange={(event) =>
                    form.setValue('montoGastoAdministrativoAhorroMensual', event.target.value)
                  }
                />
              </Field>
              <Field label="Cuota de Certificados de Aportación (USD)" required error={form.errors.montoAportacionMensual} hint="Cuota obligatoria mensual.">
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
                label="Aporte inicial (USD)"
                required
                error={form.errors.montoAportacionInicial}
                hint="Monto referencial para el pago único del alta de socios. Usa 0 para no exigir aporte inicial."
              >
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.montoAportacionInicial}
                  onChange={(event) => form.setValue('montoAportacionInicial', event.target.value)}
                />
              </Field>
              <Field label="¿Permitir montos de excepción?" error={form.errors.permiteExcepcionMonto}>
                <Select
                  value={form.values.permiteExcepcionMonto ? 'true' : 'false'}
                  onChange={(event) => form.setValue('permiteExcepcionMonto', event.target.value === 'true')}
                >
                  <option value="false">No, monto fijo obligatorio</option>
                  <option value="true">Sí, permitir excepción justificada</option>
                </Select>
              </Field>
              <Field label="Mes de cierre anual para retiros" required error={form.errors.mesCierreAnual}>
                <Select
                  value={String(form.values.mesCierreAnual)}
                  onChange={(event) => form.setValue('mesCierreAnual', Number(event.target.value))}
                >
                  {MONTH_OPTIONS.map((month, index) => (
                    <option key={month} value={index + 1}>{month}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Aporte mínimo del Ahorro Anual (USD)" error={form.errors.montoMinimoFondoVoluntario} hint="Usa 0.00 para no exigir mínimo.">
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
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Autoridades del Crédito y rubros del Comité
            </p>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-600">
              Presidenta, Secretaria y Vocal se imprimen como liquidadores en la Resolución del
              Comité y como firmas del Acta de Aprobación; Gerente firma la Resolución. Los valores
              de gastos administrativos y desgravamen se precargan en el modal de aprobación del
              Comité y pueden ajustarse para una solicitud puntual.
            </p>
            <FormGrid>
              <Field
                label="Gastos administrativos por crédito (USD)"
                required
                error={form.errors.creditoGastosAdministrativos}
                hint="Valor por defecto que se descuenta del monto aprobado al liquidar el crédito."
              >
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.creditoGastosAdministrativos}
                  onChange={(event) =>
                    form.setValue('creditoGastosAdministrativos', event.target.value)
                  }
                />
              </Field>
              <Field
                label="Desgravamen por crédito (USD)"
                required
                error={form.errors.creditoDesgravamen}
                hint="Valor por defecto que se descuenta del monto aprobado al liquidar el crédito."
              >
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.values.creditoDesgravamen}
                  onChange={(event) => form.setValue('creditoDesgravamen', event.target.value)}
                />
              </Field>
              <Field
                label="Ciudad de la sesión del Comité"
                required
                error={form.errors.ciudadCredito}
                hint="Se precarga en el modal de aprobación del Comité. Si no se define, se usa Vinces."
              >
                <Input
                  value={form.values.ciudadCredito}
                  onChange={(event) => form.setValue('ciudadCredito', event.target.value)}
                  placeholder="Ej. Vinces"
                  maxLength={120}
                />
              </Field>
            </FormGrid>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    key: 'presidenta',
                    title: 'Presidenta del Comité de Crédito',
                    nombre: 'presidentaNombre',
                    cedula: 'presidentaCedula',
                  },
                  {
                    key: 'secretaria',
                    title: 'Secretaria del Comité de Crédito',
                    nombre: 'secretariaNombre',
                    cedula: 'secretariaCedula',
                  },
                  {
                    key: 'vocal',
                    title: 'Vocal del Comité de Crédito',
                    nombre: 'vocalNombre',
                    cedula: 'vocalCedula',
                  },
                  {
                    key: 'gerente',
                    title: 'Gerente de la Caja de Ahorro',
                    nombre: 'gerenteNombre',
                    cedula: 'gerenteCedula',
                  },
                ] as const
              ).map((authority) => (
                <div
                  key={authority.key}
                  className="space-y-3 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    {authority.title}
                  </p>
                  <FormGrid>
                    <Field label="Nombres y apellidos" className="sm:col-span-2">
                      <Input
                        value={form.values.creditoAutoridades[authority.nombre]}
                        onChange={(event) =>
                          updateCreditAuthority(authority.nombre, event.target.value)
                        }
                        maxLength={160}
                      />
                    </Field>
                    <Field label="Cédula" className="sm:col-span-2">
                      <Input
                        value={form.values.creditoAutoridades[authority.cedula]}
                        onChange={(event) =>
                          updateCreditAuthority(authority.cedula, event.target.value)
                        }
                        maxLength={40}
                      />
                    </Field>
                  </FormGrid>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Ficha de Inscripción, documentos y autorizaciones
            </p>
            <div className="space-y-4">
              <Field
                label="¿Planilla de luz obligatoria en la ficha del socio?"
                error={form.errors.planillaLuzObligatoria}
                hint="Si está activa, el formulario de alta exige adjuntar la planilla de luz (PDF o imagen)."
              >
                <Select
                  value={form.values.planillaLuzObligatoria ? 'true' : 'false'}
                  onChange={(event) =>
                    form.setValue('planillaLuzObligatoria', event.target.value === 'true')
                  }
                >
                  <option value="false">Opcional</option>
                  <option value="true">Obligatoria</option>
                </Select>
              </Field>
              <FormGrid>
                <Field
                  label="Texto de autorización a la Caja de Ahorro"
                  required
                  error={form.errors.textoAutorizacionCaja}
                  hint="Se muestra junto al checkbox de autorización en la ficha de inscripción y en la ficha imprimible."
                  className="sm:col-span-2"
                >
                  <Textarea
                    rows={3}
                    value={form.values.textoAutorizacionCaja}
                    onChange={(event) => form.setValue('textoAutorizacionCaja', event.target.value)}
                  />
                </Field>
                <Field
                  label="Texto de términos y condiciones"
                  required
                  error={form.errors.textoTerminosCondiciones}
                  hint="Se muestra junto al checkbox de aceptación de términos y condiciones."
                  className="sm:col-span-2"
                >
                  <Textarea
                    rows={2}
                    value={form.values.textoTerminosCondiciones}
                    onChange={(event) =>
                      form.setValue('textoTerminosCondiciones', event.target.value)
                    }
                  />
                </Field>
              </FormGrid>
            </div>
          </div>

          <div className="rounded-xl border border-[#dbe6e0] bg-[#f8fbf9] p-3 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
            <p className="font-semibold text-[var(--foreground)]">Cómo se aplican los parámetros</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li><strong>Ahorro Anual:</strong> el retiro parcial se bloquea hasta cumplir {number(form.values.plazoMinimoRetiroAhorroDias || 0)} días desde el primer depósito del ciclo.</li>
              <li><strong>Gasto Administrativo por retiro:</strong> al retirar Ahorro Anual se descuenta {money(form.values.montoGastoAdministrativo || '0')} del monto bruto; el comprobante muestra el gasto y el neto entregado.</li>
              <li><strong>Gasto Administrativo por Ahorro Mensual:</strong> en cada pago se descuentan {money(form.values.montoGastoAdministrativoAhorroMensual || '0')} y el ahorro neto se acredita al socio; lo recaudado se controla en Gerencia.</li>
              <li><strong>Secretaría:</strong> cada Falta injustificada genera una multa pendiente de {money(form.values.montoMultaInasistenciaReunion || '0')}.</li>
              <li><strong>Créditos:</strong> los créditos nuevos usan la tasa mensual configurada ({form.values.tasaInteresCreditoMensual || '—'}% mensual) y la congelan en su registro; los créditos anteriores no se alteran. Las tasas del catálogo corresponden al período {form.values.periodoVigenciaTasasAnio || '—'}.</li>
              <li><strong>Aportación Inicial:</strong> el alta de socio precarga y registra {money(form.values.montoAportacionInicial || '0')} como pago único configurado desde el servidor.</li>
            </ul>
          </div>

          <FormGrid>
            <Field label="Motivo del cambio" error={form.errors.reason} className="sm:col-span-2">
              <Textarea rows={2} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} placeholder="Ej. Actualización aprobada en Asamblea General…" />
            </Field>
          </FormGrid>

          {canEdit ? (
            <div className="flex justify-end">
              <Button icon={<Save size={15} />} loading={mutation.isPending} onClick={submit}>
                Guardar parámetros de la Caja
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-[11.5px] text-[var(--muted-foreground)]">
        <Coins size={15} className="text-[var(--primary)]" />
        Estos valores alimentan directamente la API: no es necesario modificar código para actualizar montos, plazos ni multas.
      </div>
    </div>
  )
}

const COMMITTEE_CARGO_PRESETS = ['Presidenta', 'Secretaria', 'Vocal', 'Otro cargo'] as const

const EMPTY_CREDIT_AUTHORITIES: CreditAuthorities = {
  presidentaNombre: '',
  presidentaCedula: '',
  secretariaNombre: '',
  secretariaCedula: '',
  vocalNombre: '',
  vocalCedula: '',
  gerenteNombre: '',
  gerenteCedula: '',
}

type MemberDialogState =
  | { mode: 'create'; index: null }
  | { mode: 'edit'; index: number }

type MemberFormState = {
  nombre: string
  cedula: string
  cargoPreset: string
  cargoCustom: string
  activo: boolean
}

export function CommitteeAuthoritiesCard({
  configuration,
}: {
  configuration: SystemConfiguration
}) {
  const canEdit = useAuthStore((state) =>
    state.canAny(['members.manage', 'savings.collect', 'governance.manage']),
  )
  const createMember = useCreateCommitteeMember()
  const updateMember = useUpdateCommitteeMember()
  const deleteMember = useDeleteCommitteeMember()
  const updateConfiguration = useUpdateConfiguration()

  const members = (configuration.comiteIntegrantes ?? [])
    .map((member, index) => ({ member, index }))
    .sort((left, right) => (left.member.orden ?? left.index) - (right.member.orden ?? right.index))
  const activeCount = members.filter(({ member }) => member.activo !== false).length
  const memberPending =
    createMember.isPending || updateMember.isPending || deleteMember.isPending

  const [dialog, setDialog] = useState<MemberDialogState | null>(null)
  const [form, setForm] = useState<MemberFormState>({
    nombre: '',
    cedula: '',
    cargoPreset: 'Presidenta',
    cargoCustom: '',
    activo: true,
  })
  const [formError, setFormError] = useState('')
  const [memberFeedback, setMemberFeedback] = useState<{
    tone: 'success' | 'error'
    text: string
  } | null>(null)

  const [gerenteNombre, setGerenteNombre] = useState(
    configuration.creditoAutoridades?.gerenteNombre ?? '',
  )
  const [gerenteCedula, setGerenteCedula] = useState(
    configuration.creditoAutoridades?.gerenteCedula ?? '',
  )
  const [gerenteError, setGerenteError] = useState('')
  const [gerenteFeedback, setGerenteFeedback] = useState<{
    tone: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    setGerenteNombre(configuration.creditoAutoridades?.gerenteNombre ?? '')
    setGerenteCedula(configuration.creditoAutoridades?.gerenteCedula ?? '')
  }, [
    configuration.creditoAutoridades?.gerenteNombre,
    configuration.creditoAutoridades?.gerenteCedula,
  ])

  function openCreate() {
    setForm({
      nombre: '',
      cedula: '',
      cargoPreset: 'Presidenta',
      cargoCustom: '',
      activo: true,
    })
    setFormError('')
    setDialog({ mode: 'create', index: null })
  }

  function openEdit(index: number, member: CommitteeMember) {
    const cargo = member.cargo ?? ''
    const isPreset = (COMMITTEE_CARGO_PRESETS as readonly string[]).includes(cargo)
    setForm({
      nombre: member.nombre ?? '',
      cedula: member.cedula ?? '',
      cargoPreset: isPreset && cargo !== 'Otro cargo' ? cargo : 'Otro cargo',
      cargoCustom: isPreset && cargo !== 'Otro cargo' ? '' : cargo,
      activo: member.activo !== false,
    })
    setFormError('')
    setDialog({ mode: 'edit', index })
  }

  function saveMember() {
    if (!canEdit || !dialog) return
    const nombre = form.nombre.trim()
    const cedula = form.cedula.trim()
    const cargo =
      form.cargoPreset === 'Otro cargo' ? form.cargoCustom.trim() : form.cargoPreset.trim()
    if (nombre.length < 2) {
      setFormError('Ingresa el nombre completo del integrante.')
      return
    }
    if (cargo.length < 2) {
      setFormError('Selecciona el cargo o escribe un cargo personalizado.')
      return
    }
    setFormError('')
    if (dialog.mode === 'create') {
      createMember.mutate(
        { nombre, cedula, cargo, activo: form.activo },
        {
          onSuccess: () => {
            setDialog(null)
            setMemberFeedback({
              tone: 'success',
              text: `Integrante ${nombre} agregado. Ya está disponible en el modal de sesión del Comité.`,
            })
          },
          onError: (error) =>
            setFormError(getErrorMessage(error)),
        },
      )
      return
    }
    const current = members.find(({ index }) => index === dialog.index)?.member
    updateMember.mutate(
      {
        index: dialog.index,
        input: {
          nombre,
          cedula,
          cargo,
          activo: form.activo,
          ...(current?.orden !== undefined ? { orden: current.orden } : {}),
        },
      },
      {
        onSuccess: () => {
          setDialog(null)
          setMemberFeedback({
            tone: 'success',
            text: `Integrante ${nombre} actualizado correctamente.`,
          })
        },
        onError: (error) => setFormError(getErrorMessage(error)),
      },
    )
  }

  function toggleMemberActive(index: number, member: CommitteeMember) {
    if (!canEdit) return
    const nextActive = member.activo === false
    setMemberFeedback(null)
    updateMember.mutate(
      { index, input: { activo: nextActive } },
      {
        onSuccess: () =>
          setMemberFeedback({
            tone: 'success',
            text: nextActive
              ? `${member.nombre} reactivado: vuelve a aparecer en la votación del Comité.`
              : `${member.nombre} desactivado: no aparecerá en la votación del Comité.`,
          }),
        onError: (error) =>
          setMemberFeedback({ tone: 'error', text: getErrorMessage(error) }),
      },
    )
  }

  function removeMember(index: number, member: CommitteeMember) {
    if (!canEdit) return
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `¿Eliminar a ${member.nombre || 'este integrante'} del Comité de Crédito? Esta acción no se puede deshacer.`,
      )
    ) {
      return
    }
    setMemberFeedback(null)
    deleteMember.mutate(index, {
      onSuccess: () =>
        setMemberFeedback({
          tone: 'success',
          text: `${member.nombre || 'El integrante'} fue eliminado del Comité de Crédito.`,
        }),
      onError: (error) =>
        setMemberFeedback({ tone: 'error', text: getErrorMessage(error) }),
    })
  }

  function saveGerente() {
    if (!canEdit) return
    const nombre = gerenteNombre.trim()
    if (nombre.length < 2) {
      setGerenteError('Ingresa el nombre completo del Gerente de la Caja de Ahorro.')
      return
    }
    setGerenteError('')
    setGerenteFeedback(null)
    const currentAuthorities = configuration.creditoAutoridades ?? EMPTY_CREDIT_AUTHORITIES
    updateConfiguration.mutate(
      {
        creditoAutoridades: {
          ...EMPTY_CREDIT_AUTHORITIES,
          ...currentAuthorities,
          gerenteNombre: nombre,
          gerenteCedula: gerenteCedula.trim(),
        },
        reason: 'Actualización del Gerente de la Caja de Ahorro',
      },
      {
        onSuccess: () =>
          setGerenteFeedback({
            tone: 'success',
            text: 'Datos del Gerente guardados. Se usarán como firma en la Resolución del Comité.',
          }),
        onError: (error) =>
          setGerenteFeedback({ tone: 'error', text: getErrorMessage(error) }),
      },
    )
  }

  return (
    <>
      <Card className="border-[#cfe6da] bg-white">
        <CardHeader
          title="Autoridades e Integrantes del Comité de Crédito"
          description="Registra, edita, desactiva o elimina a los integrantes del Comité. Los activos aparecen en el modal de votación y alimentan las firmas de los 3 PDFs oficiales (Resolución, Pagaré y Acta)."
          icon={<Users size={16} />}
          actions={
            <Button
              size="sm"
              icon={<UserPlus size={14} />}
              onClick={openCreate}
              disabled={!canEdit}
            >
              Agregar integrante
            </Button>
          }
        />
        <div className="space-y-5 p-4">
          {!canEdit ? (
            <Alert tone="info" title="Modo solo lectura">
              Tu perfil puede consultar los integrantes del Comité, pero no modificarlos. Requiere
              permiso de administración, cobranza de ahorros o gobernanza.
            </Alert>
          ) : null}
          {memberFeedback ? (
            <Alert tone={memberFeedback.tone}>{memberFeedback.text}</Alert>
          ) : null}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                  Integrantes del Comité de Crédito
                </p>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  Presidenta, Secretaria, Vocal o cualquier cargo personalizado. Solo los activos
                  participan en la votación de la sesión.
                </p>
              </div>
              <Badge tone={activeCount > 0 ? 'green' : 'amber'}>
                {activeCount} activos · {members.length} registrados
              </Badge>
            </div>

            {members.length === 0 ? (
              <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-[#cbd9d1] bg-[#fafbfa] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[12.5px] font-semibold text-slate-950">
                    Aún no hay integrantes registrados
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Agrega al menos un integrante activo para que aparezca en el modal de sesión del
                    Comité y puedas registrar su voto.
                  </p>
                </div>
                <Button
                  size="sm"
                  icon={<UserPlus size={14} />}
                  onClick={openCreate}
                  disabled={!canEdit}
                >
                  Agregar integrante
                </Button>
              </div>
            ) : (
              <>
                <div className="hidden overflow-hidden rounded-xl border border-[var(--border)] lg:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Integrante</TableHead>
                        <TableHead>Cédula</TableHead>
                        <TableHead>Cargo</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {members.map(({ member, index }) => {
                        const active = member.activo !== false
                        return (
                          <TableRow key={`${member.cedula || member.nombre}-${index}`}>
                            <TableCell className="font-semibold">
                              {member.nombre || 'Sin nombre'}
                            </TableCell>
                            <TableCell className="text-slate-600">
                              {member.cedula || '—'}
                            </TableCell>
                            <TableCell className="text-slate-600">
                              {member.cargo || '—'}
                            </TableCell>
                            <TableCell>
                              <Badge tone={active ? 'green' : 'gray'}>
                                {active ? 'Activo' : 'Inactivo'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  icon={<Pencil size={13} />}
                                  disabled={!canEdit || memberPending}
                                  onClick={() => openEdit(index, member)}
                                >
                                  Editar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  icon={
                                    active ? <UserX size={13} /> : <UserCheck size={13} />
                                  }
                                  disabled={!canEdit || memberPending}
                                  onClick={() => toggleMemberActive(index, member)}
                                >
                                  {active ? 'Desactivar' : 'Activar'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-[#a8403c] hover:bg-[#fbeceb] hover:text-[#a8403c]"
                                  icon={<Trash2 size={13} />}
                                  aria-label={`Eliminar a ${member.nombre || 'integrante'}`}
                                  title="Eliminar"
                                  disabled={!canEdit || memberPending}
                                  onClick={() => removeMember(index, member)}
                                />
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>

                <div className="space-y-2 lg:hidden">
                  {members.map(({ member, index }) => {
                    const active = member.activo !== false
                    return (
                      <div
                        key={`${member.cedula || member.nombre}-${index}`}
                        className="rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-slate-950">
                              {member.nombre || 'Sin nombre'}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-600">
                              {member.cargo || 'Sin cargo'}
                              {member.cedula ? ` · C.C. ${member.cedula}` : ''}
                            </p>
                          </div>
                          <Badge tone={active ? 'green' : 'gray'}>
                            {active ? 'Activo' : 'Inactivo'}
                          </Badge>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Pencil size={13} />}
                            disabled={!canEdit || memberPending}
                            onClick={() => openEdit(index, member)}
                          >
                            Editar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={active ? <UserX size={13} /> : <UserCheck size={13} />}
                            disabled={!canEdit || memberPending}
                            onClick={() => toggleMemberActive(index, member)}
                          >
                            {active ? 'Desactivar' : 'Activar'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-[#a8403c] hover:bg-[#fbeceb] hover:text-[#a8403c]"
                            icon={<Trash2 size={13} />}
                            disabled={!canEdit || memberPending}
                            onClick={() => removeMember(index, member)}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Gerente de la Caja de Ahorro
            </p>
            <p className="mb-3 mt-0.5 text-[11px] leading-relaxed text-slate-600">
              El Gerente firma la Resolución del Comité. Edita su nombre y cédula y pulsa Guardar.
            </p>
            {gerenteFeedback ? (
              <div className="mb-3">
                <Alert tone={gerenteFeedback.tone}>{gerenteFeedback.text}</Alert>
              </div>
            ) : null}
            <FormGrid>
              <Field
                label="Nombre completo del Gerente"
                required
                htmlFor="gerente_nombre_config"
                error={gerenteError}
              >
                <Input
                  id="gerente_nombre_config"
                  value={gerenteNombre}
                  onChange={(event) => {
                    setGerenteNombre(event.target.value)
                    if (gerenteError) setGerenteError('')
                  }}
                  maxLength={160}
                  placeholder="Nombres y apellidos"
                />
              </Field>
              <Field label="Cédula del Gerente" htmlFor="gerente_cedula_config">
                <Input
                  id="gerente_cedula_config"
                  value={gerenteCedula}
                  onChange={(event) => setGerenteCedula(event.target.value)}
                  maxLength={40}
                  placeholder="Ej. 1203456789"
                />
              </Field>
            </FormGrid>
            <div className="mt-3 flex justify-end">
              <Button
                size="sm"
                icon={<Save size={14} />}
                loading={updateConfiguration.isPending}
                disabled={!canEdit}
                onClick={saveGerente}
              >
                Guardar
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Dialog
        open={dialog !== null}
        onClose={() => {
          if (!memberPending) setDialog(null)
        }}
      >
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>
              {dialog?.mode === 'edit'
                ? 'Editar integrante del Comité'
                : 'Agregar integrante del Comité'}
            </DialogTitle>
            <DialogDescription>
              Los integrantes activos aparecen automáticamente en el modal de sesión del Comité de
              Crédito para registrar su asistencia y voto.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="space-y-4">
              {formError ? <Alert tone="error">{formError}</Alert> : null}
              <Field label="Nombre completo" required htmlFor="committee_member_nombre">
                <Input
                  id="committee_member_nombre"
                  value={form.nombre}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, nombre: event.target.value }))
                    if (formError) setFormError('')
                  }}
                  maxLength={160}
                  placeholder="Nombres y apellidos"
                  autoFocus
                />
              </Field>
              <FormGrid>
                <Field label="Cédula" htmlFor="committee_member_cedula">
                  <Input
                    id="committee_member_cedula"
                    value={form.cedula}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, cedula: event.target.value }))
                    }
                    maxLength={40}
                    placeholder="Ej. 1203456789"
                  />
                </Field>
                <Field label="Cargo" required htmlFor="committee_member_cargo">
                  <Select
                    id="committee_member_cargo"
                    value={form.cargoPreset}
                    onChange={(event) => {
                      setForm((current) => ({ ...current, cargoPreset: event.target.value }))
                      if (formError) setFormError('')
                    }}
                  >
                    {COMMITTEE_CARGO_PRESETS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                </Field>
              </FormGrid>
              {form.cargoPreset === 'Otro cargo' ? (
                <Field
                  label="Cargo personalizado"
                  required
                  htmlFor="committee_member_cargo_custom"
                  hint="Ej. Tesorero, Síndico, Presidente del Comité."
                >
                  <Input
                    id="committee_member_cargo_custom"
                    value={form.cargoCustom}
                    onChange={(event) => {
                      setForm((current) => ({ ...current, cargoCustom: event.target.value }))
                      if (formError) setFormError('')
                    }}
                    maxLength={120}
                    placeholder="Escribe el cargo"
                  />
                </Field>
              ) : null}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[#fafbfa] px-3.5 py-3">
                <div>
                  <Label htmlFor="committee_member_activo">Activo</Label>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Si está inactivo se conserva en el historial, pero no aparece para votar en el
                    modal de sesión ni firma los PDFs.
                  </p>
                </div>
                <Switch
                  id="committee_member_activo"
                  checked={form.activo}
                  onCheckedChange={(checked) =>
                    setForm((current) => ({ ...current, activo: checked }))
                  }
                  disabled={!canEdit}
                />
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setDialog(null)}
              disabled={memberPending}
            >
              Cancelar
            </Button>
            <Button loading={memberPending} disabled={!canEdit} onClick={saveMember}>
              {dialog?.mode === 'edit' ? 'Guardar cambios' : 'Agregar integrante'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
