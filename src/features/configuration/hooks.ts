import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { configurationApi } from '@/features/configuration/api'
import { useQueryScope } from '@/lib/queryScope'

export const configurationKeys = {
  all: (scope: string) => ['configuration', scope] as const,
  current: (scope: string) => [...configurationKeys.all(scope), 'current'] as const,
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
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => configurationApi.update(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: configurationKeys.current(scope) })
      void client.invalidateQueries({ queryKey: ['savings', scope] })
      void client.invalidateQueries({ queryKey: ['organization', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['credit', scope] })
      void client.invalidateQueries({ queryKey: ['secretariat', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
    },
  })
}
