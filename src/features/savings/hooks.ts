import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  savingsApi,
  type AccountMovementInput,
  type VoluntaryWithdrawalInput,
} from '@/features/savings/api'
import { useQueryScope } from '@/lib/queryScope'
import { newIdempotencyKey } from '@/lib/idempotency'

export const savingsKeys = {
  all: (scope: string) => ['savings', scope] as const,
  obligations: (scope: string, params: Record<string, unknown>) => [...savingsKeys.all(scope), 'obligations', params] as const,
  member: (scope: string, memberId: string) => [...savingsKeys.all(scope), 'member', memberId] as const,
  statement: (scope: string, memberId: string, params: Record<string, unknown>) =>
    [...savingsKeys.all(scope), 'statement', memberId, params] as const,
  receipt: (scope: string, receiptId: string) => [...savingsKeys.all(scope), 'receipt', receiptId] as const,
  voluntaryFund: (scope: string) => [...savingsKeys.all(scope), 'voluntary-fund'] as const,
}

export function useSavingsObligations(params: {
  period?: string
  status?: string
  memberId?: string
  search?: string
  page: number
  limit: number
}) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: savingsKeys.obligations(scope, params),
    queryFn: ({ signal }) => savingsApi.listObligations(params, signal),
  })
}

export function useMemberSavings(memberId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: savingsKeys.member(scope, memberId ?? 'none'),
    queryFn: ({ signal }) => savingsApi.memberSavings(memberId!, signal),
    select: (response) => response.data,
    enabled: Boolean(memberId),
  })
}

export function useSavingsStatement(
  memberId: string | null,
  params: { from?: string; to?: string; accountType?: string; page: number; limit: number },
) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: savingsKeys.statement(scope, memberId ?? 'none', params),
    queryFn: ({ signal }) => savingsApi.statement(memberId!, params, signal),
    enabled: Boolean(memberId),
  })
}

export function useContributionReceipt(receiptId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: savingsKeys.receipt(scope, receiptId ?? 'none'),
    queryFn: ({ signal }) => savingsApi.receipt(receiptId!, signal),
    select: (response) => response.data,
    enabled: Boolean(receiptId),
  })
}

export function useCreateContribution() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: Record<string, unknown>; idempotencyKey?: string }) =>
      savingsApi.createContribution(input, idempotencyKey ?? newIdempotencyKey('contribution')),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: savingsKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useCreateAccountMovement() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: AccountMovementInput
      idempotencyKey?: string
    }) =>
      savingsApi.createAccountMovement(
        input,
        idempotencyKey ?? newIdempotencyKey(`account-movement-${input.accountType}`),
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: savingsKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['profit-distributions', scope] })
      void client.invalidateQueries({ queryKey: ['credit', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useVoluntaryFund(enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: savingsKeys.voluntaryFund(scope),
    queryFn: ({ signal }) => savingsApi.voluntaryFund(signal),
    enabled,
  })
}

export function useCreateVoluntaryMovement() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({
      direction,
      input,
      idempotencyKey,
    }: {
      direction: 'deposit' | 'withdrawal'
      input: Record<string, unknown>
      idempotencyKey?: string
    }) =>
      direction === 'deposit'
        ? savingsApi.createVoluntaryDeposit(
            input,
            idempotencyKey ?? newIdempotencyKey('voluntary-deposit'),
          )
        : savingsApi.createVoluntaryWithdrawal(
            input,
            idempotencyKey ?? newIdempotencyKey('voluntary-withdrawal'),
          ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: savingsKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['credit', scope] })
      void client.invalidateQueries({ queryKey: ['profit-distributions', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

/**
 * Retiro del Fondo Voluntario con validaciones contables completas.
 * Al guardar invalida el fondo, extractos, saldos del socio, tesorería,
 * dashboard y crédito para que la tabla y los KPIs se refresquen de inmediato.
 */
export function useCreateVoluntaryWithdrawal() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: VoluntaryWithdrawalInput
      idempotencyKey?: string
    }) =>
      savingsApi.voluntaryWithdrawal(
        input,
        idempotencyKey ?? newIdempotencyKey('voluntary-withdrawal'),
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: savingsKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['credit', scope] })
      void client.invalidateQueries({ queryKey: ['profit-distributions', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}

export function useReverseContribution() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: ({ receiptId, input }: { receiptId: string; input: Record<string, unknown> }) =>
      savingsApi.reverseContribution(receiptId, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: savingsKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['members', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}
