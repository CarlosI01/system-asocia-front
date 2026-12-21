import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope } from '@/types/api'

export type SecretariatMember = {
  id: string
  memberCode: string
  name: string
  joinedOn: string | null
  status: string
  identityType: string | null
  identityTypeLabel: string | null
  identityNumber: string | null
  identityLast4: string | null
}

export type SecretariatStoredFile = {
  id: string
  fileName: string
  contentType: string
  byteSize?: number
  url: string
}

export type SecretariatAttendanceStatus =
  | 'present'
  | 'present_substitute'
  | 'justified'
  | 'unjustified_absent'

export type SecretariatAttendance = {
  id: string
  meetingId: string
  memberId: string
  status: SecretariatAttendanceStatus | string
  note: string | null
  substituteMemberId: string | null
  substituteMember: { id: string; memberCode: string | null; name: string } | null
  justificationText: string | null
  justificationFile: SecretariatStoredFile | null
  fineId: string | null
  fineAmount: string | null
  fineStatus: string | null
  recordedBy: string
  recordedAt: string | null
  updatedAt?: string | null
}

export type SecretariatMeetingType = 'ORDINARIA' | 'EXTRAORDINARIA'
export type SecretariatMeetingEstado = 'PROGRAMADA' | 'CERRADA' | 'CANCELADA'

export type SecretariatAttendanceSummary = {
  present: number
  substitute: number
  justified: number
  unjustified: number
  total: number
}

export type SecretariatMeeting = {
  id: string
  title: string
  meetingType: string
  tipo: SecretariatMeetingType
  tipoLabel: string
  type?: string
  fecha: string
  hora: string
  startsAt: string | null
  endsAt: string | null
  mode: string
  location: string | null
  place?: string | null
  nature?: string | null
  address?: string | null
  reference?: string | null
  agendaItems?: string[]
  attendanceNote?: string | null
  issuedCity?: string | null
  issuedDate?: string | null
  signerName?: string | null
  signerRole?: string | null
  hasSecondSigner?: boolean
  secondSignerName?: string | null
  secondSignerRole?: string | null
  status: string
  estado: SecretariatMeetingEstado
  description: string | null
  fineAmount: string
  configuredFineAmount: string
  hasCustomFineAmount: boolean
  createdAt: string | null
  attendanceCount: number
  attendanceSummary: SecretariatAttendanceSummary
}

export type SecretariatMemberAttendance = SecretariatMember & {
  attendance: SecretariatAttendance | null
}

export type SecretariatCertificate = {
  certificateNumber: string
  issuedOn: string
  association: { displayName: string; legalName: string; currency: string }
  member: {
    id: string
    memberCode: string
    name: string
    identityType: string | null
    identityTypeLabel: string | null
    identityNumber: string | null
    identityLast4: string | null
    joinedOn: string | null
    status: string
  }
  isUpToDate: boolean
  statusLabel: string
  summary: {
    pendingDuesCount: number
    overdueDuesCount: number
    pendingDuesAmount: string
    pendingFinesCount: number
    pendingFinesAmount: string
    activeLoansCount: number
    loanOutstanding: string
    certificatesBalance: string
    annualSavingsBalance: string
    ordinarySavingsBalance: string
    totalSavingsBalance: string
  }
  signatures: { president: string; secretary: string }
}

export type SecretariatAttendanceSheet = {
  generatedAt: string
  association: { displayName: string; legalName: string; currency: string; timezone: string }
  meeting: SecretariatMeeting
  members: SecretariatMemberAttendance[]
}

export type SecretariatAttendanceResponse = {
  meeting: SecretariatMeeting
  members: SecretariatMemberAttendance[]
}

export type SecretariatFineEstado = 'PENDIENTE' | 'PAGADA' | 'EXONERADA'

export type SecretariatFine = {
  id: string
  meetingId: string
  meetingTitle: string
  meetingDate: string | null
  meetingStartsAt: string | null
  meetingType: string | null
  memberId: string
  memberCode: string
  memberName: string
  concepto: string
  monto: string
  montoPagado: string
  saldoPendiente: string
  estado: SecretariatFineEstado
  estadoOriginal: string
  fechaGeneracion: string | null
  fechaPago: string | null
  metodoPago: string | null
  comprobante: string | null
  numeroRecibo: string | null
  comprobanteArchivo: SecretariatStoredFile | null
  motivoExoneracion: string | null
  asistenciaEstado: string | null
  justificacionTexto: string | null
  archivoJustificacion: SecretariatStoredFile | null
}

