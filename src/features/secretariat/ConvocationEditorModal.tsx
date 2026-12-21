import { useMemo, useState } from 'react'
import { CalendarDays, Plus, Printer, Save, Trash2 } from 'lucide-react'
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
import { money, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

const DEFAULT_ATTENDANCE_NOTE =
  'Por tratarse de puntos de extrema importancia se solicita puntual asistencia, la sesión se instalará transcurridos 30 minutos de la hora señalada, con los socios presentes.'

type AgendaRow = { id: string; text: string }

let agendaRowSequence = 0
function newAgendaRow(text = ''): AgendaRow {
  agendaRowSequence += 1
  return { id: `agenda-${Date.now()}-${agendaRowSequence}`, text }
}

function initialAgenda(meeting: SecretariatMeeting | null): AgendaRow[] {
  if (meeting) {
    const existing = (meeting.agendaItems ?? []).filter((item) => item.trim().length > 0)
    if (existing.length > 0) return existing.map((item) => newAgendaRow(item))
    const description = meeting.description?.trim()
    if (description) return [newAgendaRow(description)]
  }
  return [newAgendaRow('Constatación del quórum reglamentario.'), newAgendaRow('Clausura.')]
}

function isClausura(text: string): boolean {
  return /^\s*clausura\.?\s*$/i.test(text)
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
  const [agenda, setAgenda] = useState<AgendaRow[]>(() => initialAgenda(meeting))
  const [nota, setNota] = useState(meeting?.attendanceNote ?? DEFAULT_ATTENDANCE_NOTE)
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

  const agendaItems = useMemo(
    () => agenda.map((row) => row.text.trim()).filter(Boolean),
    [agenda],
  )

  const previewData: ConvocationSheetData = {
    type: tipo === 'EXTRAORDINARIA' ? 'Extraordinaria' : 'Ordinaria',
    nature: caracter,
    fecha,
    hora,
    place: lugar,
    address: direccion,
    reference: referencia,
    agendaItems,
    attendanceNote: nota,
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
    setAgenda((current) => {
      const row = newAgendaRow('')
      const last = current[current.length - 1]
      if (last && isClausura(last.text)) {
        return [...current.slice(0, -1), row, last]
      }
      return [...current, row]
    })
    setErrors((current) => {
      if (!current.agenda) return current
      const next = { ...current }
      delete next.agenda
      return next
    })
  }

  function updateAgendaRow(id: string, text: string) {
    setAgenda((current) => current.map((row) => (row.id === id ? { ...row, text } : row)))
  }

  function removeAgendaRow(id: string) {
    setAgenda((current) => current.filter((row) => row.id !== id))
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
      attendanceNote: nota.trim() || null,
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
              Los puntos se renumeran automáticamente (1.-, 2.-, …). Al agregar un punto nuevo se
              inserta antes de «Clausura.» si existe.
            </p>
            {errors.agenda ? (
              <p className="text-[11.5px] font-medium text-[var(--destructive)]" role="alert">
                {errors.agenda}
              </p>
            ) : null}
            <div className="space-y-2">
              {agenda.map((row, index) => (
                <div key={row.id} className="flex items-start gap-2">
                  <span className="w-8 shrink-0 pt-2.5 text-[12px] font-bold tabular-nums text-[var(--primary)]">
                    {index + 1}.-
                  </span>
                  <Textarea
                    rows={2}
                    className="min-h-[58px]"
                    value={row.text}
                    aria-label={`Punto ${index + 1} del orden del día`}
                    placeholder="Escribe el punto del orden del día"
                    onChange={(event) => updateAgendaRow(row.id, event.target.value)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={14} />}
                    aria-label={`Eliminar punto ${index + 1}`}
                    title="Eliminar punto"
                    onClick={() => removeAgendaRow(row.id)}
                  />
                </div>
              ))}
              {agenda.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--border)] px-3 py-2.5 text-[11.5px] text-[var(--muted-foreground)]">
                  Aún no hay puntos en el orden del día.
                </p>
              ) : null}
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
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Nota de asistencia
            </p>
            <Field label="Texto de la nota">
              <Textarea
                rows={4}
                value={nota}
                maxLength={4000}
                onChange={(event) => setNota(event.target.value)}
              />
            </Field>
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
