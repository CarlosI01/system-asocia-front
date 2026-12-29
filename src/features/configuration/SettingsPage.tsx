import { CalendarClock, Coins, LockKeyhole, ReceiptText, Save, Scale, Settings2 } from 'lucide-react'
import { Alert, Button, Card, CardHeader, Field, FormGrid, Input, PageHeader, Select, StatCard, Textarea } from '@/components/ui'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { useConfiguration, useUpdateConfiguration } from '@/features/configuration/hooks'
import { institutionalConfigurationSchema, MONTH_OPTIONS } from '@/features/configuration/schemas'
import type { CreditAuthorities, SystemConfiguration } from '@/features/configuration/api'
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
        <ConfigurationParameters key={configuration.data.updatedAt} configuration={configuration.data} />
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
    comiteIntegrantes: configuration.comiteIntegrantes ?? [],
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

  function updateCommitteeMember(
    index: number,
    field: 'nombre' | 'cedula' | 'cargo',
    value: string,
  ) {
    const next = Array.from({ length: 4 }, (_, position) => ({
      nombre: form.values.comiteIntegrantes[position]?.nombre ?? '',
      cedula: form.values.comiteIntegrantes[position]?.cedula ?? '',
      cargo: form.values.comiteIntegrantes[position]?.cargo ?? '',
    }))
    next[index] = { ...next[index]!, [field]: value }
    form.setValue('comiteIntegrantes', next)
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
        comiteIntegrantes: parsed.comiteIntegrantes
          .map((member) => ({
            nombre: member.nombre.trim(),
            cedula: member.cedula.trim(),
            cargo: member.cargo.trim(),
          }))
          .filter((member) => member.nombre || member.cedula || member.cargo),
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
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Integrantes del Comité de Crédito · Solicitud de Crédito
            </p>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-600">
              Nombres, cédulas y cargos que se imprimen en el bloque de firmas del PDF oficial A4
              (Solicitud de Crédito). También se precargan en la sección 6 del formulario de solicitud.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => {
                const member = form.values.comiteIntegrantes[index] ?? {
                  nombre: '',
                  cedula: '',
                  cargo: '',
                }
                return (
                  <div
                    key={index}
                    className="space-y-3 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                      Integrante {index + 1}
                    </p>
                    <FormGrid>
                      <Field label="Nombres y apellidos" className="sm:col-span-2">
                        <Input
                          value={member.nombre}
                          onChange={(event) =>
                            updateCommitteeMember(index, 'nombre', event.target.value)
                          }
                          maxLength={160}
                        />
                      </Field>
                      <Field label="Cédula">
                        <Input
                          value={member.cedula}
                          onChange={(event) =>
                            updateCommitteeMember(index, 'cedula', event.target.value)
                          }
                          maxLength={40}
                        />
                      </Field>
                      <Field label="Cargo">
                        <Input
                          value={member.cargo}
                          onChange={(event) =>
                            updateCommitteeMember(index, 'cargo', event.target.value)
                          }
                          maxLength={120}
                          placeholder="Ej. Presidente del Comité"
                        />
                      </Field>
                    </FormGrid>
                  </div>
                )
              })}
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
