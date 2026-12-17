import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type InsuranceVersion = {
  id: string
  version: number
  effectiveFrom: string
  effectiveTo: string | null
  premiumMode: string
  paymentTrigger: string
  premiumAmountType: string
  premiumAmount: string
  percentageBase: string | null
  fixedDeathBenefit: string | null
  coverageDurationMonths: number | null
  debtReliefEnabled: boolean
  conditions: Record<string, unknown>
  approvedBy: string | null
  createdAt: string | null
  coverageLimit: string
}

export type InsuranceProgram = {
  id: string
  associationId: string
  fundId: string | null
  fundCode: string | null
  code: string
  name: string
  coverageKind: string
  administratorType: string
  insurerName: string | null
  active: boolean
  createdAt: string | null
  currentVersion: InsuranceVersion | null
  versions?: InsuranceVersion[]
}

export type InsurancePolicy = {
  id: string
  memberId: string
  memberCode: string
  memberName: string
  programVersionId: string
  coverageCode: string
  startsOn: string | null
  endsOn: string | null
  status: string
  createdAt: string | null
  approvedAt: string | null
  program: {
    id: string
    code: string
    name: string
    coverageKind: string
    administratorType: string
    insurerName: string | null
    active: boolean
  }
  version: InsuranceVersion
  coverageLimit: string
  usedCoverage: string
  availableCoverage: string
  vigente: boolean
}

export type Beneficiary = {
  id: string
  memberId: string
  personId: string
  name: string
  givenNames: string
  familyNames: string
  relationship: string
  allocationPercent: string | null
  validFrom: string
  validTo: string | null
  approvedBy: string | null
  reviewStatus: string
  identityType: string | null
  identityLast4: string | null
  identityProtected: boolean
  birthDate: string | null
  createdAt: string | null
}

export type BeneficiarySummary = {
  memberId: string
  count: number
  totalPercentage: string
  complete: boolean
  sensitiveFields: Record<string, string>
} | null

export type InsuranceClaim = {
  id: string
  claimNumber: string
  memberId: string
  memberCode: string
  memberName: string
  coverageId: string
  coverageCode: string
  claimType: string
  occurredOn: string
  reportedOn: string
  requestedAmount: string
  approvedAmount: string | null
  status: string
  reason: string
  createdBy: string | null
  decidedBy: string | null
  decidedAt: string | null
  createdAt: string | null
  program: { id: string; code: string; name: string; coverageKind: string }
  coverageLimit: string
  usedCoverage: string
  availableCoverage: string
  policyVigente: boolean
  statusEvents?: Array<{ id: string; fromStatus: string | null; toStatus: string; note: string | null; occurredAt: string }>
  documents?: Array<{ id: string; fileId: string; documentType: string }>
  payouts?: Array<{ id: string; amount: string; paidOn: string; method: string; receiptId: string | null }>
}

export const insuranceApi = {
  coverages(params: { active?: string; includeVersions?: string } = {}, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<InsuranceProgram[]>>('/insurance/coverages', { query: params, signal })
  },
  createCoverage(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<InsuranceProgram>>('/insurance/coverages', input)
  },
  setCoverageStatus(programId: string, input: { active: boolean; reason?: string }) {
    return apiClient.patch<ApiEnvelope<InsuranceProgram>>(`/insurance/coverages/${programId}/status`, input)
  },
  policies(params: { page: number; limit: number; status?: string; memberId?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<InsurancePolicy[]> & { meta: PaginationMeta }>('/insurance/policies', { query: params, signal })
  },
  createPolicy(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<InsurancePolicy>>('/insurance/policies', input)
  },
  setPolicyStatus(policyId: string, input: { status: string; reason: string }) {
    return apiClient.patch<ApiEnvelope<InsurancePolicy>>(`/insurance/policies/${policyId}/status`, input)
  },
  beneficiaries(params: { memberId?: string; includeInactive?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<Beneficiary[]> & { meta: { summary: BeneficiarySummary } }>('/insurance/beneficiaries', { query: params, signal })
  },
  createBeneficiary(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<Beneficiary>>('/insurance/beneficiaries', input)
  },
  deleteBeneficiary(beneficiaryId: string) {
    return apiClient.delete<ApiEnvelope<Beneficiary>>(`/insurance/beneficiaries/${beneficiaryId}`)
  },
  claims(params: { page: number; limit: number; status?: string; memberId?: string; coverageId?: string }, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<InsuranceClaim[]> & { meta: PaginationMeta }>('/insurance/claims', { query: params, signal })
  },
  claim(claimId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<InsuranceClaim>>(`/insurance/claims/${claimId}`, { signal })
  },
  createClaim(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<InsuranceClaim>>('/insurance/claims', input)
  },
  advanceClaim(claimId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<InsuranceClaim>>(`/insurance/claims/${claimId}/advance`, input)
  },
  approveClaim(claimId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<InsuranceClaim>>(`/insurance/claims/${claimId}/approve`, input)
  },
  rejectClaim(claimId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<InsuranceClaim>>(`/insurance/claims/${claimId}/reject`, input)
  },
  deliverClaim(claimId: string, input: Record<string, unknown>, idempotencyKey: string) {
    return apiClient.post<ApiEnvelope<InsuranceClaim>>(`/insurance/claims/${claimId}/deliver`, input, { idempotencyKey })
  },
}
