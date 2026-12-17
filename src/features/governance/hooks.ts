import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { governanceApi } from '@/features/governance/api'
import { useQueryScope } from '@/lib/queryScope'
import { newIdempotencyKey } from '@/lib/idempotency'

export const governanceKeys = {
  all: (scope: string) => ['governance', scope] as const,
  activities: (scope: string, params: Record<string, unknown>) => [...governanceKeys.all(scope), 'activities', params] as const,
  meetings: (scope: string, params: Record<string, unknown>) => [...governanceKeys.all(scope), 'meetings', params] as const,
  myMeetings: (scope: string, params: Record<string, unknown>) => [...governanceKeys.all(scope), 'my-meetings', params] as const,
  meeting: (scope: string, id: string) => [...governanceKeys.all(scope), 'meeting', id] as const,
  attendance: (scope: string, id: string) => [...governanceKeys.all(scope), 'attendance', id] as const,
  justifications: (scope: string, params: Record<string, unknown>) => [...governanceKeys.all(scope), 'justifications', params] as const,
  fines: (scope: string, params: Record<string, unknown>) => [...governanceKeys.all(scope), 'fines', params] as const,
  fineRules: (scope: string) => [...governanceKeys.all(scope), 'fine-rules'] as const,
}

export function useActivities(params: { page: number; limit: number; status?: string; priority?: string; search?: string }) {
  const scope = useQueryScope()
  return useQuery({ queryKey: governanceKeys.activities(scope, params), queryFn: ({ signal }) => governanceApi.activities(params, signal) })
}

export function useMeetings(params: { page: number; limit: number; status?: string; search?: string }, enabled = true) {
  const scope = useQueryScope()
  return useQuery({ queryKey: governanceKeys.meetings(scope, params), queryFn: ({ signal }) => governanceApi.meetings(params, signal), enabled })
}

export function useMyMeetings(params: { page: number; limit: number }, enabled = true) {
  const scope = useQueryScope()
  return useQuery({ queryKey: governanceKeys.myMeetings(scope, params), queryFn: ({ signal }) => governanceApi.myMeetings(params, signal), enabled })
}

export function useMeetingDetail(meetingId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: governanceKeys.meeting(scope, meetingId ?? 'none'),
    queryFn: ({ signal }) => governanceApi.meeting(meetingId!, signal),
    select: (response) => response.data,
    enabled: Boolean(meetingId),
  })
}

export function useAttendance(meetingId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: governanceKeys.attendance(scope, meetingId ?? 'none'),
    queryFn: ({ signal }) => governanceApi.attendance(meetingId!, signal),
    select: (response) => response.data,
    enabled: Boolean(meetingId),
  })
}

export function useJustifications(params: { page: number; limit: number; status?: string; meetingId?: string; memberId?: string }) {
  const scope = useQueryScope()
  return useQuery({ queryKey: governanceKeys.justifications(scope, params), queryFn: ({ signal }) => governanceApi.justifications(params, signal) })
}

export function useFines(params: { page: number; limit: number; status?: string; meetingId?: string; memberId?: string }) {
  const scope = useQueryScope()
  return useQuery({ queryKey: governanceKeys.fines(scope, params), queryFn: ({ signal }) => governanceApi.fines(params, signal) })
}

export function useFineRules() {
  const scope = useQueryScope()
  return useQuery({ queryKey: governanceKeys.fineRules(scope), queryFn: ({ signal }) => governanceApi.fineRules(signal), select: (response) => response.data })
}

function useInvalidateGovernance() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return () => {
    void client.invalidateQueries({ queryKey: governanceKeys.all(scope) })
    void client.invalidateQueries({ queryKey: ['dashboard', scope] })
    void client.invalidateQueries({ queryKey: ['treasury', scope] })
  }
}

export function useCreateActivity() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => governanceApi.createActivity(input), onSuccess: invalidate })
}
export function useSetActivityStatus() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { status: string; note?: string } }) => governanceApi.setActivityStatus(id, input), onSuccess: invalidate })
}
export function useCreateMeeting() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => governanceApi.createMeeting(input), onSuccess: invalidate })
}
export function usePublishMeeting() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: (meetingId: string) => governanceApi.publishMeeting(meetingId), onSuccess: invalidate })
}
export function useCancelMeeting() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { reason: string } }) => governanceApi.cancelMeeting(id, input), onSuccess: invalidate })
}
export function useCloseMeeting() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: Record<string, unknown> }) => governanceApi.closeMeeting(id, input), onSuccess: invalidate })
}
export function useRespondMeeting() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: Record<string, unknown> }) => governanceApi.respondMeeting(id, input), onSuccess: invalidate })
}
export function useReplaceAttendance() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { records: Array<{ memberId: string; status: string; note?: string }> } }) => governanceApi.replaceAttendance(id, input), onSuccess: invalidate })
}
export function useCreateJustification() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => governanceApi.createJustification(input), onSuccess: invalidate })
}
export function useReviewJustification() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { decision: 'approve' | 'reject'; note: string } }) => governanceApi.reviewJustification(id, input), onSuccess: invalidate })
}
export function useGenerateFines() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ meetingId, input }: { meetingId: string; input: Record<string, unknown> }) => governanceApi.generateFines(meetingId, input), onSuccess: invalidate })
}
export function useApproveFine() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { note?: string } }) => governanceApi.approveFine(id, input), onSuccess: invalidate })
}
export function useExemptFine() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { reason: string } }) => governanceApi.exemptFine(id, input), onSuccess: invalidate })
}
export function usePayFine() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: Record<string, unknown> }) => governanceApi.payFine(id, input, newIdempotencyKey('fine-payment')), onSuccess: invalidate })
}
export function useUpdateFineRules() {
  const invalidate = useInvalidateGovernance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => governanceApi.updateFineRules(input), onSuccess: invalidate })
}
