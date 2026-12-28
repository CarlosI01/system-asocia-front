import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type MemberStatus =
  | 'pending'
  | 'active'
  | 'warning'
  | 'suspended'
  | 'withdrawn'
  | 'deceased'
  | 'inactivo_liquidado'

export type MemberListItem = {
  id: string
  memberCode: string
  name: string
  givenNames: string
  familyNames: string
  status: MemberStatus
  joinedOn: string
  statusSince: string
  endedOn: string | null
  identityType: string | null
  identityLast4: string | null
  primaryEmail: string | null
  primaryPhone: string | null
  version: number
  createdAt: string
  updatedAt: string
}

export type MemberListResponse = {
  data: MemberListItem[]
  meta: PaginationMeta
  traceId?: string
}

export type MemberDocument = {
  id: string
  documentType: string
  fileId: string
  fileName: string | null
  contentType: string | null
  byteSize: string | null
  classification: string | null
  createdAt: string | null
}

export type MemberCedulaPdf = {
  fileName: string
  storagePath: string
  url: string
  size: string | null
  uploadedAt: string | null
}

export type InitialContributionConfig = {
  label: string
  currency: string
  oneTime: boolean
  totalAmount: string
  insuranceAmount: string
  netAmount: string
}

export type MemberInitialContribution = {
  id: string
  receiptNumber: string
  paymentDate: string
  totalAmount: string
  insuranceAmount: string
  netAmount: string
  method: string
  externalReference: string | null
  createdAt: string | null
}

export type UploadMemberDocumentInput = {
  documentType: string
  fileName: string
  contentType: string
  contentBase64: string
}

export type MemberBeneficiary = {
  fullName: string
  identityNumber: string | null
  relationship: string | null
  phone: string | null
  updatedAt: string | null
}

export type MemberDetail = {
  member: {
    id: string
    associationId: string
    memberCode: string
    joinedOn: string
    status: MemberStatus
    statusSince: string
    endedOn: string | null
    recommendedByMemberId: string | null
    recommendedBy: { memberId: string; memberCode: string; name: string } | null
    isSocio15Septiembre: boolean | null
    representedByMemberId: string | null
    representedBy: {
      memberId: string
      memberCode: string
      name: string
      identityType: string | null
      identityNumber: string | null
      identityLast4: string | null
    } | null
    authorizationAccepted: boolean
    termsAccepted: boolean
    authorizationAcceptedAt: string | null
    version: number
    createdAt: string
    updatedAt: string
  }
  person: {
    id: string
    givenNames: string
    familyNames: string
    name: string
    birthDate: string | null
    birthPlace: string | null
    nationality: string | null
    occupation: string | null
    identityType: string | null
    identityNumber: string | null
    identityLast4: string | null
    addressLine: string | null
    city: string | null
    province: string | null
    createdAt: string
    updatedAt: string
  }
  contacts: Array<{
    id: string
    kind: string
    value: string
    isPrimary: boolean
    verifiedAt: string | null
    createdAt: string
  }>
  membership: {
    monthsAsMember: number
    missedContributions: number
    statusHistoryCount: number
    lastStatusChangeAt: string | null
  }
  financial: {
    savings: {
      accounts: number
      activeAccounts: number
      balance: string
      balances: {
        contributionCertificate: string
        ordinarySavings: string
        voluntaryCreditFund: string
        total: string
        blocked: string
        available: string
      }
      expectedDues: string
      paidDues: string
      pendingAmount: string
      pendingDues: number
      overdueDues: number
    }
    loans: {
      total: number
      active: number
      overdue: number
      /** Créditos aprobados, desembolsados o activos (incluye mora). */
      activeOrApproved: number
      principalOutstanding: string
      interestOutstanding: string
      totalOutstanding: string
      overdueInstallments: number
    }
    insurance: { totalCoverages: number; activeCoverages: number }
  }
  statusHistory: Array<{
    id: string
    fromStatus: string | null
    toStatus: string
    reason: string
    note: string | null
    effectiveOn: string
    contributionMissesAtDecision: number | null
    decidedBy: string | null
    recordedAt: string
  }>
  initialContribution: MemberInitialContribution | null
  documents: MemberDocument[]
  beneficiary: MemberBeneficiary | null
  planillaLuz: MemberDocument | null
  cedulaPdf: MemberCedulaPdf | null
  user: {
    id: string
    username: string
    email: string
    status: string
    mustChangePassword: boolean
  } | null
}

