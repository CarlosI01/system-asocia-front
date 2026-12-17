import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type LiquidationBlocker = { code: string; message: string; field?: string }

export type LiquidationExposureLoan = {
  id: string
  loanNumber: string
  status: string
  totalOutstanding: string
  borrowerCode?: string
  borrowerName?: string
}

export type LiquidationPendingFine = {
  id: string
  meetingTitle: string
  amount: string
  paidAmount: string
  pendingAmount: string
  status: string
  createdAt: string | null
}

export type LiquidationPreview = {
  member: {
    id: string
    memberCode: string
    name: string
    status: string
    joinedOn: string | null
  }
  blockers: LiquidationBlocker[]
  canExecute: boolean
  breakdown: {
    certificates: string
    annualSavingsBase: string
    ordinarySavings: string
    annualSavingsTotal: string
    rendimientos: string
    finesPending: string
    adminExpense: string
    totalHaberes: string
    totalDeductions: string
    netPayable: string
    shortfall: string
  }
  exposures: {
    ownLoans: LiquidationExposureLoan[]
    guarantorLoans: LiquidationExposureLoan[]
  }
  pendingFines: LiquidationPendingFine[]
  formula: { haberes: string[]; deducciones: string[] }
}

export type LiquidationDetail = {
  id: string
  settlementNumber: string
  status: string
  effectiveOn: string
  reason: string
  notes: string | null
  createdAt: string | null
  liquidatedBy: string | null
  association: { displayName: string; legalName: string; currency: string }
  member: {
    id: string
    memberCode: string
    name: string
    joinedOn: string | null
    endedOn: string | null
    identityType: string | null
    identityLast4: string | null
    previousStatus: string
    status: string
  }
  breakdown: {
    certificates: string
    annualSavingsBase: string
    ordinarySavings: string
    annualSavingsTotal: string
    rendimientos: string
    finesPending: string
    finesApplied: string
    adminExpense: string
    adminExpenseApplied: string
    totalHaberes: string
    totalDeductions: string
    netPayable: string
  }
  paymentMethod: string
  externalReference: string | null
  fineIds: string[]
  journalEntries: Array<{ id: string; entryNumber: string | null; fund: string }>
}

export type LiquidationListRow = {
  id: string
  settlementNumber: string
  status: string
  member: { id: string; memberCode: string; name: string }
  effectiveOn: string
  totalHaberes: string
  totalDeductions: string
  netPayable: string
  reason: string
  createdAt: string | null
  liquidatedBy: string | null
}

export const liquidationsApi = {
  list(params: { page: number; limit: number; memberId?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<LiquidationListRow[]> & { meta: PaginationMeta }>('/liquidations', {
      query: params,
      signal,
    })
  },
  preview(memberId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<LiquidationPreview>>(`/liquidations/members/${memberId}/preview`, { signal })
  },
  execute(memberId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<LiquidationDetail>>(`/liquidations/members/${memberId}`, input)
  },
  get(liquidationId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<LiquidationDetail>>(`/liquidations/${liquidationId}`, { signal })
  },
}
