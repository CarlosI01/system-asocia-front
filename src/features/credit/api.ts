import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type CreditPolicySnapshot = {
  id: string
  productId: string
  productCode: string
  productName: string
  version: number
  effectiveFrom: string
  effectiveTo: string | null
  minMembershipMonths: number
  minContributionMonths: number
  contributionLookbackMonths: number
  maxPendingContributionPeriods: number
  maxMissedContributionPeriods: number
  maxActiveLoans: number
  minAmount: string
  maxAmount: string
  minTermMonths: number
  maxTermMonths: number
  interestRatePercent: string
  interestRatePeriod: string
  rateConvention: string
  amortizationMethod: string
  paymentFrequencyMonths: number
  limitBySavings: boolean
  savingsMultiplier: string | null
  limitByPaymentCapacity: boolean
  paymentCapacityRatio: string
  limitByHistory: boolean
  firstCreditLimitRatio: string
  lateHistoryLimitRatio: string
  requireGuarantor: boolean
  allowPrepayment: boolean
  blockIfLoanOverdue: boolean
  requiresSeparateApproval: boolean
  active?: boolean
  description?: string | null
  createdAt?: string
}

export type CreditPolicy = {
  id: string
  code: string
  name: string
  description: string | null
  active: boolean
  createdAt: string
  policy: CreditPolicySnapshot
}

export type CreditSettings = {
  cutoverDate: string
  minimumMonthlyContribution: string | null
  contributionPlan: { id: string; code: string; amount: string; dueDay: number; effectiveFrom: string } | null
  contributionLookbackMonths: number
  minimumContributionMonths: number
  minimumMembershipMonths: number
  activePolicyId: string | null
  activePolicyCode: string | null
}

export type EligibilityReason = { code: string; message: string; field?: string }

export type EligibilityResult = {
  evaluationId: string | null
  eligible: boolean
  cutoffDate: string
  member: { id: string; memberCode: string; name: string; status: string; joinedOn: string }
  policy: CreditPolicySnapshot
  metrics: {
    membershipMonths: number
    paidContributionPeriods: number
    pendingPeriods: number
    countedMisses: number
    activeLoans: number
    totalLoans: number
    overdueLoans: number
    creditHistory: string
    savingsBalance: string
    monthlyIncome: string | null
    monthlyExpenses: string | null
    monthlyDebts: string | null
    monthlyNetCapacity: string | null
    termMonths: number
    periods: number
  }
  limits: {
    policyMaximum: string
    bySavings: string | null
    byCapacity: string | null
    byHistory: string | null
    finalMaximum: string
  }
  requestedAmount: string | null
  reasons: EligibilityReason[]
}

export type CreditMemberRef = { id: string; memberCode: string; name: string; status?: string }

export type CreditApplication = {
  id: string
  applicationCode: string
  member: CreditMemberRef
  policyVersionId: string
  product: { id: string; code: string; name: string }
  amountRequested: string
  termMonths: number
  purpose: string
  monthlyIncome: string | null
  monthlyExpenses: string | null
  monthlyDebts: string | null
  status: string
  recommendedAmount: string | null
  eligibleMaximumSnapshot: string | null
  version: number
  createdAt: string
}

export type CreditChecklistType = 'solicitud_credito' | 'cedula' | 'planilla_luz'

export type CreditApplicationDocument = {
  id: string
  fileId: string | null
  documentType: string
  reviewStatus: string
  reviewedAt: string | null
  reference: string | null
  notes: string | null
  registeredBy: string | null
  registeredAt: string | null
}

export type CreditChecklistItem = {
  type: CreditChecklistType
  label: string
  complete: boolean
  document: CreditApplicationDocument | null
}

export type CreditApplicationDetail = CreditApplication & {
  publicObservations: string | null
  privateObservations: string | null
  submittedAt: string | null
  updatedAt: string
  evaluations: Array<{
    id: string
    cutoffDate: string
    eligible: boolean
    finalMaximum: string | null
    creditHistory: string
    reasons: unknown
    evaluatedAt: string
  }>
  recommendations: Array<{
    id: string
    recommendation: string
    recommendedAmount: string | null
    reason: string
    recommendedAt: string
  }>
  decisions: Array<{
    id: string
    decision: string
    stage?: string
    amountApproved: string | null
    reason: string
    decidedAt: string
  }>
  events: Array<{ id: string; fromStatus: string | null; toStatus: string; action: string; note: string | null; occurredAt: string }>
  documentRequests: Array<{ id: string; documentType: string; note: string | null; status: string; requestedAt: string; fulfilledAt: string | null }>
  documents: CreditApplicationDocument[]
  checklist: CreditChecklistItem[]
  checklistComplete: boolean
}

export type PaymentExtensionRequest = {
  id: string
  loanId: string
  loanNumber: string
  installmentId: string
  installmentNo: number
  dueOn: string
  member: CreditMemberRef
  reason: string
  documentFileId: string | null
  documentReference: string | null
  requestedDueOn: string | null
  status: string
  requestedBy: string | null
  requestedAt: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNote: string | null
}

export type CreditLoan = {
  id: string
  loanNumber: string
  applicationId: string | null
  member: CreditMemberRef
  fund: { id: string; code: string; name: string }
  principalOriginal: string
  principalOutstanding: string
  interestOutstanding: string
  totalOutstanding: string
  interestRatePercent: string
  ratePeriod: string
  rateConvention: string
  amortizationMethod: string
  paymentFrequencyMonths: number
  termMonths: number
  status: string
  disbursedOn: string | null
  createdAt: string
}

