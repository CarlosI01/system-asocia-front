import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adminExpensesApi,
  type CreateAdminExpenseInput,
} from '@/features/management/adminExpensesApi'
import { useQueryScope } from '@/lib/queryScope'

export const adminExpensesKeys = {
  all: (scope: string) => ['admin-expenses', scope] as const,
}

export function useAdminExpenses() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: adminExpensesKeys.all(scope),
    queryFn: ({ signal }) => adminExpensesApi.list(signal),
  })
}

export function useCreateAdminExpense() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: CreateAdminExpenseInput) => adminExpensesApi.create(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: adminExpensesKeys.all(scope) })
      void client.invalidateQueries({ queryKey: ['dashboard', scope] })
      void client.invalidateQueries({ queryKey: ['treasury', scope] })
      void client.invalidateQueries({ queryKey: ['agro'] })
    },
  })
}