export type MemberSavingsHistoryMovement = {
  id: string
  date: string
  type: string
  amount: string
  netAmount?: string | null
  grossAmount?: string | null
  adminFee?: string | null
  description: string | null
  reference: string | null
}

export type MemberSavingsHistory = {
  summary: {
    initialContributionAmount: string
    initialContributionDate: string | null
    totalSavings: string
    movementsCount: number
  }
  movements: MemberSavingsHistoryMovement[]
}

export type MemberInitialCredentials = {
  username: string
  temporaryPassword: string
  mustChangePassword: true
  loginKind: 'identity' | 'email' | 'memberCode'
}

export type CreateMemberResult = MemberDetail & {
  initialCredentials: MemberInitialCredentials
}

export type MemberListFilters = {
  page: number
  limit: number
  status?: string
  search?: string
  sort: string
}

export const membersApi = {
  list(filters: MemberListFilters, signal?: AbortSignal) {
    return apiClient.get<MemberListResponse>('/members', {
      query: {
        page: filters.page,
        limit: filters.limit,
        status: filters.status,
        search: filters.search,
        sort: filters.sort,
      },
      signal,
    })
  },
  me(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<MemberDetail>>('/members/me', { signal })
  },
  initialContributionConfig(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<InitialContributionConfig>>('/members/initial-contribution-config', {
      signal,
    })
  },
  get(memberId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<MemberDetail>>(`/members/${memberId}`, { signal })
  },
  savingsHistory(memberId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<MemberSavingsHistory>>(
      `/members/${memberId}/savings-history`,
      { signal },
    )
  },
  create(input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreateMemberResult>>('/members', input)
  },
  update(memberId: string, input: Record<string, unknown>) {
    return apiClient.patch<ApiEnvelope<MemberDetail>>(`/members/${memberId}`, input)
  },
  changeStatus(memberId: string, input: Record<string, unknown>) {
    return apiClient.patch<ApiEnvelope<unknown>>(`/members/${memberId}/status`, input)
  },
  resetAccess(memberId: string) {
    return apiClient.post<ApiEnvelope<MemberInitialCredentials>>(`/members/${memberId}/reset-access`)
  },
  uploadDocument(memberId: string, input: UploadMemberDocumentInput) {
    return apiClient.post<ApiEnvelope<MemberDocument>>(`/members/${memberId}/documents`, input)
  },
  async downloadDocument(memberId: string, documentId: string) {
    const response = await apiClient.raw(`/members/${memberId}/documents/${documentId}/download`)
    return response.blob()
  },
  uploadCedulaPdf(memberId: string, file: File) {
    const formData = new FormData()
    formData.append('file', file, file.name)
    return apiClient.post<ApiEnvelope<MemberCedulaPdf>>(`/members/${memberId}/cedula-pdf`, formData)
  },
  uploadPlanillaLuz(memberId: string, file: File) {
    const formData = new FormData()
    formData.append('file', file, file.name)
    return apiClient.post<ApiEnvelope<MemberDocument>>(`/members/${memberId}/planilla-luz`, formData)
  },
  async downloadCedulaPdf(memberId: string, options?: { inline?: boolean }) {
    const response = await apiClient.raw(`/members/${memberId}/cedula-pdf`, {
      query: options?.inline ? { inline: 1 } : undefined,
    })
    return response.blob()
  },
}