export type LoanInstallment = {
  id: string
  scheduleVersion: number
  installmentNo: number
  dueOn: string
  openingPrincipal: string
  plannedPrincipal: string
  plannedInterest: string
  plannedPayment: string
  paidPrincipal: string
  paidInterest: string
  status: string
  daysUntilDue?: number
  extensionRequest?: {
    id: string
    status: string
    reason: string
    requestedDueOn: string | null
    reviewNote: string | null
    requestedAt: string | null
    reviewedAt: string | null
  } | null
}

export type LoanAccrual = {
  id: string
  accrualKind: string
  periodStart: string
  periodEnd: string
  dueOn: string
  openingPrincipal: string
  rateAppliedPercent: string
  accruedAmount: string
  paidAmount: string
  pendingAmount: string
  status: string
  postedEntry: { id: string; entryNumber: string } | null
}

export type LoanDetail = CreditLoan & {
  policyVersionId: string
  disbursementId: string | null
  scheduleVersion: number
  version: number
  maturityOn: string | null
  summary: {
    installments: number
    paidInstallments: number
    overdueInstallments: number
    nextDueOn: string | null
    totalInterest: string
    paidInterest: string
    paidPrincipal: string
  }
  installments: LoanInstallment[]
  accruals: LoanAccrual[]
  receipts: Array<{
    id: string
    receiptNumber: string
    amount: string
    method: string
    medioPago: string
    capital: string
    interest: string
    penalty: string
    receivedOn: string
    status: string
  }>
}

export type CreditListResponse<T> = { data: T[]; meta: PaginationMeta; traceId?: string }

export const creditApi = {
  policies(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<CreditPolicy[]>>('/credit/policies', { signal })
  },
  settings(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<CreditSettings>>('/credit/settings', { signal })
  },
  createPolicy(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<{ productId: string; policy: CreditPolicySnapshot }>>('/credit/policies', input)
  },
  updatePolicy(policyVersionId: string, input: Record<string, unknown>) {
    return apiClient.patch<ApiEnvelope<{ policy: CreditPolicySnapshot }>>(`/credit/policies/${policyVersionId}`, input)
  },
  setPolicyStatus(policyVersionId: string, input: { active: boolean; reason?: string }) {
    return apiClient.patch<ApiEnvelope<{ productId: string; policyId: string; active: boolean }>>(
      `/credit/policies/${policyVersionId}/status`,
      input,
    )
  },
  registerDocument(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/documents`, input)
  },
  committeeDecision(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/committee-decision`, input)
  },
  presidencyDecision(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/presidency-decision`, input)
  },
  extensionRequests(params: { page: number; limit: number; loanId?: string; status?: string }, signal?: AbortSignal) {
    return apiClient.get<CreditListResponse<PaymentExtensionRequest>>('/credit/extension-requests', { query: params, signal })
  },
  createExtensionRequest(loanId: string, installmentId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<PaymentExtensionRequest>>(
      `/loans/${loanId}/installments/${installmentId}/extension-requests`,
      input,
    )
  },
  reviewExtensionRequest(requestId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<PaymentExtensionRequest>>(`/credit/extension-requests/${requestId}/review`, input)
  },
  eligibility(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<EligibilityResult>>('/credit/eligibility/evaluate', input)
  },
  applications(params: { page: number; limit: number; status?: string; memberId?: string }, signal?: AbortSignal) {
    return apiClient.get<CreditListResponse<CreditApplication>>('/credit/applications', { query: params, signal })
  },
  application(applicationId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}`, { signal })
  },
  createApplication(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>('/credit/applications', input)
  },
  submit(applicationId: string) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/submit`)
  },
  requestDocuments(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/request-documents`, input)
  },
  evaluate(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/evaluate`, input)
  },
  recommend(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/recommendation`, input)
  },
  decide(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditApplicationDetail>>(`/credit/applications/${applicationId}/decision`, input)
  },
  disburse(applicationId: string, input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<CreditLoan>>(`/credit/applications/${applicationId}/disburse`, input, { idempotencyKey })
  },
  loans(params: { page: number; limit: number; status?: string; memberId?: string }, signal?: AbortSignal) {
    return apiClient.get<CreditListResponse<CreditLoan>>('/loans', { query: params, signal })
  },
  loan(loanId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<LoanDetail>>(`/loans/${loanId}`, { signal })
  },
  schedule(loanId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<{ loanId: string; loanNumber: string; scheduleVersion: number; data: LoanInstallment[] }>>(
      `/loans/${loanId}/schedule`,
      { signal },
    )
  },
  accruals(loanId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<{ loanId: string; loanNumber: string; data: LoanAccrual[] }>>(`/loans/${loanId}/accruals`, { signal })
  },
  receipts(loanId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<{ loanId: string; loanNumber: string; data: LoanDetail['receipts'] }>>(`/loans/${loanId}/receipts`, { signal })
  },
  simulateAccruals(loanId: string, input: { cutoffDate: string }) {
    return apiClient.post<ApiEnvelope<unknown>>(`/loans/${loanId}/accruals/simulate`, input)
  },
  payLoan(loanId: string, input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<unknown>>(`/loans/${loanId}/payments`, input, { idempotencyKey })
  },
}
