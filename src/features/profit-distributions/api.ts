import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type ProfitDistributionListItem = {
  id: string
  batchNumber: string
  period: string
  totalAmount: string
  distributedAmount: string
  totalWeight: string
  status: string
  postedAt: string | null
  allocations: number
  createdBy: string | null
}

export type ProfitDistributionListResponse = {
  data: ProfitDistributionListItem[]
  meta: PaginationMeta
  traceId?: string
}

export type ProfitDistributionAllocation = {
  id: string
  memberId: string
  memberCode: string
  memberName: string
  weightedBalance: string
  averageBalance: string
  weightRatio: string
  allocatedAmount: string
  receipt: {
    id: string
    receiptNumber: string
    medioPago: string
    capital: string
    interest: string
    penalty: string
    receivedOn: string
    status: string
  } | null
}

export type ProfitDistributionDetail = {
  id: string
  batchNumber: string
  period: string
  periodStart: string
  periodEnd: string
  daysInPeriod: number
  totalAmount: string
  distributedAmount: string
  totalWeight: string
  status: string
  notes: string | null
  createdAt: string
  postedAt: string | null
  createdBy: string | null
  journalEntry: {
    id: string
    entryNumber: string
    bookedOn: string
    description: string
    status: string
  } | null
  allocations: ProfitDistributionAllocation[]
}

export type ProfitDistributionPreview = {
  period: string
  periodStart: string
  periodEnd: string
  daysInPeriod: number
  totalAmount: string
  totalWeight: string
  allocations: Array<{
    memberId: string
    memberCode: string
    memberName: string
    averageBalance: string
    weightedBalance: string
    weightRatio: string
    allocatedAmount: string
  }>
}

export const profitDistributionApi = {
  list(params: { period?: string; page: number; limit: number }, signal?: AbortSignal) {
    return apiClient.get<ProfitDistributionListResponse>('/credit/profit-distributions', {
      query: params,
      signal,
    })
  },
  get(batchId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<ProfitDistributionDetail>>(
      `/credit/profit-distributions/${batchId}`,
      { signal },
    )
  },
  preview(input: { period: string; totalAmount: string }) {
    return apiClient.post<ApiEnvelope<ProfitDistributionPreview>>(
      '/credit/profit-distributions/preview',
      input,
    )
  },
  create(input: { period: string; totalAmount: string; notes?: string }, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<ProfitDistributionDetail>>(
      '/credit/profit-distributions',
      input,
      { idempotencyKey },
    )
  },
}
