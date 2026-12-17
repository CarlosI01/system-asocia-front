import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { treasuryApi } from '@/features/treasury/api'
import { useQueryScope } from '@/lib/queryScope'
import { newIdempotencyKey } from '@/lib/idempotency'

export const treasuryKeys = {
  all: (scope: string) => ['treasury', scope] as const,
  funds: (scope: string) => [...treasuryKeys.all(scope), 'funds'] as const,
  summary: (scope: string, period: string) => [...treasuryKeys.all(scope), 'summary', period] as const,
  movements: (scope: string, fund: string, params: Record<string, unknown>) => [...treasuryKeys.all(scope), 'movements', fund, params] as const,
  ledger: (scope: string, params: Record<string, unknown>) => [...treasuryKeys.all(scope), 'ledger', params] as const,
}

export function useFunds() {
  const scope = useQueryScope()
  return useQuery({ queryKey: treasuryKeys.funds(scope), queryFn: ({ signal }) => treasuryApi.funds(signal) })
}

export function useTreasurySummary(period: string) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: treasuryKeys.summary(scope, period),
    queryFn: ({ signal }) => treasuryApi.summary(period, signal),
    select: (response) => response.data,
  })
}

export function useFundMovements(fund: string, params: { page: number; limit: number; from?: string; to?: string }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: treasuryKeys.movements(scope, fund, params),
    queryFn: ({ signal }) => treasuryApi.movements(fund, params, signal),
    enabled: Boolean(fund),
  })
}

export function useLedger(params: {
  page: number
  limit: number
  fund?: string
  from?: string
  to?: string
  sourceType?: string
  memberId?: string
  accountCode?: string
  sort?: string
}) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: treasuryKeys.ledger(scope, params),
    queryFn: ({ signal }) => treasuryApi.ledger(params, signal),
  })
}

export function useCreateMovement() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: Record<string, unknown>; idempotencyKey?: string }) =>
      treasuryApi.createMovement(input, idempotencyKey ?? newIdempotencyKey('treasury')),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: treasuryKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['savings', scope] })
    },
  })
}
