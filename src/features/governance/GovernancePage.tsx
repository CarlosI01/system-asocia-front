import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, ClipboardList, Gavel, MessageCircle, Plus, Send, ShieldCheck, Users, XCircle } from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  FormGrid,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatCard,
  Tabs,
  Textarea,
  type Column,
} from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { useAuthStore } from '@/stores/useAuthStore'
import { useMembers, useMyMember } from '@/features/members/hooks'
import {
  useActivities,
  useApproveFine,
  useAttendance,
  useCancelMeeting,
  useCloseMeeting,
  useCreateActivity,
  useCreateJustification,
  useCreateMeeting,
  useExemptFine,
  useFineRules,
  useFines,
  useGenerateFines,
  useJustifications,
  useMeetingDetail,
  useMeetings,
  useMyMeetings,
  usePayFine,
  usePublishMeeting,
  useReplaceAttendance,
  useRespondMeeting,
  useReviewJustification,
  useSetActivityStatus,
  useUpdateFineRules,
} from '@/features/governance/hooks'
import type { AttendanceRecord, Fine, FineRules, GovernanceActivity, GovernanceMeeting, Justification } from '@/features/governance/api'
import {
  activitySchema,
  closeMeetingSchema,
  exemptFineSchema,
  fineRulesSchema,
  justificationSchema,
  meetingSchema,
  payFineSchema,
  respondMeetingSchema,
  reviewJustificationSchema,
} from '@/features/governance/schemas'
import { dateOnly, dateTime, dateTimeInput, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import {
  buildMeetingAnnouncementWhatsAppMessage,
  formatAgendaItems,
  shareWhatsAppMessage,
} from '@/lib/whatsapp'

const tabs = [
  { key: 'activities', label: 'Actividades', icon: <ClipboardList size={14} /> },
  { key: 'meetings', label: 'Reuniones', icon: <CalendarDays size={14} /> },
  { key: 'attendance', label: 'Asistencia', icon: <Users size={14} /> },
  { key: 'justifications', label: 'Justificaciones', icon: <ShieldCheck size={14} /> },
  { key: 'fines', label: 'Multas', icon: <Gavel size={14} /> },
]

function shareMeetingConvocation(meeting: GovernanceMeeting) {
  shareWhatsAppMessage(
    buildMeetingAnnouncementWhatsAppMessage({
      title: meeting.title,
      meetingType: meetingTypeLabel(meeting.meetingType),
      startsAt: meeting.startsAt ? dateTime(meeting.startsAt) : 'Por definir',
      mode: statusLabel(meeting.mode),
      location: meeting.location,
      agenda: formatAgendaItems(meeting.agenda),
      confirmationDeadline: meeting.confirmationDeadline
        ? dateTime(meeting.confirmationDeadline)
        : null,
      description: meeting.description,
    }),
  )
}

const meetingTypeLabels: Record<string, string> = {
  assembly: 'Asamblea',
  board: 'Junta directiva',
  committee: 'Comité',
  ordinary: 'Ordinaria',
  extraordinary: 'Extraordinaria',
  directive: 'Directiva',
  general: 'General',
  follow_up: 'Seguimiento',
  planning: 'Planificación',
}

function meetingTypeLabel(value: string): string {
  return meetingTypeLabels[value] ?? statusLabel(value)
}

export default function GovernancePage() {
  const canManage = useAuthStore((state) => state.can('governance.manage'))
  const canCreateMeeting = useAuthStore((state) => state.can('meetings.create'))
  const canRecordAttendance = useAuthStore((state) => state.can('attendance.record'))
  const canReviewFines = useAuthStore((state) => state.can('fines.review') || state.can('fines.approve'))
  const canApproveFine = useAuthStore((state) => state.can('fines.approve'))
  const canCollectFine = useAuthStore((state) => state.can('fines.collect'))
  const canRespond = useAuthStore((state) => state.can('meetings.respond'))
  const canSeeAll = useAuthStore(
    (state) => state.canAny(['governance.read', 'governance.manage', 'members.manage', 'fines.review', 'fines.approve', 'fines.collect']),
  )
  const [tab, setTab] = useState('activities')
  const canRead = useAuthStore((state) => state.canAny(['governance.read', 'governance.manage']))
  const canFines = useAuthStore((state) => state.canAny(['fines.review', 'fines.approve', 'fines.collect', 'member.own']))
  const visibleTabs = tabs.filter((item) => {
    if (item.key === 'activities') return canRead
    if (item.key === 'attendance') return canRecordAttendance
    if (item.key === 'meetings') return canRead || canCreateMeeting || canRespond || canRecordAttendance
    if (item.key === 'justifications') return canRead || canRespond || canFines
    if (item.key === 'fines') return canFines
    return true
  })

  useEffect(() => {
    if (!visibleTabs.some((item) => item.key === tab)) setTab(visibleTabs[0]?.key ?? 'meetings')
  }, [tab, visibleTabs])

  return (
    <div>
      <PageHeader
        eyebrow="Gobernanza"
        title="Directiva y comunidad"
        description="Actividades, convocatorias, asistencia, justificaciones y multas sobre datos reales."
      />
      <Tabs items={visibleTabs} value={tab} onChange={setTab} className="mb-4" />
      {tab === 'activities' ? <ActivitiesTab canManage={canManage} /> : null}
      {tab === 'meetings' ? <MeetingsTab canManage={canManage} canCreate={canCreateMeeting} canRespond={canRespond} canSeeAll={canSeeAll} /> : null}
      {tab === 'attendance' ? <AttendanceTab canRecord={canRecordAttendance} canSeeAll={canSeeAll} /> : null}
      {tab === 'justifications' ? <JustificationsTab canReview={canReviewFines} canRespond={canRespond} canSeeAll={canSeeAll} /> : null}
      {tab === 'fines' ? <FinesTab canReview={canReviewFines} canApprove={canApproveFine} canCollect={canCollectFine} canSeeAll={canSeeAll} /> : null}
    </div>
  )
}

function ActivitiesTab({ canManage }: { canManage: boolean }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(false)
  const activities = useActivities({ page, limit: 20, status: status || undefined })
  const statusMutation = useSetActivityStatus()

  const columns: Array<Column<GovernanceActivity>> = [
    { key: 'title', header: 'Actividad', cell: (row) => <div><p className="font-medium">{row.title}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.detail ?? '—'}</p></div> },
    { key: 'owner', header: 'Responsable', cell: (row) => row.owner?.name ?? '—' },
    { key: 'priority', header: 'Prioridad', cell: (row) => <Badge tone={row.priority === 'urgent' ? 'red' : row.priority === 'high' ? 'amber' : 'gray'}>{statusLabel(row.priority)}</Badge> },
    { key: 'due', header: 'Vence', cell: (row) => (row.dueAt ? dateTime(row.dueAt) : '—') },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'completed' ? 'green' : row.status === 'cancelled' ? 'gray' : 'amber'}>{statusLabel(row.status)}</Badge> },
    ...(canManage ? [{
      key: 'action', header: '', cell: (row: GovernanceActivity) => (
        <div className="flex justify-end gap-1">
          {['pending', 'in_progress'].includes(row.status) ? <Button size="sm" variant="secondary" loading={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: row.id, input: { status: 'completed' } })}>Completar</Button> : null}
          {['pending', 'in_progress'].includes(row.status) ? <Button size="sm" variant="ghost" onClick={() => statusMutation.mutate({ id: row.id, input: { status: 'cancelled' } })}>Cancelar</Button> : null}
        </div>
      ), className: 'text-right', headerClassName: 'text-right',
    }] : []),
  ]

  return (
    <div className="space-y-3">
      <div className="toolbar-surface">
        <Select className="w-auto min-w-40" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">Todas las actividades</option>
          {['pending', 'in_progress', 'completed', 'cancelled'].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
        </Select>
        {canManage ? <Button size="sm" icon={<Plus size={14} />} onClick={() => setOpen(true)}>Nueva actividad</Button> : null}
      </div>
      <Card>
        {activities.isError ? <ErrorState message={getErrorMessage(activities.error)} onRetry={() => activities.refetch()} /> : (
          <><DataTable columns={columns} rows={activities.data?.data ?? []} rowKey={(row) => row.id} loading={activities.isPending} emptyTitle="Sin actividades" /><Pagination meta={activities.data?.meta} onChange={setPage} /></>
        )}
      </Card>
      {open ? <ActivityDialog open={open} onClose={() => setOpen(false)} /> : null}
    </div>
  )
}

function ActivityDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mutation = useCreateActivity()
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' })
  const form = useZodForm(activitySchema, { title: '', detail: '', priority: 'normal', dueAt: '', assigneeIds: [] as string[] })
  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate({ title: parsed.title, detail: parsed.detail || undefined, priority: parsed.priority, dueAt: parsed.dueAt || undefined, assigneeIds: parsed.assigneeIds }, { onSuccess: onClose })
  }
  return (
    <Modal open={open} onClose={onClose} title="Nueva actividad" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Crear</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <Field label="Título" required error={form.errors.title}><Input value={form.values.title} onChange={(event) => form.setValue('title', event.target.value)} /></Field>
        <FormGrid>
          <Field label="Prioridad"><Select value={form.values.priority} onChange={(event) => form.setValue('priority', event.target.value)}>{['low', 'normal', 'high', 'urgent'].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}</Select></Field>
          <Field label="Vence (fecha y hora)"><Input type="datetime-local" value={form.values.dueAt} onChange={(event) => form.setValue('dueAt', event.target.value)} /></Field>
        </FormGrid>
        <Field label="Responsables" hint="Selecciona uno o varios socios.">
          <select multiple className="min-h-28 w-full rounded-lg border border-[var(--input)] bg-white p-2 text-sm" value={form.values.assigneeIds} onChange={(event) => form.setValue('assigneeIds', Array.from(event.target.selectedOptions).map((option) => option.value))}>
            {(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}
          </select>
        </Field>
        <Field label="Detalle"><Textarea rows={3} value={form.values.detail} onChange={(event) => form.setValue('detail', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function MeetingsTab({ canManage, canCreate, canRespond, canSeeAll }: { canManage: boolean; canCreate: boolean; canRespond: boolean; canSeeAll: boolean }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [respondId, setRespondId] = useState<string | null>(null)
  const meetings = useMeetings({ page, limit: 20, status: status || undefined }, canSeeAll)
  const myMeetings = useMyMeetings({ page, limit: 20 }, canRespond && !canSeeAll)
  const source = canSeeAll ? meetings : myMeetings
  const data = source.data?.data ?? []

  const columns: Array<Column<GovernanceMeeting>> = [
    { key: 'title', header: 'Reunión', className: 'min-w-[260px]', headerClassName: 'min-w-[260px]', cell: (row) => <div><p className="font-medium">{row.title}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">{meetingTypeLabel(row.meetingType)} · {statusLabel(row.mode)}</p></div> },
    { key: 'date', header: 'Fecha', className: 'whitespace-nowrap', cell: (row) => dateTime(row.startsAt) },
    { key: 'counts', header: 'Convocados', className: 'min-w-[210px] whitespace-nowrap', headerClassName: 'min-w-[210px]', cell: (row) => `${row.inviteeCount} convocados · ${row.responseCount} respuestas · ${row.attendanceCount} asistencias` },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'completed' ? 'green' : row.status === 'published' ? 'blue' : row.status === 'cancelled' ? 'gray' : 'amber'}>{statusLabel(row.status)}</Badge> },
    { key: 'action', header: '', className: 'min-w-[245px] text-right', headerClassName: 'min-w-[245px] text-right', cell: (row) => <div className="flex justify-end gap-1"><Button size="sm" variant="secondary" onClick={() => setSelected(row.id)}>Abrir</Button>{row.status !== 'cancelled' ? <Button size="sm" variant="ghost" icon={<MessageCircle size={13} />} title="Compartir convocatoria por WhatsApp" onClick={() => shareMeetingConvocation(row)}>Compartir</Button> : null}{canRespond && row.status === 'published' ? <Button size="sm" variant="subtle" onClick={() => setRespondId(row.id)}>Responder</Button> : null}</div> },
  ]

  return (
    <div className="space-y-3">
      <div className="toolbar-surface">
        <Select className="w-auto min-w-40" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          <option value="">Todas las reuniones</option>
          {['draft', 'published', 'completed', 'cancelled'].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
        </Select>
        {canCreate ? <Button size="sm" icon={<Plus size={14} />} onClick={() => setOpen(true)}>Nueva reunión</Button> : null}
      </div>
      {!canSeeAll && !canRespond ? <Alert tone="warning">Tu perfil no tiene permisos para consultar reuniones.</Alert> : (
        <Card>
          {source.isError ? <ErrorState message={getErrorMessage(source.error)} onRetry={() => source.refetch()} /> : <><DataTable columns={columns} rows={data} rowKey={(row) => row.id} loading={source.isPending} tableClassName="min-w-[1060px]" emptyTitle="Sin reuniones" /><Pagination meta={source.data?.meta} onChange={setPage} /></>}
        </Card>
      )}
      {open ? <MeetingDialog open={open} onClose={() => setOpen(false)} /> : null}
      {selected ? <MeetingDetailModal meetingId={selected} canManage={canManage} canRespond={canRespond} onClose={() => setSelected(null)} /> : null}
      {respondId ? <RespondDialog meetingId={respondId} onClose={() => setRespondId(null)} /> : null}
    </div>
  )
}

function MeetingDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mutation = useCreateMeeting()
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' })
  const form = useZodForm(meetingSchema, {
    title: '', meetingType: 'assembly', startsAt: `${todayIso()}T17:00`, mode: 'in_person', location: '', description: '', agenda: '', confirmationDeadline: '', inviteeIds: [] as string[],
  })
  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate({
      title: parsed.title,
      meetingType: parsed.meetingType,
      startsAt: parsed.startsAt,
      mode: parsed.mode,
      location: parsed.location || undefined,
      description: parsed.description || undefined,
      agenda: parsed.agenda ? parsed.agenda.split('\n').map((line) => line.trim()).filter(Boolean) : [],
      confirmationDeadline: parsed.confirmationDeadline || undefined,
      inviteeIds: parsed.inviteeIds,
      documentIds: [],
    }, { onSuccess: onClose })
  }
  return (
    <Modal open={open} onClose={onClose} title="Programar reunión" description="Se crea en borrador; publícala para habilitar respuestas." size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Crear reunión</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <FormGrid>
          <Field label="Título" required error={form.errors.title}><Input value={form.values.title} onChange={(event) => form.setValue('title', event.target.value)} /></Field>
          <Field label="Tipo" required error={form.errors.meetingType}><Input value={form.values.meetingType} onChange={(event) => form.setValue('meetingType', event.target.value)} /></Field>
          <Field label="Inicio" required error={form.errors.startsAt}><Input type="datetime-local" value={form.values.startsAt} onChange={(event) => form.setValue('startsAt', event.target.value)} /></Field>
          <Field label="Modalidad"><Select value={form.values.mode} onChange={(event) => form.setValue('mode', event.target.value)}><option value="in_person">Presencial</option><option value="virtual">Virtual</option><option value="hybrid">Híbrida</option></Select></Field>
          <Field label="Lugar"><Input value={form.values.location} onChange={(event) => form.setValue('location', event.target.value)} /></Field>
          <Field label="Límite de confirmación"><Input type="datetime-local" value={form.values.confirmationDeadline} onChange={(event) => form.setValue('confirmationDeadline', event.target.value)} /></Field>
        </FormGrid>
        <Field label="Convocados" hint="Selecciona los socios invitados.">
          <select multiple className="min-h-32 w-full rounded-lg border border-[var(--input)] bg-white p-2 text-sm" value={form.values.inviteeIds} onChange={(event) => form.setValue('inviteeIds', Array.from(event.target.selectedOptions).map((option) => option.value))}>
            {(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}
          </select>
        </Field>
        <Field label="Agenda" hint="Una línea por punto."><Textarea rows={3} value={form.values.agenda} onChange={(event) => form.setValue('agenda', event.target.value)} /></Field>
        <Field label="Descripción"><Textarea rows={2} value={form.values.description} onChange={(event) => form.setValue('description', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function MeetingDetailModal({ meetingId, canManage, canRespond, onClose }: { meetingId: string; canManage: boolean; canRespond: boolean; onClose: () => void }) {
  const detail = useMeetingDetail(meetingId)
  const publish = usePublishMeeting()
  const cancel = useCancelMeeting()
  const close = useCloseMeeting()
  const [closeOpen, setCloseOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)

  return (
    <Modal open onClose={onClose} title={detail.data?.title ?? 'Reunión'} description={detail.data ? `${meetingTypeLabel(detail.data.meetingType)} · ${dateTime(detail.data.startsAt)} · ${statusLabel(detail.data.status)}` : undefined} size="xl">
      {detail.isPending ? <LoadingState /> : detail.isError ? <ErrorState message={getErrorMessage(detail.error)} onRetry={() => detail.refetch()} /> : detail.data ? (
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{detail.data.description ?? 'Sin descripción.'}</p>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Convocados</p><p className="font-semibold">{detail.data.inviteeCount}</p></div>
            <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Respuestas</p><p className="font-semibold">{detail.data.responseCount}</p></div>
            <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Asistencia</p><p className="font-semibold">{detail.data.attendanceCount}</p></div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Convocados</p>
            <div className="max-h-48 overflow-auto rounded-lg border border-[var(--border)]">
              {detail.data.invitees.map((invitee) => (
                <div key={invitee.memberId} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-2.5 py-1.5 text-xs last:border-0">
                  <span>{invitee.memberCode} · {invitee.name}</span>
                  <span className="flex gap-1"><Badge tone="gray">{statusLabel(invitee.response?.response ?? 'sin respuesta')}</Badge><Badge tone="blue">{statusLabel(invitee.attendance?.status ?? 'sin asistencia')}</Badge></span>
                </div>
              ))}
            </div>
          </div>
          {detail.data.minutes ? <Alert tone="success" title="Minuta registrada">{detail.data.minutes.text.slice(0, 400)}</Alert> : null}
          <div className="flex flex-wrap gap-2">
            {detail.data.status !== 'cancelled' ? <Button size="sm" variant="secondary" icon={<MessageCircle size={14} />} onClick={() => shareMeetingConvocation(detail.data)}>Compartir convocatoria por WhatsApp</Button> : null}
            {canManage && detail.data.status === 'draft' ? <Button size="sm" icon={<Send size={14} />} loading={publish.isPending} onClick={() => publish.mutate(meetingId)}>Publicar</Button> : null}
            {canManage && ['draft', 'published'].includes(detail.data.status) ? <Button size="sm" variant="secondary" onClick={() => setCloseOpen(true)}>Cerrar reunión</Button> : null}
            {canManage && ['draft', 'published'].includes(detail.data.status) ? <Button size="sm" variant="danger" onClick={() => setCancelOpen(true)}>Cancelar</Button> : null}
          </div>
          {closeOpen ? <CloseMeetingForm loading={close.isPending} onCancel={() => setCloseOpen(false)} onSubmit={(input) => close.mutate({ id: meetingId, input }, { onSuccess: () => setCloseOpen(false) })} /> : null}
          {cancelOpen ? <CancelMeetingForm loading={cancel.isPending} onCancel={() => setCancelOpen(false)} onSubmit={(reason) => cancel.mutate({ id: meetingId, input: { reason } }, { onSuccess: () => setCancelOpen(false) })} /> : null}
        </div>
      ) : null}
    </Modal>
  )
}

function CloseMeetingForm({ loading, onCancel, onSubmit }: { loading: boolean; onCancel: () => void; onSubmit: (input: Record<string, unknown>) => void }) {
  const form = useZodForm(closeMeetingSchema, { minutes: '', agreements: '', generateFines: true, minutesPublic: true })
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
      <Field label="Minuta" required error={form.errors.minutes}><Textarea rows={4} value={form.values.minutes} onChange={(event) => form.setValue('minutes', event.target.value)} /></Field>
      <Field label="Acuerdos" className="mt-2" hint="Un acuerdo por línea."><Textarea rows={2} value={form.values.agreements} onChange={(event) => form.setValue('agreements', event.target.value)} /></Field>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.values.generateFines} onChange={(event) => form.setValue('generateFines', event.target.checked)} /> Generar multas</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.values.minutesPublic} onChange={(event) => form.setValue('minutesPublic', event.target.checked)} /> Minuta visible</label>
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button size="sm" loading={loading} onClick={() => { const parsed = form.validate(); if (!parsed) return; onSubmit({ minutes: parsed.minutes, agreements: parsed.agreements ? parsed.agreements.split('\n').map((title) => ({ title: title.trim() })).filter((item) => item.title) : [], generateFines: parsed.generateFines, minutesPublic: parsed.minutesPublic }) }}>Cerrar</Button>
      </div>
    </div>
  )
}

function CancelMeetingForm({ loading, onCancel, onSubmit }: { loading: boolean; onCancel: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
      <Field label="Motivo de cancelación"><Input value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
      <div className="mt-2 flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={onCancel}>Volver</Button><Button size="sm" variant="danger" loading={loading} onClick={() => onSubmit(reason)}>Cancelar reunión</Button></div>
    </div>
  )
}

function RespondDialog({ meetingId, onClose }: { meetingId: string; onClose: () => void }) {
  const mutation = useRespondMeeting()
  const form = useZodForm(respondMeetingSchema, { response: 'confirm', justification: '' })
  return (
    <Modal open onClose={onClose} title="Responder convocatoria" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={() => { const parsed = form.validate(); if (!parsed) return; mutation.mutate({ id: meetingId, input: { response: parsed.response, justification: parsed.justification || undefined } }, { onSuccess: onClose }) }}>Enviar respuesta</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <Field label="Respuesta"><Select value={form.values.response} onChange={(event) => form.setValue('response', event.target.value)}><option value="confirm">Confirmo asistencia</option><option value="cannot-attend">No podré asistir</option></Select></Field>
        {form.values.response === 'cannot-attend' ? <Field label="Justificación"><Textarea rows={3} value={form.values.justification} onChange={(event) => form.setValue('justification', event.target.value)} /></Field> : null}
      </div>
    </Modal>
  )
}

function AttendanceTab({ canRecord }: { canRecord: boolean; canSeeAll: boolean }) {
  const meetings = useMeetings({ page: 1, limit: 100 }, canRecord)
  const [meetingId, setMeetingId] = useState('')
  const detail = useMeetingDetail(meetingId || null)
  const attendance = useAttendance(meetingId || null)
  const mutation = useReplaceAttendance()
  const [statuses, setStatuses] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!detail.data) return
    const next: Record<string, string> = {}
    for (const invitee of detail.data.invitees) next[invitee.memberId] = invitee.attendance?.status ?? 'absent'
    setStatuses(next)
  }, [detail.data])

  if (!canRecord) return <Alert tone="warning">Tu perfil no tiene permiso de asistencia.</Alert>

  return (
    <div className="space-y-3">
      <div className="toolbar-surface">
        <Select className="w-auto min-w-64" value={meetingId} onChange={(event) => setMeetingId(event.target.value)}>
          <option value="">Selecciona una reunión…</option>
          {(meetings.data?.data ?? []).map((meeting) => <option key={meeting.id} value={meeting.id}>{meeting.title} · {dateOnly(meeting.startsAt)}</option>)}
        </Select>
        {meetingId ? <Button size="sm" loading={mutation.isPending} onClick={() => mutation.mutate({ id: meetingId, input: { records: Object.entries(statuses).map(([memberId, status]) => ({ memberId, status })) } })}>Guardar asistencia</Button> : null}
      </div>
      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      {mutation.isSuccess ? <Alert tone="success">Asistencia actualizada sin duplicados.</Alert> : null}
      {meetingId ? (
        detail.isPending ? <LoadingState /> : detail.data ? (
          <Card>
            <CardHeader title="Registro de asistencia" description={`${detail.data.title} · ${statusLabel(detail.data.status)}`} icon={<Users size={16} />} />
            <div className="divide-y divide-[var(--border)]">
              {detail.data.invitees.map((invitee) => (
                <div key={invitee.memberId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
                  <span>{invitee.memberCode} · {invitee.name}</span>
                  <Select className="h-8 w-36" value={statuses[invitee.memberId] ?? 'absent'} onChange={(event) => setStatuses((current) => ({ ...current, [invitee.memberId]: event.target.value }))}>
                    {['present', 'absent', 'late', 'justified'].map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                  </Select>
                </div>
              ))}
            </div>
          </Card>
        ) : null
      ) : <EmptyState title="Selecciona una reunión" description="La asistencia se registra por reunión y socio." />}
    </div>
  )
}

function JustificationsTab({ canReview, canRespond, canSeeAll }: { canReview: boolean; canRespond: boolean; canSeeAll: boolean }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(false)
  const [reviewing, setReviewing] = useState<Justification | null>(null)
  const data = useJustifications({ page, limit: 20, status: status || undefined })
  const columns: Array<Column<Justification>> = [
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode} · {row.meetingTitle}</p></div> },
    { key: 'explanation', header: 'Motivo', cell: (row) => <span className="block max-w-md text-xs">{row.explanation}</span> },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'approved' ? 'green' : row.status === 'rejected' ? 'red' : 'amber'}>{statusLabel(row.status)}</Badge> },
    { key: 'date', header: 'Presentada', cell: (row) => dateTime(row.submittedAt) },
    ...(canReview ? [{ key: 'action', header: '', cell: (row: Justification) => row.status === 'pending' ? <Button size="sm" variant="secondary" onClick={() => setReviewing(row)}>Revisar</Button> : null, className: 'text-right', headerClassName: 'text-right' }] : []),
  ]
  return (
    <div className="space-y-3">
      <div className="toolbar-surface">
        <Select className="w-auto min-w-40" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">Todas</option>{['pending', 'approved', 'rejected'].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}</Select>
        {canRespond ? <Button size="sm" icon={<Plus size={14} />} onClick={() => setOpen(true)}>Presentar justificación</Button> : null}
      </div>
      <Card>{data.isError ? <ErrorState message={getErrorMessage(data.error)} onRetry={() => data.refetch()} /> : <><DataTable columns={columns} rows={data.data?.data ?? []} rowKey={(row) => row.id} loading={data.isPending} emptyTitle="Sin justificaciones" /><Pagination meta={data.data?.meta} onChange={setPage} /></>}</Card>
      {open ? <JustificationDialog open={open} onClose={() => setOpen(false)} canSeeAll={canSeeAll} /> : null}
      {reviewing ? <ReviewJustificationDialog justification={reviewing} onClose={() => setReviewing(null)} /> : null}
    </div>
  )
}

