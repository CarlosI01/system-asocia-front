import { useEffect, useId, useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import {
  Award,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileSignature,
  Info,
  Loader2,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  Save,
  Scale,
  Search,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  FormGrid,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Tabs,
  Textarea,
} from '@/components/ui'
import { useConfiguration } from '@/features/configuration/hooks'
import {
  useAttendanceSheet,
  useCloseSecretariatMeeting,
  useCreateSecretariatMeeting,
  useExonerateSecretariatFine,
  usePaySecretariatFine,
  useSaveSecretariatAttendance,
  useSecretariatAttendance,
  useSecretariatCertificate,
  useSecretariatFines,
  useSecretariatMeetings,
  useSecretariatMembers,
  useUpdateSecretariatMeeting,
  useUploadSecretariatFile,
} from '@/features/secretariat/hooks'
import { secretariatApi } from '@/features/secretariat/api'
import type {
  SecretariatAttendanceRecordInput,
  SecretariatAttendanceSheet,
  SecretariatAttendanceStatus,
  SecretariatCertificate,
  SecretariatFine,
  SecretariatFineEstado,
  SecretariatMeeting,
  SecretariatMeetingEstado,
  SecretariatMeetingType,
  SecretariatMemberAttendance,
} from '@/features/secretariat/api'
import { useAuthStore } from '@/stores/useAuthStore'
import { isApiError } from '@/lib/apiClient'
import { dateOnly, dateTime, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import { newIdempotencyKey } from '@/lib/idempotency'
import { cn } from '@/lib/utils'

const tabs = [
  { key: 'reuniones', label: 'Reuniones', icon: <CalendarDays size={14} /> },
  { key: 'asistencia', label: 'Toma de asistencia', icon: <Users size={14} /> },
  { key: 'multas', label: 'Multas', icon: <Scale size={14} /> },
  { key: 'certificado', label: 'Certificado de Socio', icon: <Award size={14} /> },
]

const PAYMENT_METHOD_OPTIONS = ['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other'] as const

type Notice = { tone: 'success' | 'error'; message: string } | null
type AttachmentValue = { id: string; name: string } | null

const ATTENDANCE_DESCRIPTIONS: Record<SecretariatAttendanceStatus, string> = {
  present: 'El socio asistió personalmente.',
  present_substitute: 'El socio no asistió personalmente, pero envió a un representante en su lugar.',
  justified: 'El socio no asistió, pero presentó una justificación válida.',
  unjustified_absent: 'El socio no asistió, no envió sustituto ni presentó justificación.',
}

function attendanceLabel(status: string | null | undefined): string {
  switch (status) {
    case 'present':
      return 'Asistió'
    case 'present_substitute':
      return 'Sustituto'
    case 'justified':
      return 'Justificado'
    case 'unjustified_absent':
    case 'absent':
    case 'late':
      return 'Falta / Multa'
    default:
      return 'Sin registrar'
  }
}

function attendanceTone(status: string | null | undefined): 'green' | 'blue' | 'amber' | 'red' | 'gray' {
  switch (status) {
    case 'present':
      return 'green'
    case 'present_substitute':
      return 'blue'
    case 'justified':
      return 'amber'
    case 'unjustified_absent':
    case 'absent':
    case 'late':
      return 'red'
    default:
      return 'gray'
  }
}

function meetingEstadoLabel(estado: SecretariatMeetingEstado): string {
  if (estado === 'CERRADA') return 'Cerrada'
  if (estado === 'CANCELADA') return 'Cancelada'
  return 'Programada'
}

function meetingEstadoTone(estado: SecretariatMeetingEstado): 'blue' | 'green' | 'gray' {
  if (estado === 'CERRADA') return 'green'
  if (estado === 'CANCELADA') return 'gray'
  return 'blue'
}

function fineEstadoLabel(estado: SecretariatFineEstado): string {
  if (estado === 'PAGADA') return 'Pagada'
  if (estado === 'EXONERADA') return 'Exonerada'
  return 'Pendiente'
}

function fineEstadoTone(estado: SecretariatFineEstado): 'green' | 'amber' | 'gray' {
  if (estado === 'PAGADA') return 'green'
  if (estado === 'EXONERADA') return 'gray'
  return 'amber'
}

function printWindow() {
  window.print()
}

async function openStoredFile(fileId: string): Promise<void> {
  const blob = await secretariatApi.fetchFileBlob(fileId)
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}

function validateAttachment(file: File): string | null {
  const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']
  if (!allowed.includes(file.type.toLowerCase())) {
    return 'Solo se permiten archivos PDF o imágenes JPG/PNG.'
  }
  if (file.size <= 0) return 'El archivo está vacío.'
  if (file.size > 5 * 1024 * 1024) return 'El archivo no puede superar los 5 MB.'
  return null
}

export default function SecretariatPage() {
  const [tab, setTab] = useState('reuniones')
  const [attendanceMeetingId, setAttendanceMeetingId] = useState('')

  function takeAttendance(meetingId: string) {
    setAttendanceMeetingId(meetingId)
    setTab('asistencia')
  }

  return (
    <div>
      <PageHeader
        eyebrow="Secretaría"
        title="Secretaría de la Caja"
        description="Gestión de reuniones y asambleas, toma de asistencia de socios activos con sustituto o justificativo, control de multas generadas automáticamente y hoja de asistencia imprimible."
      />
      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />
      {tab === 'reuniones' ? <MeetingsTab onTakeAttendance={takeAttendance} /> : null}
      {tab === 'asistencia' ? (
        <AttendanceTab
          meetingId={attendanceMeetingId}
          onMeetingChange={setAttendanceMeetingId}
          onGoToFines={() => setTab('multas')}
        />
      ) : null}
      {tab === 'multas' ? <FinesTab /> : null}
      {tab === 'certificado' ? <CertificateTab /> : null}
    </div>
  )
}

// ============================================================================
// Reuniones
// ============================================================================

function MeetingsTab({ onTakeAttendance }: { onTakeAttendance: (meetingId: string) => void }) {
  const canManage = useAuthStore((state) => state.canAny(['meetings.create', 'governance.manage']))
  const meetings = useSecretariatMeetings()
  const configuration = useConfiguration()
  const closeMeeting = useCloseSecretariatMeeting()

  const [formOpen, setFormOpen] = useState(false)
  const [editingMeeting, setEditingMeeting] = useState<SecretariatMeeting | null>(null)
  const [sheetMeetingId, setSheetMeetingId] = useState<string | null>(null)
  const [closingMeeting, setClosingMeeting] = useState<SecretariatMeeting | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const sheet = useAttendanceSheet(sheetMeetingId)

  const configuredFine = configuration.data?.montoMultaInasistenciaReunion ?? '5.00'
  const list = meetings.data ?? []

  function openCreate() {
    setEditingMeeting(null)
    setFormOpen(true)
  }

  function openEdit(meeting: SecretariatMeeting) {
    setEditingMeeting(meeting)
    setFormOpen(true)
  }

  function confirmClose() {
    if (!closingMeeting) return
    closeMeeting.mutate(closingMeeting.id, {
      onSuccess: () => {
        setNotice({ tone: 'success', message: `La reunión "${closingMeeting.title}" fue cerrada.` })
        setClosingMeeting(null)
      },
    })
  }

  return (
    <div className="space-y-4">
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}
      {meetings.isError ? (
        <ErrorState message={getErrorMessage(meetings.error)} onRetry={() => void meetings.refetch()} />
      ) : null}
      {meetings.isPending ? <LoadingState label="Cargando reuniones y asambleas…" /> : null}

      {meetings.data ? (
        <Card>
          <CardHeader
            title="Reuniones y asambleas"
            description={`${list.length} reunión(es) registrada(s). Las nuevas reuniones se crean en estado Programada y convocan a todos los socios activos.`}
            icon={<CalendarDays size={16} />}
            actions={
              canManage ? (
                <Button icon={<Plus size={15} />} onClick={openCreate}>
                  Nueva reunión
                </Button>
              ) : undefined
            }
          />

          {list.length === 0 ? (
            <EmptyState
              title="Aún no hay reuniones"
              description="Crea la primera reunión o asamblea para cargar automáticamente el listado de socios activos y tomar asistencia."
              icon={<CalendarDays size={18} />}
              action={
                canManage ? (
                  <Button size="sm" icon={<Plus size={14} />} onClick={openCreate}>
                    Crear reunión
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {list.map((meeting) => (
                <article key={meeting.id} className="p-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-semibold text-[var(--foreground)]">{meeting.title}</h3>
                        <Badge tone={meeting.tipo === 'EXTRAORDINARIA' ? 'violet' : 'blue'}>
                          {meeting.tipoLabel}
                        </Badge>
                        <Badge tone={meetingEstadoTone(meeting.estado)}>
                          {meetingEstadoLabel(meeting.estado)}
                        </Badge>
                        {meeting.hasCustomFineAmount ? <Badge tone="amber">Multa especial</Badge> : null}
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--muted-foreground)]">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={13} /> {dateOnly(meeting.fecha)} · {meeting.hora}
                        </span>
                        {meeting.location ? <span>{meeting.location}</span> : null}
                        <span>
                          Multa aplicable:{' '}
                          <strong className="text-[var(--foreground)]">{money(meeting.fineAmount)}</strong>
                        </span>
                      </p>
                      {meeting.description ? (
                        <p className="mt-1.5 max-w-3xl text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                          {meeting.description}
                        </p>
                      ) : null}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone="green">Asistió {number(meeting.attendanceSummary.present)}</Badge>
                        <Badge tone="blue">Sustituto {number(meeting.attendanceSummary.substitute)}</Badge>
                        <Badge tone="amber">Justificado {number(meeting.attendanceSummary.justified)}</Badge>
                        <Badge tone="red">Falta / Multa {number(meeting.attendanceSummary.unjustified)}</Badge>
                        <span className="text-[11px] text-[var(--muted-foreground)]">
                          · {number(meeting.attendanceCount)} registro(s)
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Printer size={14} />}
                        onClick={() => setSheetMeetingId(meeting.id)}
                      >
                        Imprimir hoja de asistencia
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Users size={14} />}
                        onClick={() => onTakeAttendance(meeting.id)}
                      >
                        Tomar asistencia
                      </Button>
                      {canManage && meeting.estado !== 'CERRADA' && meeting.estado !== 'CANCELADA' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Pencil size={14} />}
                          onClick={() => openEdit(meeting)}
                        >
                          Editar
                        </Button>
                      ) : null}
                      {canManage && meeting.estado === 'PROGRAMADA' ? (
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={<Lock size={14} />}
                          onClick={() => setClosingMeeting(meeting)}
                        >
                          Cerrar reunión
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {formOpen ? (
        <MeetingFormModal
          meeting={editingMeeting}
          configuredFineAmount={configuredFine}
          onClose={() => setFormOpen(false)}
          onSaved={(message) => {
            setFormOpen(false)
            setNotice({ tone: 'success', message })
          }}
        />
      ) : null}

      {closingMeeting ? (
        <Modal
          open
          onClose={() => setClosingMeeting(null)}
          title="Cerrar reunión"
          description="La reunión pasará a estado Cerrada y ya no podrá editarse. La asistencia y las multas registradas se conservan."
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setClosingMeeting(null)} disabled={closeMeeting.isPending}>
                Cancelar
              </Button>
              <Button icon={<Lock size={15} />} loading={closeMeeting.isPending} onClick={confirmClose}>
                Cerrar reunión
              </Button>
            </>
          }
        >
          <div className="space-y-3 text-[12.5px] text-[var(--muted-foreground)]">
            <p>
              ¿Confirmas cerrar <strong className="text-[var(--foreground)]">{closingMeeting.title}</strong> del{' '}
              {dateOnly(closingMeeting.fecha)} a las {closingMeeting.hora}?
            </p>
            {closeMeeting.isError ? <Alert tone="error">{getErrorMessage(closeMeeting.error)}</Alert> : null}
          </div>
        </Modal>
      ) : null}

      {sheetMeetingId ? (
        <Modal
          open
          printable
          onClose={() => setSheetMeetingId(null)}
          title="Hoja de Asistencia"
          description="Vista limpia lista para imprimir o guardar como PDF."
          size="xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSheetMeetingId(null)}>
                Cerrar
              </Button>
              <Button icon={<Printer size={15} />} disabled={!sheet.data} onClick={printWindow}>
                Imprimir / Guardar PDF
              </Button>
            </>
          }
        >
          {sheet.isPending ? <LoadingState label="Generando hoja de asistencia…" /> : null}
          {sheet.isError ? <Alert tone="error">{getErrorMessage(sheet.error)}</Alert> : null}
          {sheet.data ? <AttendanceSheetDocument sheet={sheet.data} /> : null}
        </Modal>
      ) : null}
    </div>
  )
}

function MeetingFormModal({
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
  const [titulo, setTitulo] = useState(meeting?.title ?? '')
  const [fecha, setFecha] = useState(meeting?.fecha ?? '')
  const [hora, setHora] = useState(meeting?.hora ?? '09:00')
  const [tipo, setTipo] = useState<SecretariatMeetingType>(meeting?.tipo ?? 'ORDINARIA')
  const [montoMulta, setMontoMulta] = useState(meeting?.fineAmount ?? configuredFineAmount)
  const [lugar, setLugar] = useState(meeting?.location ?? '')
  const [descripcion, setDescripcion] = useState(meeting?.description ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const create = useCreateSecretariatMeeting()
  const update = useUpdateSecretariatMeeting()
  const saving = create.isPending || update.isPending

  function submit() {
    const next: Record<string, string> = {}
    if (titulo.trim().length < 3) next.titulo = 'Ingresa el título o motivo de la reunión.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) next.fecha = 'Selecciona la fecha de la reunión.'
    if (!/^\d{2}:\d{2}$/.test(hora)) next.hora = 'Selecciona la hora de la reunión.'
    const amount = Number(montoMulta)
    if (montoMulta.trim() === '' || !Number.isFinite(amount) || amount < 0) {
      next.montoMulta = 'Ingresa un monto válido (0 o mayor).'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const payload = {
      titulo: titulo.trim(),
      fecha,
      hora,
      tipo,
      montoMulta: amount.toFixed(2),
      lugar: lugar.trim() || null,
      descripcion: descripcion.trim() || null,
    }

    if (meeting) {
      update.mutate(
        { meetingId: meeting.id, input: payload },
        { onSuccess: () => onSaved('Reunión actualizada correctamente.') },
      )
    } else {
      create.mutate(payload, {
        onSuccess: () => onSaved('Reunión creada en estado Programada. Ya puedes tomar asistencia.'),
      })
    }
  }

  const mutationError = create.error ?? update.error

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Editar reunión' : 'Nueva reunión'}
      description={
        isEdit
          ? 'Puedes ajustar la fecha, hora, tipo y la multa aplicable mientras la reunión no esté cerrada.'
          : 'La reunión se crea en estado Programada y convoca automáticamente a todos los socios activos.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button icon={<Save size={15} />} loading={saving} onClick={submit}>
            {isEdit ? 'Guardar cambios' : 'Crear reunión'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutationError ? <Alert tone="error">{getErrorMessage(mutationError)}</Alert> : null}

        <Field
          label="Título o motivo de la reunión"
          required
          error={errors.titulo}
          hint="Ej. Asamblea General Ordinaria, Reunión Mensual de Socios."
        >
          <Input
            value={titulo}
            onChange={(event) => setTitulo(event.target.value)}
            placeholder="Asamblea General Ordinaria…"
            maxLength={180}
          />
        </Field>

        <FormGrid cols={3}>
          <Field label="Fecha" required error={errors.fecha}>
            <Input type="date" value={fecha} onChange={(event) => setFecha(event.target.value)} />
          </Field>
          <Field label="Hora" required error={errors.hora}>
            <Input type="time" value={hora} onChange={(event) => setHora(event.target.value)} />
          </Field>
          <Field label="Tipo" required>
            <Select value={tipo} onChange={(event) => setTipo(event.target.value as SecretariatMeetingType)}>
              <option value="ORDINARIA">Ordinaria</option>
              <option value="EXTRAORDINARIA">Extraordinaria</option>
            </Select>
          </Field>
        </FormGrid>

        <FormGrid cols={2}>
          <Field
            label="Monto de multa aplicable (USD)"
            required
            error={errors.montoMulta}
            hint={`Precargado desde Configuración -> Parámetros de la Caja (${money(configuredFineAmount)}). Editable si la reunión tiene una multa especial.`}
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
          <Field label="Lugar (opcional)">
            <Input
              value={lugar}
              onChange={(event) => setLugar(event.target.value)}
              placeholder="Salón Comunal, plataforma virtual…"
              maxLength={250}
            />
          </Field>
        </FormGrid>

        <Field label="Descripción o motivo ampliado (opcional)">
          <Textarea
            rows={3}
            value={descripcion}
            onChange={(event) => setDescripcion(event.target.value)}
            placeholder="Detalle del orden del día o motivo de la convocatoria…"
            maxLength={2000}
          />
        </Field>

        {isEdit && meeting ? (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[#f8faf9] px-3 py-2 text-[11.5px] text-[var(--muted-foreground)]">
            <Info size={14} />
            Estado actual: <Badge tone={meetingEstadoTone(meeting.estado)}>{meetingEstadoLabel(meeting.estado)}</Badge>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

// ============================================================================
// Hoja de asistencia imprimible
// ============================================================================

function AttendanceSheetDocument({ sheet }: { sheet: SecretariatAttendanceSheet }) {
  const summary = useMemo(() => {
    let present = 0
    let substitute = 0
    let justified = 0
    let unjustified = 0
    let pendingFines = 0
    let pendingFineAmount = 0
    for (const member of sheet.members) {
      const status = member.attendance?.status
      if (status === 'present') present += 1
      else if (status === 'present_substitute') substitute += 1
      else if (status === 'justified') justified += 1
      else if (status === 'unjustified_absent' || status === 'absent' || status === 'late') unjustified += 1
      const fineStatus = member.attendance?.fineStatus
      if (member.attendance?.fineId && fineStatus && !['paid', 'waived', 'cancelled'].includes(fineStatus)) {
        pendingFines += 1
        pendingFineAmount += Number(member.attendance.fineAmount ?? 0)
      }
    }
    return { present, substitute, justified, unjustified, pendingFines, pendingFineAmount }
  }, [sheet.members])

  return (
    <article className="mx-auto max-w-5xl bg-white p-6 text-[#1e2b24]">
      <div className="border-b-2 border-[#387948] pb-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#387948]">
          {sheet.association.displayName}
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold uppercase tracking-tight">Hoja de Asistencia</h3>
            <p className="mt-0.5 text-[12.5px] font-semibold">{sheet.meeting.title}</p>
          </div>
          <div className="text-right text-[10.5px] text-[#53655c]">
            <p>
              {sheet.meeting.tipoLabel} · {dateOnly(sheet.meeting.fecha)} · {sheet.meeting.hora}
            </p>
            <p>{sheet.meeting.location ?? 'Lugar por definir'}</p>
            <p>Multa aplicable: {money(sheet.meeting.fineAmount)}</p>
          </div>
        </div>
      </div>

      <table className="mt-4 w-full border-collapse text-left text-[10.5px]">
        <thead>
          <tr className="bg-[#f1f5f2] text-[9px] uppercase tracking-wide text-[#53655c]">
            <th className="w-8 border border-[#cfdcd4] px-2 py-2 text-center">#</th>
            <th className="w-16 border border-[#cfdcd4] px-2 py-2">Código</th>
            <th className="border border-[#cfdcd4] px-2 py-2">Apellidos y nombres</th>
            <th className="w-28 border border-[#cfdcd4] px-2 py-2">Identificación</th>
            <th className="w-32 border border-[#cfdcd4] px-2 py-2 text-center">Firma (asistencia)</th>
            <th className="w-44 border border-[#cfdcd4] px-2 py-2">Sustituto (nombre y firma)</th>
            <th className="w-44 border border-[#cfdcd4] px-2 py-2">Observaciones</th>
          </tr>
        </thead>
        <tbody>
          {sheet.members.map((member, index) => {
            const attendance = member.attendance
            const status = attendance?.status
            let observation = ''
            if (status === 'present') observation = 'Asistió'
            else if (status === 'present_substitute' && attendance?.substituteMember) {
              observation = `Sustituto: ${attendance.substituteMember.memberCode ?? ''} ${attendance.substituteMember.name}`.trim()
            } else if (status === 'justified') {
              observation = `Justificado: ${attendance?.justificationText ?? ''}`.trim()
            } else if (status === 'unjustified_absent' || status === 'absent' || status === 'late') {
              observation = attendance?.fineAmount
                ? `Falta injustificada · Multa ${money(attendance.fineAmount)}`
                : 'Falta injustificada'
            }

            return (
              <tr key={member.id} className="break-inside-avoid">
                <td className="border border-[#cfdcd4] px-2 py-2 text-center">{index + 1}</td>
                <td className="border border-[#cfdcd4] px-2 py-2 font-mono">{member.memberCode}</td>
                <td className="border border-[#cfdcd4] px-2 py-2 font-medium">{member.name}</td>
                <td className="border border-[#cfdcd4] px-2 py-2">
                  {member.identityNumber ?? member.identityLast4 ?? '—'}
                </td>
                <td className="h-10 border border-[#cfdcd4] px-2 py-2" />
                <td className="h-10 border border-[#cfdcd4] px-2 py-2">
                  {attendance?.substituteMember
                    ? `${attendance.substituteMember.memberCode ?? ''} ${attendance.substituteMember.name}`.trim()
                    : ''}
                </td>
                <td className="h-10 border border-[#cfdcd4] px-2 py-2 text-[9.5px] leading-snug text-[#3f5047]">
                  {observation}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="mt-5 break-inside-avoid rounded-lg border border-[#cfdcd4] bg-[#f8fbf9] p-3">
        <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#53655c]">Resumen final</p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-[10.5px] sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded border border-[#dbe6e0] bg-white px-2.5 py-2">
            <p className="text-[#68746d]">Socios activos</p>
            <p className="mt-0.5 text-[13px] font-bold tabular-nums">{number(sheet.members.length)}</p>
          </div>
          <div className="rounded border border-[#dbe6e0] bg-white px-2.5 py-2">
            <p className="text-[#68746d]">Asistió</p>
            <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[#1b6b4a]">{number(summary.present)}</p>
          </div>
          <div className="rounded border border-[#dbe6e0] bg-white px-2.5 py-2">
            <p className="text-[#68746d]">Sustituto</p>
            <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[#37628e]">{number(summary.substitute)}</p>
          </div>
          <div className="rounded border border-[#dbe6e0] bg-white px-2.5 py-2">
            <p className="text-[#68746d]">Justificado</p>
            <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[#95621c]">{number(summary.justified)}</p>
          </div>
          <div className="rounded border border-[#dbe6e0] bg-white px-2.5 py-2">
            <p className="text-[#68746d]">Falta injustificada</p>
            <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[#a8403c]">{number(summary.unjustified)}</p>
          </div>
          <div className="rounded border border-[#dbe6e0] bg-white px-2.5 py-2">
            <p className="text-[#68746d]">Multas pendientes</p>
            <p className="mt-0.5 text-[13px] font-bold tabular-nums">
              {number(summary.pendingFines)} · {money(summary.pendingFineAmount.toFixed(2))}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-10 text-center text-[10.5px]">
        <div className="border-t border-[#1e2b24] pt-2 font-semibold">Secretario/a de la Caja de Ahorro</div>
        <div className="border-t border-[#1e2b24] pt-2 font-semibold">Presidente/a de la Caja de Ahorro</div>
      </div>
      <p className="mt-4 text-[9px] text-[#68746d]">
        Generado el {dateTime(sheet.generatedAt)} · {sheet.members.length} socios activos · Documento listo para
        imprimir o guardar como PDF.
      </p>
    </article>
  )
}

// ============================================================================
// Toma de asistencia
// ============================================================================

type AttendanceDraft = {
  status: SecretariatAttendanceStatus
  substituteMemberId: string
  justificationText: string
  justificationFileId: string
  justificationFileName: string
}

const EMPTY_DRAFT: AttendanceDraft = {
  status: 'present',
  substituteMemberId: '',
  justificationText: '',
  justificationFileId: '',
  justificationFileName: '',
}

function initialDraft(member: SecretariatMemberAttendance): AttendanceDraft {
  const attendance = member.attendance
  if (!attendance) return { ...EMPTY_DRAFT }
  const status = (
    ['present', 'present_substitute', 'justified', 'unjustified_absent'].includes(attendance.status)
      ? attendance.status
      : 'present'
  ) as SecretariatAttendanceStatus
  return {
    status,
    substituteMemberId: attendance.substituteMemberId ?? '',
    justificationText: attendance.justificationText ?? '',
    justificationFileId: attendance.justificationFile?.id ?? '',
    justificationFileName: attendance.justificationFile?.fileName ?? '',
  }
}

const ATTENDANCE_OPTIONS: Array<{
  value: SecretariatAttendanceStatus
  label: string
  icon: typeof CheckCircle2
  activeClass: string
}> = [
  {
    value: 'present',
    label: 'Asistió',
    icon: CheckCircle2,
    activeClass: 'border-[#cfe6da] bg-[#e8f3ec] text-[#1b6b4a]',
  },
  {
    value: 'present_substitute',
    label: 'Sustituto',
    icon: UserCheck,
    activeClass: 'border-[#d4e2f0] bg-[#eaf1f8] text-[#37628e]',
  },
  {
    value: 'justified',
    label: 'Justificado',
    icon: FileSignature,
    activeClass: 'border-[#eeddbe] bg-[#fbf3e5] text-[#95621c]',
  },
  {
    value: 'unjustified_absent',
    label: 'Falta / Multa',
    icon: XCircle,
    activeClass: 'border-[#f0d2d1] bg-[#fbeceb] text-[#a8403c]',
  },
]

function AttendanceTab({
  meetingId,
  onMeetingChange,
  onGoToFines,
}: {
  meetingId: string
  onMeetingChange: (meetingId: string) => void
  onGoToFines: () => void
}) {
  const canRecord = useAuthStore((state) => state.can('attendance.record'))
  const meetings = useSecretariatMeetings()
  const attendance = useSecretariatAttendance(meetingId || null)
  const save = useSaveSecretariatAttendance(meetingId || 'none')
  const upload = useUploadSecretariatFile()

  const [drafts, setDrafts] = useState<Record<string, AttendanceDraft>>({})
  const [clientError, setClientError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const [fileError, setFileError] = useState('')
  const [uploadingMemberId, setUploadingMemberId] = useState('')

  useEffect(() => {
    if (!attendance.data) {
      setDrafts({})
      return
    }
    const next: Record<string, AttendanceDraft> = {}
    for (const member of attendance.data.members) next[member.id] = initialDraft(member)
    setDrafts(next)
    setClientError('')
  }, [attendance.data])

  const members = attendance.data?.members ?? []
  const meeting = attendance.data?.meeting ?? null
  const fineAmount = meeting?.fineAmount ?? '5.00'

  function updateDraft(memberId: string, patch: Partial<AttendanceDraft>) {
    setDrafts((current) => ({
      ...current,
      [memberId]: { ...(current[memberId] ?? EMPTY_DRAFT), ...patch },
    }))
  }

  async function handleJustificationFile(memberId: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setFileError('')
    const validation = validateAttachment(file)
    if (validation) {
      setFileError(validation)
      return
    }
    setUploadingMemberId(memberId)
    try {
      const response = await upload.mutateAsync(file)
      updateDraft(memberId, {
        justificationFileId: response.data.id,
        justificationFileName: response.data.fileName,
      })
    } catch (error) {
      setFileError(getErrorMessage(error))
    } finally {
      setUploadingMemberId('')
    }
  }

  async function handleOpenFile(fileId: string) {
    setFileError('')
    try {
      await openStoredFile(fileId)
    } catch (error) {
      setFileError(getErrorMessage(error))
    }
  }

  async function submit() {
    if (!meetingId) return
    setClientError('')
    setSavedMessage('')
    const records: SecretariatAttendanceRecordInput[] = []

    for (const member of members) {
      const draft = drafts[member.id] ?? EMPTY_DRAFT
      if (draft.status === 'present_substitute') {
        if (!draft.substituteMemberId) {
          setClientError(`Selecciona el socio sustituto para ${member.name}.`)
          return
        }
        if (draft.substituteMemberId === member.id) {
          setClientError(`El sustituto de ${member.name} debe ser un socio distinto.`)
          return
        }
      }
      if (draft.status === 'justified' && draft.justificationText.trim().length < 3) {
        setClientError(`Registra el motivo u observación del justificativo para ${member.name}.`)
        return
      }
      records.push({
        memberId: member.id,
        status: draft.status,
        substituteMemberId: draft.status === 'present_substitute' ? draft.substituteMemberId : null,
        justificationText: draft.status === 'justified' ? draft.justificationText.trim() : null,
        justificationFileId: draft.status === 'justified' ? draft.justificationFileId || null : null,
      })
    }

    const unjustifiedCount = records.filter((record) => record.status === 'unjustified_absent').length
    try {
      await save.mutateAsync(records)
      setSavedMessage(
        unjustifiedCount > 0
          ? `Asistencia guardada. Se generaron o actualizaron ${unjustifiedCount} multa(s) pendiente(s) por ${money(fineAmount)} cada una.`
          : 'Asistencia guardada correctamente.',
      )
    } catch {
      // El error se muestra desde save.error.
    }
  }

  const summary = useMemo(() => {
    const values = members.map((member) => drafts[member.id] ?? EMPTY_DRAFT)
    return {
      total: members.length,
      present: values.filter((item) => item.status === 'present').length,
      substitute: values.filter((item) => item.status === 'present_substitute').length,
      justified: values.filter((item) => item.status === 'justified').length,
      unjustified: values.filter((item) => item.status === 'unjustified_absent').length,
    }
  }, [drafts, members])

  const registeredCount = members.filter((member) => Boolean(member.attendance)).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-white p-3">
        <Select
          className="h-10 w-full sm:w-auto sm:min-w-80"
          value={meetingId}
          onChange={(event) => onMeetingChange(event.target.value)}
          aria-label="Seleccionar reunión"
        >
          <option value="">Selecciona una reunión para registrar asistencia…</option>
          {(meetings.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} · {dateOnly(item.fecha)} · {meetingEstadoLabel(item.estado)}
            </option>
          ))}
        </Select>
        {meetingId && meeting && canRecord ? (
          <Button icon={<Save size={15} />} loading={save.isPending} onClick={submit}>
            Guardar asistencia
          </Button>
        ) : null}
        {meetingId && savedMessage ? (
          <Button variant="secondary" size="sm" icon={<ReceiptText size={14} />} onClick={onGoToFines}>
            Ir a Multas
          </Button>
        ) : null}
      </div>

      {!canRecord ? (
        <Alert tone="info" title="Modo solo lectura">
          Tu perfil puede consultar la asistencia, pero el registro requiere el permiso de Secretaría
          (`attendance.record`).
        </Alert>
      ) : null}
      {meetings.isError ? <Alert tone="error">{getErrorMessage(meetings.error)}</Alert> : null}
      {attendance.isError ? <Alert tone="error">{getErrorMessage(attendance.error)}</Alert> : null}
      {clientError ? <Alert tone="error">{clientError}</Alert> : null}
      {fileError ? <Alert tone="error">{fileError}</Alert> : null}
      {save.isError ? <Alert tone="error">{getErrorMessage(save.error)}</Alert> : null}
      {savedMessage ? <Alert tone="success">{savedMessage}</Alert> : null}

      {!meetingId ? (
        <EmptyState
          title="Selecciona una reunión"
          description="Al abrir una reunión se cargan automáticamente todos los socios activos para registrar su estado de asistencia."
          icon={<Users size={18} />}
        />
      ) : null}
      {meetingId && attendance.isPending ? <LoadingState label="Cargando padrón activo y asistencia…" /> : null}

      {meetingId && attendance.data && meeting ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Socios activos" value={number(summary.total)} icon={<Users size={15} />} hint={`${registeredCount} con asistencia guardada`} />
            <StatCard label="Asistió" value={number(summary.present)} tone="green" icon={<CheckCircle2 size={15} />} />
            <StatCard label="Sustituto" value={number(summary.substitute)} tone="blue" icon={<UserCheck size={15} />} />
            <StatCard label="Justificado" value={number(summary.justified)} tone="amber" icon={<FileSignature size={15} />} />
            <StatCard
              label="Falta / Multa"
              value={number(summary.unjustified)}
              tone="red"
              icon={<XCircle size={15} />}
              hint={`Multa ${money(fineAmount)} c/u`}
            />
          </div>

          <Alert tone="warning" title="Reglas de multa">
            <ul className="list-disc space-y-1 pl-4">
              <li><strong>Asistió:</strong> el socio asistió personalmente. No genera multa.</li>
              <li><strong>Sustituto:</strong> exige seleccionar otro socio activo de la institución. No genera multa.</li>
              <li><strong>Justificado:</strong> exige motivo u observación y permite adjuntar comprobante PDF o imagen. No genera multa.</li>
              <li>
                <strong>Falta / Multa:</strong> genera automáticamente una multa <strong>pendiente</strong> por{' '}
                {money(fineAmount)}
                {meeting.hasCustomFineAmount ? ' (multa especial de esta reunión)' : ' (valor de Parámetros de la Caja)'}.
              </li>
            </ul>
          </Alert>

          <Card>
            <CardHeader
              title={meeting.title}
              description={`${meeting.tipoLabel} · ${dateOnly(meeting.fecha)} · ${meeting.hora} · ${meeting.location ?? 'Lugar por definir'} · ${members.length} socios activos`}
              icon={<Users size={16} />}
              actions={
                <Badge tone={meetingEstadoTone(meeting.estado)}>{meetingEstadoLabel(meeting.estado)}</Badge>
              }
            />
            <div className="divide-y divide-[var(--border)]">
              {members.map((member) => {
                const draft = drafts[member.id] ?? initialDraft(member)
                const substitutes = members.filter((candidate) => candidate.id !== member.id)
                const isUploading = uploadingMemberId === member.id
                return (
                  <div key={member.id} className="space-y-3 px-4 py-3.5 sm:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--foreground)]">{member.name}</p>
                        <p className="text-[11px] text-[var(--muted-foreground)]">
                          {member.memberCode}
                          {member.identityNumber ? ` · ${member.identityNumber}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {member.attendance ? (
                          <>
                            <Badge tone={attendanceTone(member.attendance.status)}>
                              Guardado: {attendanceLabel(member.attendance.status)}
                            </Badge>
                            {member.attendance.fineId ? (
                              <Badge tone="red">
                                Multa {money(member.attendance.fineAmount)} ·{' '}
                                {statusLabel(member.attendance.fineStatus)}
                              </Badge>
                            ) : null}
                            {member.attendance.justificationFile ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<Eye size={13} />}
                                onClick={() => void handleOpenFile(member.attendance!.justificationFile!.id)}
                              >
                                Ver adjunto
                              </Button>
                            ) : null}
                          </>
                        ) : (
                          <Badge tone="gray">Sin registrar</Badge>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label={`Estado de asistencia de ${member.name}`}>
                      {ATTENDANCE_OPTIONS.map((option) => {
                        const active = draft.status === option.value
                        const Icon = option.icon
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={active}
                            title={ATTENDANCE_DESCRIPTIONS[option.value]}
                            onClick={() => updateDraft(member.id, { status: option.value })}
                            className={cn(
                              'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11.5px] font-semibold transition',
                              active
                                ? option.activeClass
                                : 'border-[var(--border)] bg-white text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
                            )}
                          >
                            <Icon size={14} />
                            {option.label}
                          </button>
                        )
                      })}
                    </div>

                    {draft.status === 'present_substitute' ? (
                      <Field
                        label="Socio activo sustituto"
                        required
                        hint="Debe ser otro socio activo de la institución, distinto al socio ausente."
                      >
                        <Select
                          value={draft.substituteMemberId}
                          onChange={(event) => updateDraft(member.id, { substituteMemberId: event.target.value })}
                          aria-label={`Socio sustituto de ${member.name}`}
                        >
                          <option value="">Selecciona el socio sustituto…</option>
                          {substitutes.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                              {candidate.memberCode} · {candidate.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    ) : null}

                    {draft.status === 'justified' ? (
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,260px)]">
                        <Field label="Motivo u observación de la justificación" required>
                          <Textarea
                            rows={2}
                            value={draft.justificationText}
                            onChange={(event) =>
                              updateDraft(member.id, { justificationText: event.target.value })
                            }
                            placeholder="Motivo y respaldo de la inasistencia justificada…"
                          />
                        </Field>
                        <div className="space-y-1.5">
                          <p className="block text-[12px] font-semibold leading-5 text-[#33463c]">
                            Comprobante de respaldo (opcional)
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              className={cn(
                                'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--foreground)] transition hover:bg-[var(--muted)]',
                                (isUploading || !canRecord) && 'pointer-events-none opacity-50',
                              )}
                            >
                              {isUploading ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Upload size={14} />
                              )}
                              {isUploading
                                ? 'Subiendo…'
                                : draft.justificationFileId
                                  ? 'Cambiar archivo'
                                  : 'Adjuntar archivo'}
                              <input
                                type="file"
                                className="sr-only"
                                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                disabled={isUploading || !canRecord}
                                onChange={(event) => void handleJustificationFile(member.id, event)}
                              />
                            </label>
                            {draft.justificationFileId ? (
                              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#eaf1f8] px-2.5 py-1 text-[11px] font-semibold text-[#37628e]">
                                <Paperclip size={12} />
                                <span className="truncate">{draft.justificationFileName || 'archivo'}</span>
                                <button
                                  type="button"
                                  className="ml-0.5 rounded-full p-0.5 hover:bg-white/70"
                                  aria-label="Quitar archivo"
                                  onClick={() =>
                                    updateDraft(member.id, { justificationFileId: '', justificationFileName: '' })
                                  }
                                >
                                  <X size={12} />
                                </button>
                              </span>
                            ) : (
                              <span className="text-[11px] text-[var(--muted-foreground)]">PDF, JPG o PNG (máx. 5 MB)</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {draft.status === 'unjustified_absent' ? (
                      <p className="rounded-lg border border-[#f0d2d1] bg-[#fbeceb] px-3 py-2 text-[11.5px] font-medium text-[#a8403c]">
                        Al guardar se generará automáticamente una multa pendiente por{' '}
                        <strong>{money(fineAmount)}</strong> vinculada a {member.name} y a esta reunión.
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  )
}

// ============================================================================
// Multas
// ============================================================================

function FinesTab() {
  const canPay = useAuthStore((state) => state.canAny(['fines.collect', 'fines.review', 'governance.manage']))
  const canExonerate = useAuthStore((state) =>
    state.canAny(['fines.approve', 'fines.review', 'governance.manage', 'attendance.record']),
  )
  const members = useSecretariatMembers()
  const meetings = useSecretariatMeetings()

  const [memberId, setMemberId] = useState('')
  const [meetingId, setMeetingId] = useState('')
  const [estado, setEstado] = useState<'TODAS' | SecretariatFineEstado>('TODAS')
  const [payingFine, setPayingFine] = useState<SecretariatFine | null>(null)
  const [exoneratingFine, setExoneratingFine] = useState<SecretariatFine | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [fileError, setFileError] = useState('')

  const filters = useMemo(
    () => ({
      memberId: memberId || undefined,
      meetingId: meetingId || undefined,
      estado,
    }),
    [memberId, meetingId, estado],
  )
  const fines = useSecretariatFines(filters)
  const list = fines.data ?? []

  const stats = useMemo(() => {
    const pending = list.filter((fine) => fine.estado === 'PENDIENTE')
    const paid = list.filter((fine) => fine.estado === 'PAGADA')
    const exonerated = list.filter((fine) => fine.estado === 'EXONERADA')
    const pendingTotal = pending.reduce((sum, fine) => sum + Number(fine.saldoPendiente || 0), 0)
    return {
      pendingCount: pending.length,
      pendingTotal: pendingTotal.toFixed(2),
      paidCount: paid.length,
      exoneratedCount: exonerated.length,
    }
  }, [list])

  const hasFilters = Boolean(memberId || meetingId || estado !== 'TODAS')

  async function handleOpenFile(fileId: string) {
    setFileError('')
    try {
      await openStoredFile(fileId)
    } catch (error) {
      setFileError(getErrorMessage(error))
    }
  }

  return (
    <div className="space-y-4">
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}
      {fileError ? <Alert tone="error">{fileError}</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Multas listadas" value={number(list.length)} icon={<Scale size={15} />} />
        <StatCard
          label="Pendientes de pago"
          value={number(stats.pendingCount)}
          tone="amber"
          icon={<Banknote size={15} />}
          hint={`Por cobrar: ${money(stats.pendingTotal)}`}
        />
        <StatCard label="Pagadas" value={number(stats.paidCount)} tone="green" icon={<CheckCircle2 size={15} />} />
        <StatCard
          label="Exoneradas"
          value={number(stats.exoneratedCount)}
          tone="violet"
          icon={<FileSignature size={15} />}
        />
      </div>

      <Card>
        <CardHeader
          title="Filtros de multas"
          description="Filtra el historial por socio, reunión y estado."
          icon={<Info size={16} />}
          actions={
            hasFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMemberId('')
                  setMeetingId('')
                  setEstado('TODAS')
                }}
              >
                Limpiar filtros
              </Button>
            ) : undefined
          }
        />
        <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Socio">
            <Select value={memberId} onChange={(event) => setMemberId(event.target.value)} aria-label="Filtrar por socio">
              <option value="">Todos los socios</option>
              {(members.data ?? []).map((member) => (
                <option key={member.id} value={member.id}>
                  {member.memberCode} · {member.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reunión">
            <Select value={meetingId} onChange={(event) => setMeetingId(event.target.value)} aria-label="Filtrar por reunión">
              <option value="">Todas las reuniones</option>
              {(meetings.data ?? []).map((meeting) => (
                <option key={meeting.id} value={meeting.id}>
                  {meeting.title} · {dateOnly(meeting.fecha)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado">
            <Select
              value={estado}
              onChange={(event) => setEstado(event.target.value as 'TODAS' | SecretariatFineEstado)}
              aria-label="Filtrar por estado"
            >
              <option value="TODAS">Todos los estados</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="PAGADA">Pagada</option>
              <option value="EXONERADA">Exonerada</option>
            </Select>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Historial de multas"
          description={`${list.length} multa(s) según los filtros seleccionados.`}
          icon={<Scale size={16} />}
        />
        {fines.isPending ? <LoadingState label="Cargando multas…" /> : null}
        {fines.isError ? (
          <ErrorState message={getErrorMessage(fines.error)} onRetry={() => void fines.refetch()} />
        ) : null}
        {!fines.isPending && !fines.isError && list.length === 0 ? (
          <EmptyState
            title="Sin multas para mostrar"
            description="Las multas se generan automáticamente al registrar una Falta injustificada en la toma de asistencia. Ajusta los filtros si buscas una multa existente."
            icon={<Scale size={18} />}
          />
        ) : null}
        {list.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[#f8faf9] text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">
                  <th className="px-4 py-2.5 font-bold">Socio</th>
                  <th className="px-4 py-2.5 font-bold">Reunión</th>
                  <th className="px-4 py-2.5 font-bold">Monto</th>
                  <th className="px-4 py-2.5 font-bold">Estado</th>
                  <th className="px-4 py-2.5 font-bold">Pago / Resolución</th>
                  <th className="px-4 py-2.5 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {list.map((fine) => (
                  <tr key={fine.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--foreground)]">{fine.memberName}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">{fine.memberCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--foreground)]">{fine.meetingTitle}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        {fine.meetingDate ? dateOnly(fine.meetingDate) : '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold tabular-nums text-[var(--foreground)]">{money(fine.monto)}</p>
                      {Number(fine.montoPagado) > 0 && fine.estado === 'PENDIENTE' ? (
                        <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                          Pagado {money(fine.montoPagado)} · Saldo {money(fine.saldoPendiente)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={fineEstadoTone(fine.estado)}>{fineEstadoLabel(fine.estado)}</Badge>
                    </td>
                    <td className="max-w-[300px] px-4 py-3 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                      {fine.estado === 'PAGADA' ? (
                        <div className="space-y-1">
                          <p>
                            <strong className="text-[var(--foreground)]">Pagada</strong>
                            {fine.fechaPago ? ` · ${dateOnly(fine.fechaPago)}` : ''}
                            {fine.metodoPago ? ` · ${statusLabel(fine.metodoPago)}` : ''}
                          </p>
                          {fine.numeroRecibo ? <p>Recibo: {fine.numeroRecibo}</p> : null}
                          {fine.comprobante ? <p>Comprobante: {fine.comprobante}</p> : null}
                          {fine.comprobanteArchivo ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<Eye size={13} />}
                              onClick={() => void handleOpenFile(fine.comprobanteArchivo!.id)}
                            >
                              Ver comprobante
                            </Button>
                          ) : null}
                        </div>
                      ) : fine.estado === 'EXONERADA' ? (
                        <div className="space-y-1">
                          <p>
                            <strong className="text-[var(--foreground)]">Exonerada</strong> · asistencia justificada
                          </p>
                          {fine.motivoExoneracion ? <p>Motivo: {fine.motivoExoneracion}</p> : null}
                          {fine.archivoJustificacion ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<Eye size={13} />}
                              onClick={() => void handleOpenFile(fine.archivoJustificacion!.id)}
                            >
                              Ver justificativo
                            </Button>
                          ) : null}
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p>
                            Generada {fine.fechaGeneracion ? dateOnly(fine.fechaGeneracion) : ''} · Asistencia:{' '}
                            {attendanceLabel(fine.asistenciaEstado)}
                          </p>
                          <p className="line-clamp-2">{fine.concepto}</p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        {fine.estado === 'PENDIENTE' && canPay ? (
                          <Button
                            size="sm"
                            icon={<Banknote size={14} />}
                            onClick={() => {
                              setNotice(null)
                              setPayingFine(fine)
                            }}
                          >
                            Registrar pago
                          </Button>
                        ) : null}
                        {fine.estado === 'PENDIENTE' && canExonerate ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<FileSignature size={14} />}
                            onClick={() => {
                              setNotice(null)
                              setExoneratingFine(fine)
                            }}
                          >
                            Justificar / Exonerar
                          </Button>
                        ) : null}
                        {fine.estado === 'PENDIENTE' && !canPay && !canExonerate ? (
                          <span className="text-[11px] text-[var(--muted-foreground)]">Solo lectura</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>

      {payingFine ? (
        <PayFineModal
          fine={payingFine}
          onClose={() => setPayingFine(null)}
          onSaved={(message) => {
            setPayingFine(null)
            setNotice({ tone: 'success', message })
          }}
        />
      ) : null}

      {exoneratingFine ? (
        <ExonerateFineModal
          fine={exoneratingFine}
          onClose={() => setExoneratingFine(null)}
          onSaved={(message) => {
            setExoneratingFine(null)
            setNotice({ tone: 'success', message })
          }}
        />
      ) : null}
    </div>
  )
}

function AttachmentInput({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string
  hint?: string
  value: AttachmentValue
  onChange: (value: AttachmentValue) => void
  disabled?: boolean
}) {
  const inputId = useId()
  const upload = useUploadSecretariatFile()
  const [error, setError] = useState('')

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    const validation = validateAttachment(file)
    if (validation) {
      setError(validation)
      return
    }
    try {
      const response = await upload.mutateAsync(file)
      onChange({ id: response.data.id, name: response.data.fileName })
    } catch (uploadError) {
      setError(getErrorMessage(uploadError))
    }
  }

  return (
    <Field label={label} hint={hint} error={error || undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className={cn(
            'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--foreground)] transition hover:bg-[var(--muted)]',
            (disabled || upload.isPending) && 'pointer-events-none opacity-50',
          )}
        >
          {upload.isPending ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {upload.isPending ? 'Subiendo…' : value ? 'Cambiar archivo' : 'Adjuntar archivo'}
        </label>
        <input
          id={inputId}
          type="file"
          className="sr-only"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          disabled={disabled || upload.isPending}
          onChange={(event) => void handleFile(event)}
        />
        {value ? (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#eaf1f8] px-2.5 py-1 text-[11px] font-semibold text-[#37628e]">
            <Paperclip size={12} />
            <span className="truncate">{value.name}</span>
            <button
              type="button"
              className="ml-0.5 rounded-full p-0.5 hover:bg-white/70"
              aria-label="Quitar archivo"
              disabled={disabled}
              onClick={() => onChange(null)}
            >
              <X size={12} />
            </button>
          </span>
        ) : (
          <span className="text-[11px] text-[var(--muted-foreground)]">PDF, JPG o PNG (máx. 5 MB)</span>
        )}
      </div>
    </Field>
  )
}

function PayFineModal({
  fine,
  onClose,
  onSaved,
}: {
  fine: SecretariatFine
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [fechaPago, setFechaPago] = useState(todayIso())
  const [metodoPago, setMetodoPago] = useState<string>('cash')
  const [monto, setMonto] = useState(fine.saldoPendiente)
  const [comprobante, setComprobante] = useState('')
  const [observacion, setObservacion] = useState('')
  const [proofFile, setProofFile] = useState<AttachmentValue>(null)
  const [error, setError] = useState('')
  const idempotencyKey = useMemo(() => newIdempotencyKey('sec-fine-pay'), [])
  const pay = usePaySecretariatFine()

  async function submit() {
    setError('')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaPago)) {
      setError('Selecciona la fecha de pago.')
      return
    }
    const amount = Number(monto)
    const pending = Number(fine.saldoPendiente)
    if (monto.trim() === '' || !Number.isFinite(amount) || amount <= 0) {
      setError('Ingresa un monto mayor a cero.')
      return
    }
    if (amount > pending + 0.0001) {
      setError(`El monto no puede superar el saldo pendiente (${money(fine.saldoPendiente)}).`)
      return
    }
    try {
      await pay.mutateAsync({
        fineId: fine.id,
        idempotencyKey,
        input: {
          monto: amount.toFixed(2),
          fechaPago,
          metodoPago,
          comprobante: comprobante.trim() || null,
          comprobanteFileId: proofFile?.id ?? null,
          observacion: observacion.trim() || undefined,
        },
      })
      onSaved(`Pago registrado para ${fine.memberName} por ${money(amount.toFixed(2))}.`)
    } catch (payError) {
      setError(getErrorMessage(payError))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar pago de multa"
      description="Se guarda la fecha, el método de pago y el comprobante; el pago se registra en el fondo de multas."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pay.isPending}>
            Cancelar
          </Button>
          <Button icon={<Banknote size={15} />} loading={pay.isPending} onClick={submit}>
            Registrar pago
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="rounded-xl border border-[var(--border)] bg-[#f8fbf9] p-3 text-[11.5px] leading-relaxed">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[var(--foreground)]">
              {fine.memberName} <span className="font-normal text-[var(--muted-foreground)]">· {fine.memberCode}</span>
            </p>
            <Badge tone={fineEstadoTone(fine.estado)}>{fineEstadoLabel(fine.estado)}</Badge>
          </div>
          <p className="mt-1 text-[var(--muted-foreground)]">
            {fine.meetingTitle}
            {fine.meetingDate ? ` · ${dateOnly(fine.meetingDate)}` : ''}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-[#dbe6e0] bg-white p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#68746d]">Multa</p>
              <p className="font-semibold tabular-nums">{money(fine.monto)}</p>
            </div>
            <div className="rounded-lg border border-[#dbe6e0] bg-white p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#68746d]">Pagado</p>
              <p className="font-semibold tabular-nums">{money(fine.montoPagado)}</p>
            </div>
            <div className="rounded-lg border border-[#dbe6e0] bg-white p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#68746d]">Saldo pendiente</p>
              <p className="font-semibold tabular-nums text-[#a8403c]">{money(fine.saldoPendiente)}</p>
            </div>
          </div>
        </div>

        <FormGrid cols={2}>
          <Field label="Fecha de pago" required>
            <Input type="date" value={fechaPago} onChange={(event) => setFechaPago(event.target.value)} />
          </Field>
          <Field label="Método de pago" required>
            <Select value={metodoPago} onChange={(event) => setMetodoPago(event.target.value)}>
              {PAYMENT_METHOD_OPTIONS.map((method) => (
                <option key={method} value={method}>
                  {statusLabel(method)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Monto a pagar (USD)" required hint={`Saldo pendiente: ${money(fine.saldoPendiente)}`}>
            <Input
              type="number"
              min="0.01"
              step="0.01"
              max={fine.saldoPendiente}
              inputMode="decimal"
              value={monto}
              onChange={(event) => setMonto(event.target.value)}
            />
          </Field>
          <Field label="Comprobante o referencia" hint="N° de recibo, transferencia, depósito, etc.">
            <Input
              value={comprobante}
              onChange={(event) => setComprobante(event.target.value)}
              placeholder="Ej. TRANSF-2026-00123"
              maxLength={120}
            />
          </Field>
        </FormGrid>

        <AttachmentInput
          label="Comprobante de pago adjunto (opcional)"
          hint="PDF o imagen del comprobante de pago."
          value={proofFile}
          onChange={setProofFile}
          disabled={pay.isPending}
        />

        <Field label="Observación (opcional)">
          <Textarea
            rows={2}
            value={observacion}
            onChange={(event) => setObservacion(event.target.value)}
            placeholder="Notas internas sobre el pago…"
            maxLength={1000}
          />
        </Field>
      </div>
    </Modal>
  )
}

function ExonerateFineModal({
  fine,
  onClose,
  onSaved,
}: {
  fine: SecretariatFine
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [motivo, setMotivo] = useState('')
  const [file, setFile] = useState<AttachmentValue>(null)
  const [error, setError] = useState('')
  const exonerate = useExonerateSecretariatFine()

  async function submit() {
    setError('')
    if (motivo.trim().length < 3) {
      setError('Registra el motivo de la justificación (mínimo 3 caracteres).')
      return
    }
    try {
      await exonerate.mutateAsync({
        fineId: fine.id,
        input: {
          motivo: motivo.trim(),
          justificativoArchivoId: file?.id ?? null,
        },
      })
      onSaved(
        `Multa de ${fine.memberName} exonerada. La asistencia quedó registrada como Justificado y se guardó el motivo.`,
      )
    } catch (exonerateError) {
      setError(getErrorMessage(exonerateError))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Justificar / Exonerar multa"
      description="Para cuando el socio presenta su justificativo después de la reunión."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={exonerate.isPending}>
            Cancelar
          </Button>
          <Button icon={<FileSignature size={15} />} loading={exonerate.isPending} onClick={submit}>
            Justificar y exonerar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}

        <Alert tone="info" title="¿Qué ocurrirá al confirmar?">
          La multa de <strong>{fine.memberName}</strong> por <strong>{money(fine.monto)}</strong> pasará a estado{' '}
          <strong>Exonerada</strong>, la asistencia del socio cambiará a <strong>Justificado</strong> y se guardará el
          motivo y el comprobante adjunto.
        </Alert>

        <div className="rounded-xl border border-[var(--border)] bg-[#f8fbf9] p-3 text-[11.5px] leading-relaxed">
          <p className="font-semibold text-[var(--foreground)]">
            {fine.memberName} <span className="font-normal text-[var(--muted-foreground)]">· {fine.memberCode}</span>
          </p>
          <p className="mt-1 text-[var(--muted-foreground)]">
            {fine.meetingTitle}
            {fine.meetingDate ? ` · ${dateOnly(fine.meetingDate)}` : ''}
          </p>
        </div>

        <Field label="Motivo u observación de la justificación" required>
          <Textarea
            rows={3}
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            placeholder="Ej. Presentó certificado médico dentro del plazo establecido…"
            maxLength={2000}
          />
        </Field>

        <AttachmentInput
          label="Archivo de respaldo (opcional)"
          hint="PDF o imagen del justificativo presentado por el socio."
          value={file}
          onChange={setFile}
          disabled={exonerate.isPending}
        />
      </div>
    </Modal>
  )
}

// ============================================================================
// Certificado de Socio Activo
// ============================================================================

function CertificateTab() {
  const [memberId, setMemberId] = useState('')
  const [search, setSearch] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [printOpen, setPrintOpen] = useState(false)

  const members = useSecretariatMembers(undefined, includeInactive)
  const list = members.data ?? []
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return list
    return list.filter((member) =>
      `${member.memberCode} ${member.name} ${member.identityNumber ?? ''} ${member.identityLast4 ?? ''}`
        .toLowerCase()
        .includes(term),
    )
  }, [list, search])

  const selectedMember = list.find((member) => member.id === memberId) ?? null
  const isInactiveSelected = Boolean(selectedMember && selectedMember.status !== 'active')
  const certificate = useSecretariatCertificate(memberId && !isInactiveSelected ? memberId : null)
  const pendingFines = certificate.data?.summary.pendingFinesCount ?? 0
  const pendingFinesAmount = certificate.data?.summary.pendingFinesAmount ?? '0.00'
  const overdueDues = certificate.data?.summary.overdueDuesCount ?? 0
  const certificateError = certificate.error
  const inactiveError =
    isApiError(certificateError) &&
    (certificateError.code === 'MEMBER_NOT_ACTIVE' || certificateError.code === 'MEMBER_NOT_FOUND')

  function handleMemberChange(value: string) {
    setMemberId(value)
    setPrintOpen(false)
  }

  function handleToggleInactive(checked: boolean) {
    setIncludeInactive(checked)
    if (!checked && selectedMember && selectedMember.status !== 'active') {
      setMemberId('')
      setPrintOpen(false)
    }
  }

  const activeCount = list.filter((member) => member.status === 'active').length
  const inactiveCount = list.length - activeCount

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
      <Card>
        <CardHeader
          title="Emitir certificado"
          description="Busca y selecciona un socio activo. El sistema valida su estado y calcula si está al día."
          icon={<Award size={16} />}
        />
        <div className="space-y-4 p-4">
          <Field label="Buscar socio" hint="Por nombre, código de socio o número de documento.">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a9a91]"
              />
              <Input
                className="pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ej. AS-005, Luis Vera o 1207890128…"
                aria-label="Buscar socio"
              />
            </div>
          </Field>

          <Field
            label="Socio"
            required
            hint={`${activeCount} socio(s) activo(s)${
              includeInactive && inactiveCount > 0 ? ` · ${inactiveCount} no activo(s)` : ''
            }`}
          >
            <Select
              value={memberId}
              onChange={(event) => handleMemberChange(event.target.value)}
              aria-label="Seleccionar socio"
            >
              <option value="">
                {filtered.length === 0 ? 'Sin coincidencias para la búsqueda…' : 'Selecciona un socio…'}
              </option>
              {filtered.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.memberCode} · {member.name}
                  {member.status !== 'active'
                    ? ` · ${statusLabel(member.status).toUpperCase()} (no elegible)`
                    : ''}
                </option>
              ))}
            </Select>
          </Field>

          <label className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
            <input
              type="checkbox"
              className="mt-0.5 h-3.5 w-3.5 accent-[#387948]"
              checked={includeInactive}
              onChange={(event) => handleToggleInactive(event.target.checked)}
            />
            <span>Mostrar también socios no activos (solo consulta; no son elegibles para emisión).</span>
          </label>

          {members.isError ? <Alert tone="error">{getErrorMessage(members.error)}</Alert> : null}

          <Alert tone="info" title="Reglas de emisión">
            Solo se emite el certificado a socios en estado <strong>Activo</strong>. Si el socio tiene multas
            pendientes o cuotas vencidas se mostrará un aviso y el certificado indicará{' '}
            <strong>CON PENDIENTES</strong>.
          </Alert>

          {selectedMember && isInactiveSelected ? (
            <Alert tone="warning" title="Socio no activo">
              <strong>{selectedMember.name}</strong> ({selectedMember.memberCode}) se encuentra en estado{' '}
              <strong>{statusLabel(selectedMember.status)}</strong>. El Certificado de Socio Activo solo puede
              emitirse para socios con estado <strong>ACTIVO</strong>. No se realizará ninguna emisión.
            </Alert>
          ) : null}

          {certificateError ? (
            <Alert
              tone={inactiveError ? 'warning' : 'error'}
              title={inactiveError ? 'No se puede emitir el certificado' : undefined}
            >
              {getErrorMessage(certificateError)}
            </Alert>
          ) : null}

          {certificate.data ? (
            <div className="space-y-3">
              {pendingFines > 0 ? (
                <Alert tone="warning" title="El socio tiene multas pendientes">
                  Registra <strong>{number(pendingFines)} multa(s) pendiente(s)</strong> por{' '}
                  <strong>{money(pendingFinesAmount)}</strong>. El certificado se emitirá con la observación{' '}
                  <strong>CON PENDIENTES</strong>. Puedes registrar el pago o la exoneración en la pestaña{' '}
                  <strong>Multas</strong>.
                </Alert>
              ) : null}
              {overdueDues > 0 ? (
                <Alert tone="warning" title="El socio tiene cuotas vencidas">
                  Tiene <strong>{number(overdueDues)} cuota(s) vencida(s)</strong>. El certificado se emitirá como{' '}
                  <strong>CON PENDIENTES</strong>.
                </Alert>
              ) : null}
              {pendingFines === 0 && overdueDues === 0 ? (
                <Alert tone="success" title="Socio al día">
                  Sin multas pendientes ni cuotas vencidas. El certificado se emitirá como <strong>AL DÍA</strong>.
                </Alert>
              ) : null}

              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[#f8fbf9] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--foreground)]">{certificate.data.member.name}</span>
                  <Badge tone={certificate.data.isUpToDate ? 'green' : 'amber'}>
                    {certificate.data.statusLabel}
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Certificado N° {certificate.data.certificateNumber}
                </p>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Documento: {certificateDocumentLabel(certificate.data)}
                </p>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Ingreso: {dateOnly(certificate.data.member.joinedOn)} · Emisión:{' '}
                  {dateOnly(certificate.data.issuedOn)}
                </p>
                <Button className="w-full" icon={<Printer size={15} />} onClick={() => setPrintOpen(true)}>
                  Imprimir / Guardar PDF
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Vista previa del certificado"
          description="Formato A4 vertical con los datos reales del socio y de la Caja."
          icon={<FileSignature size={16} />}
          actions={
            certificate.data ? (
              <Button icon={<Printer size={15} />} onClick={() => setPrintOpen(true)}>
                Imprimir / Guardar PDF
              </Button>
            ) : undefined
          }
        />
        <div className="p-4 sm:p-5">
          {members.isPending ? <LoadingState label="Cargando socios…" /> : null}
          {!members.isPending && !selectedMember ? (
            <EmptyState
              title="Selecciona un socio activo"
              description="Busca por nombre, código o documento y elige un socio para previsualizar su Certificado de Socio Activo."
              icon={<Award size={18} />}
            />
          ) : null}
          {selectedMember && isInactiveSelected ? (
            <EmptyState
              title="Emisión no permitida"
              description={`${selectedMember.name} no se encuentra en estado Activo. Selecciona un socio activo para generar el certificado.`}
              icon={<XCircle size={18} />}
            />
          ) : null}
          {selectedMember && !isInactiveSelected && certificate.isPending ? (
            <LoadingState label="Calculando estado del socio…" />
          ) : null}
          {certificate.data ? <CertificateDocument certificate={certificate.data} /> : null}
        </div>
      </Card>

      {printOpen && certificate.data ? (
        <Modal
          open
          printable
          onClose={() => setPrintOpen(false)}
          title="Certificado de Socio Activo"
          description="Vista limpia en formato A4 vertical lista para imprimir o guardar como PDF."
          size="xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => setPrintOpen(false)}>
                Cerrar
              </Button>
              <Button icon={<Printer size={15} />} onClick={printWindow}>
                Imprimir / Guardar PDF
              </Button>
            </>
          }
        >
          <CertificateDocument certificate={certificate.data} printMode />
        </Modal>
      ) : null}
    </div>
  )
}

function certificateDocumentLabel(certificate: SecretariatCertificate): string {
  const type = certificate.member.identityTypeLabel ?? certificate.member.identityType
  const number = certificate.member.identityNumber ?? certificate.member.identityLast4
  const label = [type, number].filter(Boolean).join(' ')
  return label || 'No registrado'
}

function CertificateField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68746d]">{label}</p>
      <div className="mt-0.5 text-[12px] font-semibold text-[#1e2b24]">{children}</div>
    </div>
  )
}

function CertificateDocument({
  certificate,
  printMode = false,
}: {
  certificate: SecretariatCertificate
  printMode?: boolean
}) {
  const documentLabel = certificateDocumentLabel(certificate)
  const isUpToDate = certificate.isUpToDate

  return (
    <article
      className={cn(
        'certificate-sheet mx-auto w-full bg-white text-[#1e2b24]',
        printMode
          ? 'max-w-[190mm] border border-[#387948] p-8 sm:p-10'
          : 'rounded-xl border border-[#387948]/40 p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-8',
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#387948] pb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#387948]">Caja de Ahorro</p>
          <h2 className="mt-0.5 text-[22px] font-bold leading-tight tracking-[-0.02em] text-[#16231c]">
            “Innovación del Agro”
          </h2>
          <p className="mt-1 text-[10px] text-[#53655c]">{certificate.association.legalName}</p>
        </div>
        <div className="text-right text-[10px] leading-relaxed text-[#53655c]">
          <p className="font-bold uppercase tracking-[0.1em] text-[#387948]">Certificado de Socio Activo</p>
          <p className="mt-0.5 font-mono text-[10px] text-[#1e2b24]">N° {certificate.certificateNumber}</p>
          <p>Fecha de emisión: {dateOnly(certificate.issuedOn)}</p>
        </div>
      </header>

      <div className="mt-7 text-center">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.26em] text-[#53655c]">
          Documento oficial
        </p>
        <h3 className="mt-1 text-[25px] font-bold uppercase leading-tight tracking-[0.04em] text-[#16231c]">
          Certificado de Socio Activo
        </h3>
        <div className="mx-auto mt-3 h-[2px] w-24 bg-[#387948]" aria-hidden="true" />
      </div>

      <div className="mt-6 space-y-4 text-[12.5px] leading-[1.85] text-[#1e2b24]">
        <p>
          La <strong>Secretaría</strong> de la <strong>{certificate.association.legalName}</strong>, en ejercicio de
          sus atribuciones, hace constar y certifica que:
        </p>
        <div className="rounded-xl border border-[#387948]/30 bg-[#f6faf7] px-5 py-4 text-center">
          <p className="text-[19px] font-bold leading-snug tracking-[-0.01em] text-[#16231c]">
            {certificate.member.name}
          </p>
          <p className="mt-1 text-[11px] text-[#53655c]">
            Código de socio <strong className="font-mono text-[#1e2b24]">{certificate.member.memberCode}</strong>
            {' · '}
            {documentLabel}
          </p>
        </div>
        <p>
          es <strong>socio activo</strong> de esta institución desde el{' '}
          <strong>{dateOnly(certificate.member.joinedOn)}</strong>. A la fecha de emisión de este documento (
          {dateOnly(certificate.issuedOn)}), el socio se encuentra en estado <strong>Activo</strong> y{' '}
          {isUpToDate ? (
            <>
              <strong>al día</strong> en sus obligaciones de aportaciones y multas (<strong>AL DÍA</strong>).
            </>
          ) : (
            <>
              registrado en la institución, con obligaciones pendientes por regularizar (
              <strong>CON PENDIENTES</strong>).
            </>
          )}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl border border-[#cfdcd4] bg-white p-4 sm:grid-cols-2">
        <CertificateField label="Nombre completo">{certificate.member.name}</CertificateField>
        <CertificateField label="Tipo y número de documento">{documentLabel}</CertificateField>
        <CertificateField label="Código de socio">{certificate.member.memberCode}</CertificateField>
        <CertificateField label="Fecha de ingreso a la Caja de Ahorro">
          {dateOnly(certificate.member.joinedOn)}
        </CertificateField>
        <CertificateField label="Estado actual">
          <Badge tone="green">Activo</Badge>
        </CertificateField>
        <CertificateField label="Fecha de emisión">{dateOnly(certificate.issuedOn)}</CertificateField>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] sm:grid-cols-4">
        <div className="rounded-lg border border-[#dbe6e0] bg-[#f8fbf9] p-2.5">
          <p className="text-[#68746d]">Certificados de Aportación</p>
          <p className="mt-1 font-semibold tabular-nums text-[#1e2b24]">
            {money(certificate.summary.certificatesBalance)}
          </p>
        </div>
        <div className="rounded-lg border border-[#dbe6e0] bg-[#f8fbf9] p-2.5">
          <p className="text-[#68746d]">Ahorro Anual</p>
          <p className="mt-1 font-semibold tabular-nums text-[#1e2b24]">
            {money(certificate.summary.annualSavingsBalance)}
          </p>
        </div>
        <div className="rounded-lg border border-[#dbe6e0] bg-[#f8fbf9] p-2.5">
          <p className="text-[#68746d]">Cuotas pendientes</p>
          <p className="mt-1 font-semibold tabular-nums text-[#1e2b24]">
            {number(certificate.summary.pendingDuesCount)}
          </p>
        </div>
        <div className="rounded-lg border border-[#dbe6e0] bg-[#f8fbf9] p-2.5">
          <p className="text-[#68746d]">Multas pendientes</p>
          <p className="mt-1 font-semibold tabular-nums text-[#1e2b24]">
            {money(certificate.summary.pendingFinesAmount)}
          </p>
        </div>
      </div>

      <div className="mt-12 grid grid-cols-2 gap-8 text-center text-[10.5px]">
        {['Secretaría', 'Presidencia'].map((role) => (
          <div key={role} className="flex flex-col items-center">
            <div className="mb-3 flex h-16 w-32 items-center justify-center rounded-lg border border-dashed border-[#9db3a6] text-[8.5px] uppercase tracking-[0.14em] text-[#8aa094]">
              Espacio para sello
            </div>
            <div className="w-full max-w-[230px] border-t border-[#1e2b24] pt-2">
              <p className="font-semibold text-[#16231c]">{role} de la Caja de Ahorro</p>
              <p className="mt-0.5 text-[9px] text-[#68746d]">Firma y sello</p>
            </div>
          </div>
        ))}
      </div>

      <footer className="mt-9 border-t border-[#cfdcd4] pt-3 text-center text-[8.5px] leading-relaxed text-[#68746d]">
        <p>
          Certificado N° {certificate.certificateNumber} · Emitido el {dateOnly(certificate.issuedOn)} · Caja de
          Ahorro “Innovación del Agro”.
        </p>
        <p>
          Este documento certifica la condición de socio activo a la fecha de emisión y puede verificarse con la
          Secretaría de la institución.
        </p>
      </footer>
    </article>
  )
}
