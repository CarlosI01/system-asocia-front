import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type SavingsObligation = {
  id: string
  memberId: string
  memberCode: string
  memberName: string
  period: string
  dueOn: string
  expectedAmount: string
  paidAmount: string
  pendingAmount: string
  status: string
  version: number
}

export type SavingsObligationsResponse = {
  data: SavingsObligation[]
  meta: PaginationMeta
  summary: {
    period: string
    expected: string
    paid: string
    pending: string
    total: number
    pendingCount: number
    overdueCount: number
    paidCount: number
  }
  traceId?: string
}

export type MemberSavings = {
  member: { id: string; memberCode: string; name: string; status: string; joinedOn: string }
  plan: {
    id: string
    code: string
    amount: string
    dueDay: number
    graceDays: number
    effectiveFrom: string
    effectiveTo: string | null
    refundable: boolean
    status: string
  } | null
  accounts: Array<{
    id: string
    planId: string | null
    planCode: string | null
    accountType: string
    accountLabel: string
    openedOn: string
    closedOn: string | null
    status: string
  }>
  balance: string
  balances: {
    contributionCertificate: string
    ordinarySavings: string
    voluntaryCreditFund: string
    total: string
    blocked: string
    activeLoanOutstanding: string
    available: {
      contributionCertificate: string
      ordinarySavings: string
      voluntaryCreditFund: string
      total: string
    }
  }
  totals: { contributions: string; withdrawals: string; credits: string; debits: string; entries: number }
  dues: {
    expected: string
    paidAmount: string
    pendingAmount: string
    total: number
    pendingCount: number
    overdueCount: number
    paidCount: number
  }
  adminFees?: {
    collected: string
    spent: string
    available: string
  }
}

export type StatementItem = {
  id: string
  movementType: string
  accountType: string
  amount: string
  signedAmount: string
  runningBalance: string
  valueDate: string
  recognizedAt: string
  note: string | null
  journalEntry: {
    id: string
    entryNumber: string
    bookedOn: string
    description: string
    sourceType: string
    status: string
  } | null
  receipt: {
    id: string
    receiptNumber: string
    status: string
    grossAmount?: string | null
    adminFee?: string | null
  } | null
}

export type StatementResponse = {
  data: StatementItem[]
  meta: PaginationMeta
  summary: {
    openingBalance: string
    periodCredits: string
    periodDebits: string
    closingBalance: string
    movements: number
    /** Cantidad de aportaciones/depósitos registrados en el rango. */
    depositsCount: number
    /** Suma de las aportaciones/depósitos registrados en el rango. */
    depositsTotal: string
    from: string | null
    to: string | null
  }
  traceId?: string
}

export type SavingsAccountType =
  | 'contribution_certificate'
  | 'ordinary_savings'
  | 'voluntary_credit_fund'

export type AccountMovementDirection = 'deposit' | 'withdrawal'

export type VoluntaryWithdrawalType = 'partial' | 'closing'

export type AccountMovementInput = {
  memberId: string
  accountType: SavingsAccountType
  direction: AccountMovementDirection
  amount: string
  method: 'cash' | 'bank_transfer'
  valueDate: string
  period?: string
  externalReference?: string
  note?: string
  withdrawalType?: VoluntaryWithdrawalType
}

export type VoluntaryWithdrawalInput = {
  memberId: string
  amount: string
  method: 'cash' | 'bank_transfer'
  withdrawalType: VoluntaryWithdrawalType
  occurredAt?: string
  externalReference?: string
  note?: string
}

export type VoluntaryWithdrawalMeta = {
  withdrawalType: VoluntaryWithdrawalType
  amount: string
  adminFee?: string
  netPaid?: string
  previousBalance: string
  previousBlocked: string
  previousAvailable: string
  newBalance: string
  newBlocked: string
  newAvailable: string
  receiptNumber: string
  authorizedAt: string
  authorizedBy: {
    id: string | null
    username: string | null
    name: string | null
  }
}

