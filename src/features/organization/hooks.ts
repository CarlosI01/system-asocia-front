import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { organizationApi } from '@/features/organization/api'
import { useQueryScope } from '@/lib/queryScope'

export const organizationKeys = {
  all: (scope: string) => ['organization', scope] as const,
  current: (scope: string) => [...organizationKeys.all(scope), 'current'] as const,
  settings: (scope: string) => [...organizationKeys.all(scope), 'settings'] as const,
  roles: (scope: string) => [...organizationKeys.all(scope), 'roles'] as const,
  permissions: (scope: string) => [...organizationKeys.all(scope), 'permissions'] as const,
  memberRoles: (scope: string, memberId: string) => [...organizationKeys.all(scope), 'member-roles', memberId] as const,
}

export function useOrganization() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: organizationKeys.current(scope),
    queryFn: ({ signal }) => organizationApi.getCurrent(signal),
    select: (response) => response.data,
  })
}

export function useOrganizationSettings() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: organizationKeys.settings(scope),
    queryFn: ({ signal }) => organizationApi.getSettings(signal),
    select: (response) => response.data,
  })
}

export function useRoles() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: organizationKeys.roles(scope),
    queryFn: ({ signal }) => organizationApi.listRoles(signal),
    select: (response) => response.data,
  })
}

export function usePermissions() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: organizationKeys.permissions(scope),
    queryFn: ({ signal }) => organizationApi.listPermissions(signal),
    select: (response) => response.data,
  })
}

export function useMemberRoles(memberId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: organizationKeys.memberRoles(scope, memberId ?? 'none'),
    queryFn: ({ signal }) => organizationApi.getMemberRoles(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(memberId),
  })
}

export function useUpdateOrganization() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => organizationApi.updateCurrent(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: organizationKeys.current(scope) })
      void client.invalidateQueries({ queryKey: organizationKeys.settings(scope) })
    },
  })
}

export function useUpdateOrganizationSettings() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => organizationApi.updateSettings(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: organizationKeys.settings(scope) })
      void client.invalidateQueries({ queryKey: organizationKeys.current(scope) })
    },
  })
}

export function useSetMemberRoles() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({ memberId, input }: { memberId: string; input: { roleCodes: string[]; reason?: string } }) =>
      organizationApi.setMemberRoles(memberId, input),
    onSuccess: (_data, variables) => {
      void client.invalidateQueries({ queryKey: organizationKeys.memberRoles(scope, variables.memberId) })
      void client.invalidateQueries({ queryKey: organizationKeys.roles(scope) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
    },
  })
}
