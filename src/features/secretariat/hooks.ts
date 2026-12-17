import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  secretariatApi,
  type CreateSecretariatMeetingInput,
  type ExonerateSecretariatFineInput,
  type PaySecretariatFineInput,
  type SecretariatAttendanceRecordInput,
  type SecretariatFinesFilters,
  type UpdateSecretariatMeetingInput,
} from '@/features/secretariat/api'
import { useQueryScope } from '@/lib/queryScope'

export const secretariatKeys = {
  all: (scope: string) => ['secretariat', scope] as const,
  members: (scope: string, search?: string, includeInactive = false) =>
    [...secretariatKeys.all(scope), 'members', search ?? '', includeInactive ? 'all' : 'active'] as const,
  certificate: (scope: string, memberId: string) => [...secretariatKeys.all(scope), 'certificate', memberId] as const,
  meetings: (scope: string) => [...secretariatKeys.all(scope), 'meetings'] as const,
  attendanceSheet: (scope: string, meetingId: string) => [...secretariatKeys.all(scope), 'sheet', meetingId] as const,
  attendance: (scope: string, meetingId: string) => [...secretariatKeys.all(scope), 'attendance', meetingId] as const,
  fines: (scope: string, filters: SecretariatFinesFilters) =>
    [
      ...secretariatKeys.all(scope),
      'fines',
      filters.memberId ?? '',
      filters.meetingId ?? '',
      filters.estado ?? '',
      filters.search ?? '',
    ] as const,
}

function useInvalidateSecretariat() {
  const scope = useQueryScope()
  const client = useQueryClient()
  return () => {
    void client.invalidateQueries({ queryKey: secretariatKeys.all(scope) })
    void client.invalidateQueries({ queryKey: ['governance', scope] })
    void client.invalidateQueries({ queryKey: ['fines', scope] })
    void client.invalidateQueries({ queryKey: ['members', scope] })
    void client.invalidateQueries({ queryKey: ['dashboard', scope] })
    void client.invalidateQueries({ queryKey: ['treasury', scope] })
  }
}

export function useSecretariatMembers(search?: string, includeInactive = false) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: secretariatKeys.members(scope, search, includeInactive),
    queryFn: ({ signal }) => secretariatApi.activeMembers(search, signal, includeInactive),
    select: (response) => response.data,
  })
}

export function useSecretariatCertificate(memberId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: secretariatKeys.certificate(scope, memberId ?? 'none'),
    queryFn: ({ signal }) => secretariatApi.certificate(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(memberId),
  })
}

export function useSecretariatMeetings() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: secretariatKeys.meetings(scope),
    queryFn: ({ signal }) => secretariatApi.meetings(signal),
    select: (response) => response.data,
  })
}

export function useCreateSecretariatMeeting() {
  const invalidate = useInvalidateSecretariat()
  return useMutation({
    mutationFn: (input: CreateSecretariatMeetingInput) => secretariatApi.createMeeting(input),
    onSuccess: () => invalidate(),
  })
}

export function useUpdateSecretariatMeeting() {
  const invalidate = useInvalidateSecretariat()
  return useMutation({
    mutationFn: ({ meetingId, input }: { meetingId: string; input: UpdateSecretariatMeetingInput }) =>
      secretariatApi.updateMeeting(meetingId, input),
    onSuccess: () => invalidate(),
  })
}

export function useCloseSecretariatMeeting() {
  const invalidate = useInvalidateSecretariat()
  return useMutation({
    mutationFn: (meetingId: string) => secretariatApi.closeMeeting(meetingId),
    onSuccess: () => invalidate(),
  })
}

export function useAttendanceSheet(meetingId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: secretariatKeys.attendanceSheet(scope, meetingId ?? 'none'),
    queryFn: ({ signal }) => secretariatApi.attendanceSheet(meetingId!, signal),
    select: (response) => response.data,
    enabled: Boolean(meetingId),
  })
}

export function useSecretariatAttendance(meetingId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: secretariatKeys.attendance(scope, meetingId ?? 'none'),
    queryFn: ({ signal }) => secretariatApi.attendance(meetingId!, signal),
    select: (response) => response.data,
    enabled: Boolean(meetingId),
  })
}

export function useSaveSecretariatAttendance(meetingId: string) {
  const scope = useQueryScope()
  const client = useQueryClient()
  const invalidate = useInvalidateSecretariat()
  return useMutation({
    mutationFn: (records: SecretariatAttendanceRecordInput[]) =>
      secretariatApi.saveAttendance(meetingId, records),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: secretariatKeys.attendance(scope, meetingId) })
      void client.invalidateQueries({ queryKey: secretariatKeys.attendanceSheet(scope, meetingId) })
      void client.invalidateQueries({ queryKey: secretariatKeys.meetings(scope) })
      invalidate()
    },
  })
}

export function useSecretariatFines(filters: SecretariatFinesFilters) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: secretariatKeys.fines(scope, filters),
    queryFn: ({ signal }) => secretariatApi.fines(filters, signal),
    select: (response) => response.data,
  })
}

export function usePaySecretariatFine() {
  const invalidate = useInvalidateSecretariat()
  return useMutation({
    mutationFn: ({
      fineId,
      input,
      idempotencyKey,
    }: {
      fineId: string
      input: PaySecretariatFineInput
      idempotencyKey?: string
    }) => secretariatApi.payFine(fineId, input, idempotencyKey),
    onSuccess: () => invalidate(),
  })
}

export function useExonerateSecretariatFine() {
  const invalidate = useInvalidateSecretariat()
  return useMutation({
    mutationFn: ({ fineId, input }: { fineId: string; input: ExonerateSecretariatFineInput }) =>
      secretariatApi.exonerateFine(fineId, input),
    onSuccess: () => invalidate(),
  })
}

export function useUploadSecretariatFile() {
  return useMutation({
    mutationFn: (file: File) => secretariatApi.uploadFile(file),
  })
}
