import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { profitDistributionApi } from '@/features/profit-distributions/api'
import { useQueryScope } from '@/lib/queryScope'
import { newIdempotencyKey } from '@/lib/idempotency'

export const profitDistributionKeys = {
  all: (scope: string) => ['profit-distributions', scope] as const,
  list: (scope: string, params: Record<string, unknown>) =>
    [...profitDistributionKeys.all(scope), 'list', params] as const,
  detail: (scope: string, batchId: string) =>
    [...profitDistributionKeys.all(scope), 'detail', batchId] as const,
}

export function useProfitDistributions(params: { period?: string; page: number; limit: number }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: profitDistributionKeys.list(scope, params),
    queryFn: ({ signal }) => profitDistributionApi.list(params, signal),
  })
}

export function useProfitDistribution(batchId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: profitDistributionKeys.detail(scope, batchId ?? 'none'),
    queryFn: ({ signal }) => profitDistributionApi.get(batchId!, signal),
    select: (response) => response.data,
    enabled: Boolean(batchId),
  })
}

export function usePreviewProfitDistribution() {
  return useMutation({
    mutationFn: (input: { period: string; totalAmount: string }) =>
      profitDistributionApi.preview(input),
  })
}

export function useCreateProfitDistribution() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: { period: string; totalAmount: string; notes?: string }
      idempotencyKey?: string
    }) =>
      profitDistributionApi.create(
        input,
        idempotencyKey ?? newIdempotencyKey('profit-distribution'),
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: profitDistributionKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['savings', scope] })
      void client.invalidateQueries({ queryKey: ['credit', scope] })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
    },
  })
}
