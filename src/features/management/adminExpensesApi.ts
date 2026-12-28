import { apiClient } from '@/lib/apiClient'

export type AdminExpenseSummary = {
  totalCollected: string
  totalSpent: string
  availableBalance: string
  movementsCount: number
}

export type AdminExpenseMovement = {
  id: string
  expenseDate: string
  concept: string
  amount: string
  responsible: string
  note: string | null
  journalEntryId: string | null
  journalEntryNumber: string | null
  createdAt: string
}

export type AdminExpensesResponse = {
  data: AdminExpenseMovement[]
  summary: AdminExpenseSummary
  traceId?: string
}

export type CreateAdminExpenseInput = {
  expenseDate: string
  concept: string
  amount: string
  responsible: string
  note?: string | null
}

export type CreateAdminExpenseResponse = {
  data: AdminExpenseMovement
  summary: AdminExpenseSummary
  traceId?: string
}

export const adminExpensesApi = {
  list(signal?: AbortSignal) {
    return apiClient.get<AdminExpensesResponse>('/admin-expenses', { signal })
  },
  create(input: CreateAdminExpenseInput) {
    return apiClient.post<CreateAdminExpenseResponse>('/admin-expenses', input)
  },
}
