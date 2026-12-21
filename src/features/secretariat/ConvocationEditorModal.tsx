import { useMemo, useState } from 'react'
import { CalendarDays, Lock, Plus, Printer, Save, Trash2 } from 'lucide-react'
import { Alert, Button, Field, FormGrid, Input, Modal, Select, Textarea } from '@/components/ui'
import {
  useCreateSecretariatMeeting,
  useUpdateSecretariatMeeting,
} from '@/features/secretariat/hooks'
import type {
  SecretariatMeeting,
  SecretariatMeetingType,
} from '@/features/secretariat/api'
import {
  ConvocationSheet,
  type ConvocationSheetData,
} from '@/features/secretariat/ConvocationSheet'
import {
  DEFAULT_CLOSING_AGENDA_POINT,
  FIXED_ATTENDANCE_NOTE,
  FIXED_FIRST_AGENDA_POINT,
  formatFixedPenultimateAgendaPoint,
  splitConvocationAgenda,
} from '@/features/secretariat/convocatoriaDefaults'
import { money, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

type AgendaRow = { id: string; text: string }

let agendaRowSequence = 0
function newAgendaRow(text = ''): AgendaRow {
  agendaRowSequence += 1
  return { id: `agenda-${Date.now()}-${agendaRowSequence}`, text }
}

function initialAgendaState(meeting: SecretariatMeeting | null): {
  dynamic: AgendaRow[]
  closing: AgendaRow | null
} {
  if (!meeting) {
    return { dynamic: [], closing: newAgendaRow(DEFAULT_CLOSING_AGENDA_POINT) }
  }

  const raw = meeting.agendaItems?.length
    ? meeting.agendaItems
    : meeting.description?.trim()
      ? [meeting.description.trim()]
      : []
  const split = splitConvocationAgenda(raw)

  return {
    dynamic: split.dynamic.map((item) => newAgendaRow(item)),
    closing:
      split.closing !== null
        ? newAgendaRow(split.closing)
        : raw.length === 0
          ? newAgendaRow(DEFAULT_CLOSING_AGENDA_POINT)
          : null,
  }
}

export function ConvocationEditorModal({
  meeting,
  configuredFineAmount,
  onClose,
  onSaved,
}: {
  meeting: SecretariatMeeting | null
  configuredFineAmount: string
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const isEdit = Boolean(meeting)
  const [titulo, setTitulo] = useState(meeting?.title ?? 'Asamblea General Ordinaria')
  const [tipo, setTipo] = useState<SecretariatMeetingType>(meeting?.tipo ?? 'ORDINARIA')
  const [caracter, setCaracter] = useState(meeting?.nature ?? 'OBLIGATORIO')
  const [fecha, setFecha] = useState(meeting?.fecha ?? '')
  const [hora, setHora] = useState(meeting?.hora ?? '14:00')
  const [lugar, setLugar] = useState(meeting?.place ?? meeting?.location ?? '')
  const [direccion, setDireccion] = useState(meeting?.address ?? '')
  const [referencia, setReferencia] = useState(meeting?.reference ?? '')
  const [initialAgenda] = useState(() => initialAgendaState(meeting))
  const [dynamicAgenda, setDynamicAgenda] = useState<AgendaRow[]>(initialAgenda.dynamic)
  const [closingRow, setClosingRow] = useState<AgendaRow | null>(initialAgenda.closing)
  const [ciudad, setCiudad] = useState(meeting?.issuedCity ?? 'Vinces')
  const [fechaEmision, setFechaEmision] = useState(meeting?.issuedDate ?? todayIso())
  const [firmante, setFirmante] = useState(meeting?.signerName ?? '')
  const [cargoFirmante, setCargoFirmante] = useState(meeting?.signerRole ?? 'PRESIDENTE')
  const [segundoFirmante, setSegundoFirmante] = useState(Boolean(meeting?.hasSecondSigner))
  const [firmante2, setFirmante2] = useState(meeting?.secondSignerName ?? '')
  const [cargoFirmante2, setCargoFirmante2] = useState(meeting?.secondSignerRole ?? 'GERENTE')
  const [montoMulta, setMontoMulta] = useState(
    meeting?.fineAmount ?? configuredFineAmount,
  )
  const [errors, setErrors] = useState<Record<string, string>>({})

  const create = useCreateSecretariatMeeting()
  const update = useUpdateSecretariatMeeting()
  const saving = create.isPending || update.isPending

  const agendaItems = useMemo(() => {
    const dynamic = dynamicAgenda.map((row) => row.text.trim()).filter(Boolean)
    const closing = closingRow?.text.trim()
    return [
      FIXED_FIRST_AGENDA_POINT,
      ...dynamic,
      formatFixedPenultimateAgendaPoint(fecha),
      ...(closing ? [closing] : []),
    ]
  }, [dynamicAgenda, closingRow, fecha])

  const penultimateAgendaPoint = formatFixedPenultimateAgendaPoint(fecha)

  const previewData: ConvocationSheetData = {
    type: tipo === 'EXTRAORDINARIA' ? 'Extraordinaria' : 'Ordinaria',
    nature: caracter,
    fecha,
    hora,
    place: lugar,
    address: direccion,
    reference: referencia,
    agendaItems,
    attendanceNote: FIXED_ATTENDANCE_NOTE,
    issuedCity: ciudad,
    issuedDate: fechaEmision,
    signerName: firmante,
    signerRole: cargoFirmante,
    hasSecondSigner: segundoFirmante,
    secondSignerName: firmante2,
    secondSignerRole: cargoFirmante2,
  }

  const issuedAfterMeeting = Boolean(fecha && fechaEmision && fechaEmision > fecha)

  function addAgendaRow() {
    setDynamicAgenda((current) => [...current, newAgendaRow('')])
    setErrors((current) => {
      if (!current.agenda) return current
      const next = { ...current }
      delete next.agenda
      return next
    })
  }

  function updateAgendaRow(id: string, text: string) {
    setDynamicAgenda((current) =>
      current.map((row) => (row.id === id ? { ...row, text } : row)),
    )
  }

  function removeAgendaRow(id: string) {
    setDynamicAgenda((current) => current.filter((row) => row.id !== id))
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {}

    if (titulo.trim().length < 3) {
      next.titulo = 'Ingresa el título o motivo de la convocatoria.'
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      next.fecha = 'Selecciona la fecha de la asamblea.'
    }
    if (!/^\d{2}:\d{2}$/.test(hora)) {
      next.hora = 'Selecciona la hora de la asamblea.'
    }
    if (!lugar.trim()) {
      next.lugar = 'Ingresa el lugar o instalaciones.'
    }
    if (!ciudad.trim()) {
      next.ciudad = 'Ingresa la ciudad de emisión.'
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaEmision)) {
      next.fechaEmision = 'Selecciona la fecha de emisión.'
    } else if (fecha && fechaEmision > fecha) {
      next.fechaEmision = 'La fecha de emisión no puede ser posterior a la fecha de la asamblea.'
    }
    if (!firmante.trim()) {
      next.firmante = 'Ingresa el nombre del firmante principal.'
    }
    if (!cargoFirmante.trim()) {
      next.cargoFirmante = 'Ingresa el cargo del firmante principal.'
    }
    if (segundoFirmante) {
      if (!firmante2.trim()) next.firmante2 = 'Ingresa el nombre del segundo firmante.'
      if (!cargoFirmante2.trim()) next.cargoFirmante2 = 'Ingresa el cargo del segundo firmante.'
    }
    if (agendaItems.length === 0) {
      next.agenda = 'Agrega al menos un punto en el orden del día.'
    }
    const amount = Number(montoMulta)
    if (montoMulta.trim() === '' || !Number.isFinite(amount) || amount < 0) {
      next.montoMulta = 'Ingresa un monto válido (0 o mayor).'
    }

    return next
  }

  function handlePrint() {
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) return
    window.print()
  }

  function submit() {
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const amount = Number(montoMulta)
    const payload = {
      titulo: titulo.trim(),
      fecha,
      hora,
      tipo,
      type: tipo === 'EXTRAORDINARIA' ? 'Extraordinaria' : 'Ordinaria',
      montoMulta: amount.toFixed(2),
      lugar: lugar.trim(),
      place: lugar.trim(),
      descripcion: meeting?.description ?? null,
      nature: caracter.trim() || null,
      address: direccion.trim() || null,
      reference: referencia.trim() || null,
      agendaItems,
      attendanceNote: FIXED_ATTENDANCE_NOTE,
      issuedCity: ciudad.trim(),
      issuedDate: fechaEmision,
      signerName: firmante.trim(),
      signerRole: cargoFirmante.trim(),
      hasSecondSigner: segundoFirmante,
      secondSignerName: segundoFirmante ? firmante2.trim() : null,
      secondSignerRole: segundoFirmante ? cargoFirmante2.trim() : null,
    }

    if (meeting) {
      update.mutate(
        { meetingId: meeting.id, input: payload },
        { onSuccess: () => onSaved('Convocatoria actualizada correctamente.') },
      )
    } else {
      create.mutate(payload, {
        onSuccess: () =>
          onSaved('Convocatoria creada en estado Programada. Ya puedes tomar asistencia.'),
      })
    }
  }

  const mutationError = create.error ?? update.error
  const hasErrors = Object.keys(errors).length > 0

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Editar convocatoria' : 'Nueva convocatoria'}
      description={
        isEdit
          ? 'Actualiza los datos de la convocatoria y revisa la vista previa antes de imprimir.'
          : 'Completa los datos, arma el orden del día y revisa la vista previa oficial antes de guardar o imprimir.'
      }
      size="2xl"
      printable
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="secondary"
            icon={<Printer size={15} />}
            disabled={saving}
            onClick={handlePrint}
          >
            Imprimir / Guardar PDF
          </Button>
          <Button icon={<Save size={15} />} loading={saving} onClick={submit}>
            {isEdit ? 'Guardar cambios' : 'Crear convocatoria'}
          </Button>
        </>
      }
    >
      <div className="convocatoria-editor-layout">
        <div className="convocatoria-editor-form no-print space-y-4 rounded-xl border border-[var(--border)] bg-white p-4">
          {mutationError ? <Alert tone="error">{getErrorMessage(mutationError)}</Alert> : null}
          {hasErrors ? (
            <Alert tone="error">
              Revisa los campos obligatorios marcados antes de guardar o imprimir.
            </Alert>
          ) : null}
          {issuedAfterMeeting ? (
            <Alert tone="warning">
              La fecha de emisión no puede ser posterior a la fecha de la asamblea.
            </Alert>
          ) : null}

          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Datos de la asamblea
            </p>

            <Field label="Título o motivo" required error={errors.titulo}>
              <Input
                value={titulo}
                maxLength={180}
                placeholder="Asamblea General Ordinaria…"
                onChange={(event) => setTitulo(event.target.value)}
              />
            </Field>

            <FormGrid cols={2}>
              <Field label="Tipo de asamblea" required>
                <Select
                  value={tipo}
                  onChange={(event) => setTipo(event.target.value as SecretariatMeetingType)}
                >
                  <option value="ORDINARIA">Ordinaria</option>
                  <option value="EXTRAORDINARIA">Extraordinaria</option>
                </Select>
              </Field>
              <Field label="Carácter" error={errors.caracter}>
                <Input
                  value={caracter}
                  maxLength={80}
                  placeholder="OBLIGATORIO"
                  onChange={(event) => setCaracter(event.target.value)}
                />
              </Field>
            </FormGrid>

            <FormGrid cols={2}>
              <Field label="Fecha de asamblea" required error={errors.fecha}>
                <Input
                  type="date"
                  value={fecha}
                  onChange={(event) => setFecha(event.target.value)}
                />
              </Field>
              <Field label="Hora" required error={errors.hora}>
                <Input
                  type="time"
                  value={hora}
                  onChange={(event) => setHora(event.target.value)}
                />
              </Field>
            </FormGrid>

            <Field label="Lugar / instalaciones" required error={errors.lugar}>
              <Input
                value={lugar}
                maxLength={250}
                placeholder="Oficina CONASYA S. A."
                onChange={(event) => setLugar(event.target.value)}
              />
            </Field>

            <Field label="Dirección">
              <Input
                value={direccion}
                maxLength={300}
                placeholder="calle Balzar y Av. Córdova"
                onChange={(event) => setDireccion(event.target.value)}
              />
            </Field>

            <Field label="Referencia (opcional)">
              <Input
                value={referencia}
                maxLength={300}
                placeholder="frente al Hotel Killa Munay"
                onChange={(event) => setReferencia(event.target.value)}
              />
            </Field>
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Orden del día
              </p>
              <span className="text-[10.5px] text-[var(--muted-foreground)]">
                {agendaItems.length} punto(s)
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
              Los puntos se renumeran automáticamente (1.-, 2.-, …). El primer punto y el
              penúltimo son fijos; cada punto nuevo se inserta antes de «{penultimateAgendaPoint}».
            </p>
            {errors.agenda ? (
              <p className="text-[11.5px] font-medium text-[var(--destructive)]" role="alert">
                {errors.agenda}
              </p>
            ) : null}
            <div className="space-y-2">
              <div className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-[#f8faf9] px-3 py-2.5">
                <span className="w-8 shrink-0 pt-0.5 text-[12px] font-bold tabular-nums text-[var(--primary)]">
                  1.-
                </span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-[var(--foreground)]">
                    {FIXED_FIRST_AGENDA_POINT}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--muted-foreground)]">
                    <Lock size={11} /> Punto fijo
                  </span>
                </div>
              </div>

              {dynamicAgenda.map((row, index) => {
                const number = index + 2
                return (
                  <div key={row.id} className="flex items-start gap-2">
                    <span className="w-8 shrink-0 pt-2.5 text-[12px] font-bold tabular-nums text-[var(--primary)]">
                      {number}.-
                    </span>
                    <Textarea
                      rows={2}
                      className="min-h-[58px]"
                      value={row.text}
                      aria-label={`Punto ${number} del orden del día`}
                      placeholder="Escribe el punto del orden del día"
                      onChange={(event) => updateAgendaRow(row.id, event.target.value)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={14} />}
                      aria-label={`Eliminar punto ${number}`}
                      title="Eliminar punto"
                      onClick={() => removeAgendaRow(row.id)}
                    />
                  </div>
                )
              })}

              <div className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-[#f8faf9] px-3 py-2.5">
                <span className="w-8 shrink-0 pt-0.5 text-[12px] font-bold tabular-nums text-[var(--primary)]">
                  {dynamicAgenda.length + 2}.-
                </span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-[var(--foreground)]">
                    {penultimateAgendaPoint}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--muted-foreground)]">
                    <Lock size={11} /> Punto fijo
                  </span>
                </div>
              </div>

              {closingRow ? (
                <div className="flex items-start gap-2">
                  <span className="w-8 shrink-0 pt-2.5 text-[12px] font-bold tabular-nums text-[var(--primary)]">
                    {dynamicAgenda.length + 3}.-
                  </span>
                  <Textarea
                    rows={2}
                    className="min-h-[58px]"
                    value={closingRow.text}
                    aria-label={`Punto ${dynamicAgenda.length + 3} del orden del día`}
                    placeholder="Clausura."
                    onChange={(event) =>
                      setClosingRow((current) =>
                        current ? { ...current, text: event.target.value } : current,
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={14} />}
                    aria-label={`Eliminar punto ${dynamicAgenda.length + 3}`}
                    title="Eliminar Clausura"
                    onClick={() => setClosingRow(null)}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--primary)] hover:underline"
                  onClick={() => setClosingRow(newAgendaRow(DEFAULT_CLOSING_AGENDA_POINT))}
                >
                  <Plus size={13} /> Restaurar {DEFAULT_CLOSING_AGENDA_POINT}
                </button>
              )}
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus size={14} />}
              onClick={addAgendaRow}
            >
              Agregar punto
            </Button>
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Nota de asistencia
              </p>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--muted)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                <Lock size={10} /> Texto fijo
              </span>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#f8faf9] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--foreground)]">
              {FIXED_ATTENDANCE_NOTE}
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
              Texto de solo lectura. Se configura únicamente desde la constante
              FIXED_ATTENDANCE_NOTE en convocatoriaDefaults.ts.
            </p>
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Emisión
            </p>
            <FormGrid cols={2}>
              <Field label="Ciudad" required error={errors.ciudad}>
                <Input
                  value={ciudad}
                  maxLength={120}
                  placeholder="Vinces"
                  onChange={(event) => setCiudad(event.target.value)}
                />
              </Field>
              <Field label="Fecha de emisión" required error={errors.fechaEmision}>
                <div className="space-y-1.5">
                  <Input
                    type="date"
                    value={fechaEmision}
                    onChange={(event) => setFechaEmision(event.target.value)}
                  />
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline"
                    onClick={() => setFechaEmision(todayIso())}
                  >
                    <CalendarDays size={12} /> Usar fecha de hoy
                  </button>
                </div>
              </Field>
            </FormGrid>
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Firmantes
            </p>
            <FormGrid cols={2}>
              <Field label="Nombre del firmante" required error={errors.firmante}>
                <Input
                  value={firmante}
                  maxLength={180}
                  placeholder="Héctor Arriciaga Alvarado"
                  onChange={(event) => setFirmante(event.target.value)}
                />
              </Field>
              <Field label="Cargo" required error={errors.cargoFirmante}>
                <Input
                  value={cargoFirmante}
                  maxLength={120}
                  placeholder="PRESIDENTE"
                  onChange={(event) => setCargoFirmante(event.target.value)}
                />
              </Field>
            </FormGrid>
            <label className="flex items-center gap-2 text-[12px] font-semibold text-[#33463c]">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={segundoFirmante}
                onChange={(event) => setSegundoFirmante(event.target.checked)}
              />
              Incluir segundo firmante
            </label>
            {segundoFirmante ? (
              <FormGrid cols={2}>
                <Field label="Nombre del segundo firmante" required error={errors.firmante2}>
                  <Input
                    value={firmante2}
                    maxLength={180}
                    placeholder="Teobaldo Yépez Burgos"
                    onChange={(event) => setFirmante2(event.target.value)}
                  />
                </Field>
                <Field label="Cargo" required error={errors.cargoFirmante2}>
                  <Input
                    value={cargoFirmante2}
                    maxLength={120}
                    placeholder="GERENTE"
                    onChange={(event) => setCargoFirmante2(event.target.value)}
                  />
                </Field>
              </FormGrid>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Asistencia y multa
            </p>
            <Field
              label="Monto de multa aplicable (USD)"
              required
              error={errors.montoMulta}
              hint={`Precargado desde Configuración -> Parámetros de la Caja (${money(
                configuredFineAmount,
              )}). Editable si la convocatoria tiene una multa especial.`}
            >
              <Input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={montoMulta}
                onChange={(event) => setMontoMulta(event.target.value)}
              />
            </Field>
          </div>
        </div>

        <div className="convocatoria-editor-preview min-w-0">
          <div className="no-print mb-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--muted-foreground)]">
            <strong className="text-[var(--foreground)]">Vista previa del documento</strong>
            <span>Carta · 8.5 × 10.95 in</span>
          </div>
          <div className="convocatoria-preview-scroll">
            <ConvocationSheet data={previewData} />
          </div>
        </div>
      </div>
    </Modal>
  )
}
