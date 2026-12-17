import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { liquidationsApi } from '@/features/liquidations/api'
import { useQueryScope } from '@/lib/queryScope'

export const liquidationKeys = {
  all: (scope: string) => ['liquidations', scope] as const,
  list: (scope: string, params: Record<string, unknown>) => [...liquidationKeys.all(scope), 'list', params] as const,
  preview: (scope: string, memberId: string) => [...liquidationKeys.all(scope), 'preview', memberId] as const,
  detail: (scope: string, id: string) => [...liquidationKeys.all(scope), 'detail', id] as const,
}

export function useLiquidationsList(params: { page: number; limit: number }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: liquidationKeys.list(scope, params),
    queryFn: ({ signal }) => liquidationsApi.list(params, signal),
  })
}

export function useLiquidationPreview(memberId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: liquidationKeys.preview(scope, memberId ?? 'none'),
    queryFn: ({ signal }) => liquidationsApi.preview(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(memberId),
  })
}

export function useLiquidationDetail(liquidationId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: liquidationKeys.detail(scope, liquidationId ?? 'none'),
    queryFn: ({ signal }) => liquidationsApi.get(liquidationId!, signal),
    select: (response) => response.data,
    enabled: Boolean(liquidationId),
  })
}

export function useExecuteLiquidation(memberId: string) {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => liquidationsApi.execute(memberId, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: liquidationKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['savings', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['governance', scope] })
    },
  })
}
