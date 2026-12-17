import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type GovernanceActivity = {
  id: string
  meetingId: string | null
  title: string
  detail: string | null
  ownerMemberId: string | null
  owner: { memberId: string; memberCode: string; name: string } | null
  startsAt: string | null
  dueAt: string | null
  priority: string
  status: string
  createdBy: string | null
  createdAt: string | null
  assignees: Array<{ memberId: string; memberCode: string; name: string }>
}

export type GovernanceMeeting = {
  id: string
  title: string
  meetingType: string
  startsAt: string | null
  endsAt: string | null
  mode: string
  location: string | null
  status: string
  publishedAt: string | null
  createdAt: string | null
  updatedAt: string | null
  version: string | null
  organizer: { memberId: string; memberCode: string; name: string } | null
  inviteeCount: number
  attendanceCount: number
  responseCount: number
  myResponse?: string | null
  myAttendance?: string | null
  description?: string | null
  agenda?: unknown
  confirmationDeadline?: string | null
}

export type AttendanceRecord = {
  id: string
  meetingId: string
  memberId: string
  memberCode: string | null
  memberName: string | null
  status: string
  note: string | null
  recordedBy: string | null
  recordedAt: string | null
}

export type Justification = {
  id: string
  meetingId: string
  meetingTitle: string | null
  memberId: string
  memberCode: string | null
  memberName: string | null
  explanation: string
  fileId: string | null
  status: string
  submittedAt: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNote: string | null
}

export type Fine = {
  id: string
  finePolicyId: string | null
  finePolicyVersion: number | null
  meetingId: string
  meetingTitle: string | null
  meetingType: string | null
  meetingStartsAt: string | null
  memberId: string
  memberCode: string | null
  memberName: string | null
  justificationId: string | null
  amount: string
  paidAmount: string
  pendingAmount: string
  status: string
  reason: string | null
  proposedBy: string | null
  approvedBy: string | null
  approvedAt: string | null
  createdAt: string | null
}

export type FineRules = {
  id: string | null
  associationId: string
  version: number | null
  enabled: boolean
  fineAmount: string
  mandatoryMeetingTypes: string[]
  justificationDays: number
  requiresApproval: boolean
  effectiveFrom: string | null
  effectiveTo: string | null
  approvedBy: string | null
}

export type MeetingDetail = GovernanceMeeting & {
  description: string | null
  agenda: unknown
  confirmationDeadline: string | null
  invitees: Array<{
    memberId: string
    memberCode: string
    name: string
    invitedAt: string | null
    response: { response: string; note: string | null; respondedAt: string | null } | null
    attendance: { status: string; note: string | null; recordedAt: string | null } | null
    justification: Justification | null
    fine: Fine | null
  }>
  attendance: AttendanceRecord[]
  justifications: Justification[]
  fines: Fine[]
  minutes: { id: string; text: string; isPublicToInvitees: boolean; approvedAt: string | null; publishedAt: string | null } | null
  agreements: Array<{ id: string; title: string; detail: string | null; dueOn: string | null; status: string }>
  documents: Array<{ id: string; fileId: string; visibleToInvitees: boolean }>
}

export const governanceApi = {
  activities(params: { page: number; limit: number; status?: string; priority?: string; search?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<GovernanceActivity[]> & { meta: PaginationMeta }>('/governance/activities', { query: params, signal })
  },
  createActivity(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<GovernanceActivity>>('/governance/activities', input)
  },
  setActivityStatus(activityId: string, input: { status: string; note?: string }) {
    return apiClient.post<ApiEnvelope<GovernanceActivity>>(`/governance/activities/${activityId}/status`, input)
  },
  meetings(params: { page: number; limit: number; status?: string; search?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<GovernanceMeeting[]> & { meta: PaginationMeta }>('/governance/meetings', { query: params, signal })
  },
  myMeetings(params: { page: number; limit: number }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<GovernanceMeeting[]> & { meta: PaginationMeta }>('/meetings', { query: params, signal })
  },
  meeting(meetingId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<MeetingDetail>>(`/governance/meetings/${meetingId}`, { signal })
  },
  createMeeting(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<MeetingDetail>>('/governance/meetings', input)
  },
  publishMeeting(meetingId: string) {
    return apiClient.post<ApiEnvelope<MeetingDetail>>(`/governance/meetings/${meetingId}/publish`)
  },
  cancelMeeting(meetingId: string, input: { reason: string }) {
    return apiClient.post<ApiEnvelope<MeetingDetail>>(`/governance/meetings/${meetingId}/cancel`, input)
  },
  closeMeeting(meetingId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<MeetingDetail>>(`/governance/meetings/${meetingId}/close`, input)
  },
  respondMeeting(meetingId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<MeetingDetail>>(`/meetings/${meetingId}/responses`, input)
  },
  attendance(meetingId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<AttendanceRecord[]>>(`/governance/meetings/${meetingId}/attendance`, { signal })
  },
  replaceAttendance(meetingId: string, input: { records: Array<{ memberId: string; status: string; note?: string }> }) {
    return apiClient.put<ApiEnvelope<AttendanceRecord[]>>(`/governance/meetings/${meetingId}/attendance`, input)
  },
  justifications(params: { page: number; limit: number; status?: string; meetingId?: string; memberId?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<Justification[]> & { meta: PaginationMeta }>('/governance/justifications', { query: params, signal })
  },
  createJustification(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<Justification>>('/governance/justifications', input)
  },
  reviewJustification(justificationId: string, input: { decision: 'approve' | 'reject'; note: string }) {
    return apiClient.post<ApiEnvelope<Justification>>(`/governance/justifications/${justificationId}/review`, input)
  },
  fines(params: { page: number; limit: number; status?: string; meetingId?: string; memberId?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<Fine[]> & { meta: PaginationMeta }>('/fines', { query: params, signal })
  },
  generateFines(meetingId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<Fine[]>>(`/governance/meetings/${meetingId}/fines/generate`, input)
  },
  approveFine(fineId: string, input: { note?: string }) {
    return apiClient.post<ApiEnvelope<Fine>>(`/fines/${fineId}/approve`, input)
  },
  exemptFine(fineId: string, input: { reason: string }) {
    return apiClient.post<ApiEnvelope<Fine>>(`/fines/${fineId}/exempt`, input)
  },
  payFine(fineId: string, input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<Fine>>(`/fines/${fineId}/pay`, input, { idempotencyKey })
  },
  fineRules(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<FineRules>>('/governance/fine-rules', { signal })
  },
  updateFineRules(input: Record<string, unknown>) {
    return apiClient.put<ApiEnvelope<FineRules>>('/governance/fine-rules', input)
  },
}