function JustificationDialog({ open, onClose, canSeeAll }: { open: boolean; onClose: () => void; canSeeAll: boolean }) {
  const mutation = useCreateJustification()
  const meetings = useMeetings({ page: 1, limit: 100 }, canSeeAll)
  const myMeetings = useMyMeetings({ page: 1, limit: 100 }, !canSeeAll)
  const meetingList = canSeeAll ? meetings.data?.data ?? [] : myMeetings.data?.data ?? []
  const form = useZodForm(justificationSchema, { meetingId: '', memberId: '', explanation: '' })
  return (
    <Modal open={open} onClose={onClose} title="Presentar justificación" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={() => { const parsed = form.validate(); if (!parsed) return; mutation.mutate({ meetingId: parsed.meetingId, memberId: parsed.memberId || undefined, explanation: parsed.explanation }, { onSuccess: onClose }) }}>Enviar</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <Field label="Reunión" required error={form.errors.meetingId}><Select value={form.values.meetingId} onChange={(event) => form.setValue('meetingId', event.target.value)}><option value="">Selecciona…</option>{meetingList.map((meeting) => <option key={meeting.id} value={meeting.id}>{meeting.title}</option>)}</Select></Field>
        <Field label="Explicación" required error={form.errors.explanation}><Textarea rows={4} value={form.values.explanation} onChange={(event) => form.setValue('explanation', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function ReviewJustificationDialog({ justification, onClose }: { justification: Justification; onClose: () => void }) {
  const mutation = useReviewJustification()
  const form = useZodForm(reviewJustificationSchema, { decision: 'approve', note: '' })
  return (
    <Modal open onClose={onClose} title="Revisar justificación" description={`${justification.memberName} · ${justification.meetingTitle}`} footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={() => { const parsed = form.validate(); if (!parsed) return; mutation.mutate({ id: justification.id, input: parsed }, { onSuccess: onClose }) }}>Registrar decisión</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <p className="rounded bg-[var(--muted)] p-3 text-xs">{justification.explanation}</p>
        <FormGrid>
          <Field label="Decisión"><Select value={form.values.decision} onChange={(event) => form.setValue('decision', event.target.value)}><option value="approve">Aprobar</option><option value="reject">Rechazar</option></Select></Field>
        </FormGrid>
        <Field label="Nota" required error={form.errors.note}><Textarea rows={3} value={form.values.note} onChange={(event) => form.setValue('note', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function FinesTab({ canReview, canApprove, canCollect, canSeeAll }: { canReview: boolean; canApprove: boolean; canCollect: boolean; canSeeAll: boolean }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [meetingId, setMeetingId] = useState('')
  const [rulesOpen, setRulesOpen] = useState(false)
  const [paying, setPaying] = useState<Fine | null>(null)
  const [exempting, setExempting] = useState<Fine | null>(null)
  const fines = useFines({ page, limit: 20, status: status || undefined, meetingId: meetingId || undefined })
  const meetings = useMeetings({ page: 1, limit: 100 }, canSeeAll)
  const rules = useFineRules()
  const generate = useGenerateFines()
  const approve = useApproveFine()

  const columns: Array<Column<Fine>> = [
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode} · {row.meetingTitle}</p></div> },
    { key: 'amount', header: 'Monto', cell: (row) => <div><p className="font-semibold tabular-nums">{money(row.amount)}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">Pagado {money(row.paidAmount)}</p></div>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'paid' ? 'green' : row.status === 'waived' ? 'gray' : row.status === 'approved' ? 'blue' : 'amber'}>{statusLabel(row.status)}</Badge> },
    { key: 'date', header: 'Creada', cell: (row) => dateOnly(row.createdAt) },
    { key: 'action', header: '', cell: (row) => (
      <div className="flex flex-wrap justify-end gap-1">
        {canApprove && ['proposed', 'pending_approval'].includes(row.status) ? <Button size="sm" variant="secondary" loading={approve.isPending} onClick={() => approve.mutate({ id: row.id, input: {} })}>Aprobar</Button> : null}
        {canApprove && !['paid', 'waived', 'cancelled'].includes(row.status) ? <Button size="sm" variant="ghost" onClick={() => setExempting(row)}>Exonerar</Button> : null}
        {canCollect && row.status === 'approved' ? <Button size="sm" onClick={() => setPaying(row)}>Cobrar</Button> : null}
      </div>
    ), className: 'text-right', headerClassName: 'text-right' },
  ]

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Política" value={rules.data?.enabled ? 'Habilitada' : 'Deshabilitada'} icon={<Gavel size={15} />} tone={rules.data?.enabled ? 'green' : 'amber'} hint={rules.data ? `Multa ${money(rules.data.fineAmount)}` : undefined} />
        <StatCard label="Justificación" value={`${rules.data?.justificationDays ?? 0} días`} tone="blue" icon={<CalendarDays size={15} />} />
        <StatCard label="Aprobación" value={rules.data?.requiresApproval ? 'Requerida' : 'Automática'} tone="violet" icon={<ShieldCheck size={15} />} />
      </div>
      <div className="toolbar-surface">
        <Select className="w-auto min-w-44" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">Todas las multas</option>{['proposed', 'pending_approval', 'approved', 'waived', 'paid', 'cancelled'].map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}</Select>
        {canReview ? <Select className="w-auto min-w-56" value={meetingId} onChange={(event) => setMeetingId(event.target.value)}><option value="">Todas las reuniones</option>{(meetings.data?.data ?? []).map((meeting) => <option key={meeting.id} value={meeting.id}>{meeting.title}</option>)}</Select> : null}
        {canReview && meetingId ? <Button size="sm" variant="secondary" loading={generate.isPending} onClick={() => generate.mutate({ meetingId, input: { generateFines: true, includeLate: false } })}>Generar multas</Button> : null}
        {canApprove ? <Button size="sm" variant="secondary" onClick={() => setRulesOpen(true)}>Editar reglas</Button> : null}
      </div>
      {generate.isError ? <Alert tone="error">{getErrorMessage(generate.error)}</Alert> : null}
      {approve.isError ? <Alert tone="error">{getErrorMessage(approve.error)}</Alert> : null}
      <Card>
        {fines.isError ? <ErrorState message={getErrorMessage(fines.error)} onRetry={() => fines.refetch()} /> : <><DataTable columns={columns} rows={fines.data?.data ?? []} rowKey={(row) => row.id} loading={fines.isPending} emptyTitle="Sin multas" /><Pagination meta={fines.data?.meta} onChange={setPage} /></>}
      </Card>
      {rulesOpen && rules.data ? <FineRulesDialog rules={rules.data} onClose={() => setRulesOpen(false)} /> : null}
      {paying ? <PayFineDialog fine={paying} onClose={() => setPaying(null)} /> : null}
      {exempting ? <ExemptFineDialog fine={exempting} onClose={() => setExempting(null)} /> : null}
    </div>
  )
}

function FineRulesDialog({ rules, onClose }: { rules: FineRules; onClose: () => void }) {
  const mutation = useUpdateFineRules()
  const form = useZodForm(fineRulesSchema, {
    enabled: rules.enabled,
    fineAmount: rules.fineAmount,
    mandatoryMeetingTypes: rules.mandatoryMeetingTypes.join(', '),
    justificationDays: String(rules.justificationDays),
    requiresApproval: rules.requiresApproval,
  })
  return (
    <Modal open onClose={onClose} title="Reglas de multas" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={() => { const parsed = form.validate(); if (!parsed) return; mutation.mutate({ enabled: parsed.enabled, fineAmount: parsed.fineAmount, mandatoryMeetingTypes: parsed.mandatoryMeetingTypes.split(',').map((item) => item.trim()).filter(Boolean), justificationDays: parsed.justificationDays, requiresApproval: parsed.requiresApproval }, { onSuccess: onClose }) }}>Guardar</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <Field label="Habilitadas"><Select value={form.values.enabled ? 'true' : 'false'} onChange={(event) => form.setValue('enabled', event.target.value === 'true')}><option value="false">No</option><option value="true">Sí</option></Select></Field>
        <Field label="Monto" error={form.errors.fineAmount}><Input value={form.values.fineAmount} onChange={(event) => form.setValue('fineAmount', event.target.value)} /></Field>
        <Field label="Tipos obligatorios" hint="Separados por coma."><Input value={form.values.mandatoryMeetingTypes} onChange={(event) => form.setValue('mandatoryMeetingTypes', event.target.value)} /></Field>
        <Field label="Días para justificar"><Input type="number" value={form.values.justificationDays} onChange={(event) => form.setValue('justificationDays', event.target.value)} /></Field>
        <Field label="Requiere aprobación"><Select value={form.values.requiresApproval ? 'true' : 'false'} onChange={(event) => form.setValue('requiresApproval', event.target.value === 'true')}><option value="true">Sí</option><option value="false">No</option></Select></Field>
      </div>
    </Modal>
  )
}

function PayFineDialog({ fine, onClose }: { fine: Fine; onClose: () => void }) {
  const mutation = usePayFine()
  const form = useZodForm(payFineSchema, { amount: fine.pendingAmount, method: 'cash', paidAt: todayIso(), externalReference: '' })
  return (
    <Modal open onClose={onClose} title="Cobrar multa" description={`${fine.memberName} · pendiente ${money(fine.pendingAmount)}`} footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={() => { const parsed = form.validate(); if (!parsed) return; mutation.mutate({ id: fine.id, input: { amount: parsed.amount, method: parsed.method, paidAt: parsed.paidAt || undefined, externalReference: parsed.externalReference || undefined } }, { onSuccess: onClose }) }}>Registrar pago</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <FormGrid>
          <Field label="Monto" required error={form.errors.amount}><Input value={form.values.amount} onChange={(event) => form.setValue('amount', event.target.value)} /></Field>
          <Field label="Método"><Select value={form.values.method} onChange={(event) => form.setValue('method', event.target.value)}>{['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other'].map((method) => <option key={method} value={method}>{statusLabel(method)}</option>)}</Select></Field>
          <Field label="Fecha"><Input type="date" value={form.values.paidAt} onChange={(event) => form.setValue('paidAt', event.target.value)} /></Field>
          <Field label="Referencia"><Input value={form.values.externalReference} onChange={(event) => form.setValue('externalReference', event.target.value)} /></Field>
        </FormGrid>
      </div>
    </Modal>
  )
}

function ExemptFineDialog({ fine, onClose }: { fine: Fine; onClose: () => void }) {
  const mutation = useExemptFine()
  const form = useZodForm(exemptFineSchema, { reason: '' })
  return (
    <Modal open onClose={onClose} title="Exonerar multa" description={`${fine.memberName} · ${money(fine.pendingAmount)}`} footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={() => { const parsed = form.validate(); if (!parsed) return; mutation.mutate({ id: fine.id, input: parsed }, { onSuccess: onClose }) }}>Exonerar</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <Field label="Motivo" required error={form.errors.reason}><Textarea rows={3} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}