export type SecretariatAttendanceRecordInput = {
  memberId: string
  status: string
  substituteMemberId?: string | null
  justificationText?: string | null
  justificationFileId?: string | null
  note?: string | null
}

export type CreateSecretariatMeetingInput = {
  titulo: string
  fecha: string
  hora: string
  tipo?: SecretariatMeetingType
  type?: string
  montoMulta?: string | null
  lugar?: string | null
  place?: string | null
  descripcion?: string | null
  nature?: string | null
  address?: string | null
  reference?: string | null
  agendaItems?: string[]
  attendanceNote?: string | null
  issuedCity?: string | null
  issuedDate?: string | null
  signerName?: string | null
  signerRole?: string | null
  hasSecondSigner?: boolean
  secondSignerName?: string | null
  secondSignerRole?: string | null
}

export type UpdateSecretariatMeetingInput = Partial<CreateSecretariatMeetingInput>

export type SecretariatFinesFilters = {
  memberId?: string
  meetingId?: string
  estado?: 'PENDIENTE' | 'PAGADA' | 'EXONERADA' | 'TODAS'
  search?: string
}

export type PaySecretariatFineInput = {
  monto?: string
  fechaPago: string
  metodoPago: string
  comprobante?: string | null
  comprobanteFileId?: string | null
  observacion?: string
}

export type ExonerateSecretariatFineInput = {
  motivo: string
  justificativoArchivoId?: string | null
}

export const secretariatApi = {
  activeMembers(search?: string, signal?: AbortSignal, includeInactive?: boolean) {
    return apiClient.get<ApiEnvelope<SecretariatMember[]>>('/secretariat/members', {
      query: {
        search: search || undefined,
        includeInactive: includeInactive ? '1' : undefined,
      },
      signal,
    })
  },
  certificate(memberId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SecretariatCertificate>>(`/secretariat/members/${memberId}/certificate`, { signal })
  },
  meetings(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SecretariatMeeting[]>>('/secretariat/meetings', { signal })
  },
  meeting(meetingId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SecretariatMeeting>>(`/secretariat/meetings/${meetingId}`, { signal })
  },
  createMeeting(input: CreateSecretariatMeetingInput) {
    return apiClient.post<ApiEnvelope<SecretariatMeeting>>('/secretariat/meetings', input)
  },
  updateMeeting(meetingId: string, input: UpdateSecretariatMeetingInput) {
    return apiClient.patch<ApiEnvelope<SecretariatMeeting>>(`/secretariat/meetings/${meetingId}`, input)
  },
  closeMeeting(meetingId: string) {
    return apiClient.post<ApiEnvelope<SecretariatMeeting>>(`/secretariat/meetings/${meetingId}/close`)
  },
  attendanceSheet(meetingId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SecretariatAttendanceSheet>>(
      `/secretariat/meetings/${meetingId}/attendance-sheet`,
      { signal },
    )
  },
  attendance(meetingId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SecretariatAttendanceResponse>>(
      `/secretariat/meetings/${meetingId}/attendance`,
      { signal },
    )
  },
  saveAttendance(meetingId: string, records: SecretariatAttendanceRecordInput[]) {
    return apiClient.put<ApiEnvelope<SecretariatAttendanceResponse>>(
      `/secretariat/meetings/${meetingId}/attendance`,
      { records },
    )
  },
  fines(filters: SecretariatFinesFilters, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<SecretariatFine[]>>('/secretariat/fines', {
      query: {
        memberId: filters.memberId,
        meetingId: filters.meetingId,
        estado: filters.estado,
        search: filters.search,
      },
      signal,
    })
  },
  payFine(fineId: string, input: PaySecretariatFineInput, idempotencyKey?: string) {
    return apiClient.post<ApiEnvelope<SecretariatFine>>(`/secretariat/fines/${fineId}/pay`, input, {
      idempotencyKey,
    })
  },
  exonerateFine(fineId: string, input: ExonerateSecretariatFineInput) {
    return apiClient.post<ApiEnvelope<SecretariatFine>>(`/secretariat/fines/${fineId}/exonerate`, input)
  },
  uploadFile(file: File) {
    const form = new FormData()
    form.append('file', file)
    return apiClient.post<ApiEnvelope<SecretariatStoredFile>>('/secretariat/files', form)
  },
  async fetchFileBlob(fileId: string) {
    const response = await apiClient.raw(`/secretariat/files/${fileId}`, { query: { inline: 1 } })
    return response.blob()
  },
}