export type ContributionReceipt = {
  id: string
  receiptNumber: string
  paymentKind?: string
  amount: string
  status: string
  method?: string
  medioPago?: string
  capital?: string
  interest?: string
  penalty?: string
  adminFee?: string
  externalReference?: string | null
  receivedOn?: string
  confirmedAt?: string | null
  createdAt?: string
  receivedBy?: string | null
  confirmedBy?: string | null
  authorizedBy?: {
    id: string
    username: string
    name: string | null
  } | null
  authorizedAt?: string | null
  withdrawalType?: VoluntaryWithdrawalType | null
  memberId?: string
  memberCode?: string
  memberName?: string
  member?: { id: string; memberCode: string; name: string }
  fund?: { code: string; name: string; currency: string }
  period?: string
  journalEntry?: {
    id?: string
    entryNumber: string
    bookedOn?: string
    description?: string
    status: string
  } | null
  allocation?: { id: string; appliedAmount: string } | null
  due?: { id?: string; period: string; paidAmount: string; status: string } | null
  savingsEntry?: { id?: string; signedAmount: string } | null
}

export type VoluntaryFundRow = {
  memberId: string
  memberCode: string
  memberName: string
  memberStatus?: string
  contributed: string
  withdrawn: string
  profits: string
  balance: string
  blocked: string
  available: string
  /** Capital pendiente de créditos propios (informativo). */
  ownLoanOutstanding?: string
  /** Capital pendiente de créditos donde el socio es garante (informativo). */
  guarantorLoanOutstanding?: string
  /** Parte del bloqueo que respalda crédito propio. */
  blockedOwn?: string
  /** Parte del bloqueo que respalda créditos de terceros como garante. */
  blockedGuarantor?: string
  firstDepositOn: string | null
  daysInFund: number
  withdrawalEligibleOn?: string | null
  daysUntilWithdrawal?: number
  withdrawalLocked?: boolean
  lastDepositOn: string | null
  lastMovementOn: string | null
}

export type SavingsPolicyParameters = {
  minimumWithdrawalDays: number
  adminExpense: string
  minimumDeposit: string
  attendanceFine: string
  rateValidityYear: number
}

export type VoluntaryFundResponse = {
  data: VoluntaryFundRow[]
  policy?: SavingsPolicyParameters
  summary: {
    members: number
    contributed: string
    withdrawn: string
    profits: string
    balance: string
    blocked: string
    available: string
    blockedOwn?: string
    blockedGuarantor?: string
  }
  traceId?: string
}

export type VoluntaryWithdrawalResponse = ApiEnvelope<ContributionReceipt> & {
  withdrawal: VoluntaryWithdrawalMeta | null
}

export const savingsApi = {
  listObligations(
    params: {
      period?: string
      status?: string
      memberId?: string
      search?: string
      page: number
      limit: number
    },
    signal?: AbortSignal,
  ) {
    return apiClient.get<SavingsObligationsResponse>('/savings/obligations', { query: params, signal })
  },
  memberSavings(memberId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<MemberSavings>>(`/savings/members/${memberId}`, { signal })
  },
  statement(
    memberId: string,
    params: { from?: string; to?: string; accountType?: string; page: number; limit: number },
    signal?: AbortSignal,
  ) {
    return apiClient.get<StatementResponse>(`/savings/members/${memberId}/statement`, {
      query: params,
      signal,
    })
  },
  receipt(receiptId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<ContributionReceipt>>(`/savings/contributions/${receiptId}/receipt`, { signal })
  },
  createContribution(input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<ContributionReceipt>>('/savings/contributions', input, { idempotencyKey })
  },
  createAccountMovement(input: AccountMovementInput, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<ContributionReceipt>>('/savings/account-movements', input, {
      idempotencyKey,
    })
  },
  reverseContribution(receiptId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<ContributionReceipt>>(`/savings/contributions/${receiptId}/reverse`, input)
  },
  voluntaryFund(signal?: AbortSignal) {
    return apiClient.get<VoluntaryFundResponse>('/savings/voluntary-fund', { signal })
  },
  createVoluntaryDeposit(input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<ContributionReceipt>>('/savings/voluntary-deposits', input, { idempotencyKey })
  },
  createVoluntaryWithdrawal(input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<VoluntaryWithdrawalResponse>('/savings/voluntary-withdrawals', input, { idempotencyKey })
  },
  voluntaryWithdrawal(input: VoluntaryWithdrawalInput, idempotencyKey: string) {
    return apiClient.post<VoluntaryWithdrawalResponse>('/savings/voluntary-withdrawals', input, { idempotencyKey })
  },
}
