import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type FundListItem = {
  id: string
  code: string
  name: string
  fundKind: string
  currency: string
  restricted: boolean
  active: boolean
  balance: string
  cashBalance: string
  ledgerNet: string
  memberBalance: string | null
  movementCount: number
  lastMovementAt: string | null
  cashAccount: { id: string; name: string; kind: string; ledgerAccountId: string } | null
  accounts: Array<{ id: string; code: string; name: string; accountClass: string; normalSide: string; balance: string }>
}

export type FundsResponse = {
  data: FundListItem[]
  totals: { funds: number; cashBalance: string; memberSavings: string }
  traceId?: string
}

export type TreasurySummary = {
  period: string
  from: string
  to: string
  data: Array<{
    fundId: string
    code: string
    name: string
    currency: string
    restricted: boolean
    openingBalance: string
    inflows: string
    outflows: string
    net: string
    closingBalance: string
    memberBalance: string | null
    movements: number
    closingStatus: string | null
  }>
  totals: {
    openingBalance: string
    inflows: string
    outflows: string
    net: string
    closingBalance: string
    memberSavings: string
  }
}

export type LedgerLine = {
  id: string
  accountId: string
  accountCode: string
  accountName: string
  accountClass: string
  member: { id: string; memberCode: string; name: string } | null
  debit: string
  credit: string
  note: string | null
}

export type Movement = {
  id: string
  entryNumber: string
  bookedOn: string
  description: string
  sourceType: string
  sourceId: string | null
  status: string
  createdAt: string
  postedAt: string | null
  createdBy: string | null
  cashEffect: string
  lines: LedgerLine[]
  fund?: { id: string; code: string; name: string }
}

export type FundMovementsResponse = {
  data: Movement[]
  fund: { id: string; code: string; name: string; currency: string }
  meta: PaginationMeta
  summary: { inflows: string; outflows: string; net: string; movements: number; from: string | null; to: string | null }
  traceId?: string
}

export type LedgerResponse = {
  data: Movement[]
  meta: PaginationMeta
  summary: { debits: string; credits: string; entries: number }
  traceId?: string
}

export const treasuryApi = {
  funds(signal?: AbortSignal) {
    return apiClient.get<FundsResponse>('/funds', { signal })
  },
  summary(period: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<TreasurySummary>>('/treasury/summary', { query: { period }, signal })
  },
  movements(
    fund: string,
    params: { page: number; limit: number; from?: string; to?: string; sourceType?: string },
    signal?: AbortSignal,
  ) {
    return apiClient.get<FundMovementsResponse>(`/funds/${fund}/movements`, { query: params, signal })
  },
  ledger(
    params: {
      page: number
      limit: number
      fund?: string
      from?: string
      to?: string
      sourceType?: string
      memberId?: string
      accountCode?: string
      sort?: string
    },
    signal?: AbortSignal,
  ) {
    return apiClient.get<LedgerResponse>('/ledger/entries', { query: params, signal })
  },
  createMovement(input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<Movement>>('/treasury/movements', input, { idempotencyKey })
  },
}
