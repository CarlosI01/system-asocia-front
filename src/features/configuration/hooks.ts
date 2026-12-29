import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  configurationApi,
  type CommitteeMemberInput,
} from '@/features/configuration/api'
import { useQueryScope } from '@/lib/queryScope'

export const configurationKeys = {
  all: (scope: string) => ['configuration', scope] as const,
  current: (scope: string) => [...configurationKeys.all(scope), 'current'] as const,
  committeeMembers: (scope: string) => [...configurationKeys.all(scope), 'committee-members'] as const,
}

function useInvalidateConfiguration() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return () => {
    void client.invalidateQueries({ queryKey: configurationKeys.current(scope) })
    void client.invalidateQueries({ queryKey: configurationKeys.committeeMembers(scope) })
    void client.invalidateQueries({ queryKey: ['agro', 'configuration'] })
    void client.invalidateQueries({ queryKey: ['agro'] })
    void client.invalidateQueries({ queryKey: ['savings', scope] })
    void client.invalidateQueries({ queryKey: ['organization', scope] })
    void client.invalidateQueries({ queryKey: ['dashboard', scope] })
    void client.invalidateQueries({ queryKey: ['credit', scope] })
    void client.invalidateQueries({ queryKey: ['secretariat', scope] })
    void client.invalidateQueries({ queryKey: ['members', scope] })
  }
}

export function useConfiguration() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: configurationKeys.current(scope),
    queryFn: ({ signal }) => configurationApi.get(signal),
    select: (response) => response.data,
  })
}

export function useUpdateConfiguration() {
  const invalidate = useInvalidateConfiguration()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => configurationApi.update(input),
    onSuccess: invalidate,
  })
}

export function useCommitteeMembers() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: configurationKeys.committeeMembers(scope),
    queryFn: ({ signal }) => configurationApi.committeeMembers(signal),
    select: (response) => response.data,
  })
}

export function useCreateCommitteeMember() {
  const invalidate = useInvalidateConfiguration()
  return useMutation({
    mutationFn: (input: CommitteeMemberInput) => configurationApi.createCommitteeMember(input),
    onSuccess: invalidate,
  })
}

export function useUpdateCommitteeMember() {
  const invalidate = useInvalidateConfiguration()
  return useMutation({
    mutationFn: ({
      index,
      input,
    }: {
      index: number
      input: Partial<CommitteeMemberInput> & { reason?: string }
    }) => configurationApi.updateCommitteeMember(index, input),
    onSuccess: invalidate,
  })
}

export function useDeleteCommitteeMember() {
  const invalidate = useInvalidateConfiguration()
  return useMutation({
    mutationFn: (index: number) => configurationApi.deleteCommitteeMember(index),
    onSuccess: invalidate,
  })
}
