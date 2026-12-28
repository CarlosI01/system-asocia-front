import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  membersApi,
  type MemberListFilters,
  type UploadMemberDocumentInput,
} from '@/features/members/api'
import { useQueryScope } from '@/lib/queryScope'

export const memberKeys = {
  all: (scope: string) => ['members', scope] as const,
  list: (scope: string, filters: MemberListFilters) => [...memberKeys.all(scope), 'list', filters] as const,
  detail: (scope: string, memberId: string) => [...memberKeys.all(scope), 'detail', memberId] as const,
  savingsHistory: (scope: string, memberId: string) =>
    [...memberKeys.all(scope), 'savings-history', memberId] as const,
  me: (scope: string) => [...memberKeys.all(scope), 'me'] as const,
  initialContributionConfig: (scope: string) =>
    [...memberKeys.all(scope), 'initial-contribution-config'] as const,
}

export function useInitialContributionConfig(enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: memberKeys.initialContributionConfig(scope),
    queryFn: ({ signal }) => membersApi.initialContributionConfig(signal),
    select: (response) => response.data,
    enabled,
    staleTime: 60_000,
  })
}

export function useMembers(filters: MemberListFilters, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: memberKeys.list(scope, filters),
    queryFn: ({ signal }) => membersApi.list(filters, signal),
    enabled,
  })
}

export function useMemberDetail(memberId: string | null, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: memberKeys.detail(scope, memberId ?? 'none'),
    queryFn: ({ signal }) => membersApi.get(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(memberId) && enabled,
  })
}

export function useMemberSavingsHistory(memberId: string | null, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: memberKeys.savingsHistory(scope, memberId ?? 'none'),
    queryFn: ({ signal }) => membersApi.savingsHistory(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(memberId) && enabled,
  })
}

export function useMyMember(enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: memberKeys.me(scope),
    queryFn: ({ signal }) => membersApi.me(signal),
    select: (response) => response.data,
    enabled,
  })
}

export function useCreateMember() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => membersApi.create(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['savings', scope] })
      // Refresca el selector de "Socio gestionado" y los datos del contexto.
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useUpdateMember(memberId: string) {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => membersApi.update(memberId, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: memberKeys.detail(scope, memberId) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useResetMemberAccess(memberId: string) {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: () => membersApi.resetAccess(memberId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: memberKeys.detail(scope, memberId) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
    },
  })
}

export function useUploadMemberDocument(memberId: string) {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: UploadMemberDocumentInput) =>
      membersApi.uploadDocument(memberId, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: memberKeys.detail(scope, memberId) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
    },
  })
}

/**
 * Sube el PDF de la cédula (multipart/form-data) y refresca la ficha, el
 * listado y el selector de socio gestionado.
 */
/**
 * Sube la planilla de luz (PDF o imagen) y refresca la ficha del socio.
 */
export function useUploadPlanillaLuz() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({ memberId, file }: { memberId: string; file: File }) =>
      membersApi.uploadPlanillaLuz(memberId, file),
    onSuccess: (_response, variables) => {
      void client.invalidateQueries({ queryKey: memberKeys.detail(scope, variables.memberId) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useUploadCedulaPdf() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({ memberId, file }: { memberId: string; file: File }) =>
      membersApi.uploadCedulaPdf(memberId, file),
    onSuccess: (_response, variables) => {
      void client.invalidateQueries({ queryKey: memberKeys.detail(scope, variables.memberId) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useChangeMemberStatus(memberId: string) {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => membersApi.changeStatus(memberId, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: memberKeys.detail(scope, memberId) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}
