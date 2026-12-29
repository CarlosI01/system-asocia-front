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
  maxAmount: string | null
  modalidadPago: string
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
    policyMaximum: string | null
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
  modalidadPago: string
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
  registeredByName?: string | null
  registeredAt: string | null
  fileName?: string | null
  contentType?: string | null
}

export type CreditSignedDocument = CreditApplicationDocument & {
  fileId: string
  url?: string
}

export type CreditSupportDocumentType = 'cedula' | 'planilla_luz'

export type CreditChecklistItem = {
  type: CreditChecklistType
  label: string
  complete: boolean
  document: CreditApplicationDocument | null
}

export type CreditViability = {
  viable: boolean
  reasons: string[]
  memberStatus: string
  joinedOn: string
  monthsAsMember: number
  minMembershipMonths: number
  savingsTotal: string
  hasSavings: boolean
  paidDues: string
  expectedDues: string
  paidDuesCount?: number
  pendingDues: number
  overdueDues: number
  activeLoans: number
  activeOrApprovedLoans: number
  overdueLoans: number
  overdueInstallments: number
}

export type OfficialCreditRequestResult = {
  applicationId: string
  applicationCode: string
  status: string
  memberId: string
  productName: string
  modalidadPago: string
  amount: string
  termMonths: number
  tasaInteresVigente: string
  viability: CreditViability
}

export type CreditDocumentUploadPayload = {
  fileName: string
  contentType: string
  contentBase64: string
}

export type SubmitOfficialCreditRequestInput = {
  memberId: string
  policyId?: string
  productId?: string
  tipoCredito?: string
  amount: string
  termMonths: number
  modalidadPago: 'CAPITAL_MAS_INTERES' | 'SOLO_INTERES'
  purpose: string
  observations?: string
  descripcionPrenda?: string
  /** Renovación obligatoria en cada nueva solicitud. */
  cedula: CreditDocumentUploadPayload
  planillaLuz: CreditDocumentUploadPayload
  solicitudCredito?: CreditDocumentUploadPayload
}

export type CreditSignedDocumentType =
  | 'resolucion_firmada'
  | 'pagare_firmado'
  | 'acta_firmada'

export const CREDIT_SIGNED_DOCUMENT_TYPES: readonly CreditSignedDocumentType[] = [
  'resolucion_firmada',
  'pagare_firmado',
  'acta_firmada',
]

export const CREDIT_SIGNED_DOCUMENT_LABELS: Record<CreditSignedDocumentType, string> = {
  resolucion_firmada: 'Resolución firmada',
  pagare_firmado: 'Pagaré firmado',
  acta_firmada: 'Acta firmada',
}

export type CreditCommitteeAuthorities = {
  presidentaNombre: string
  presidentaCedula: string
  secretariaNombre: string
  secretariaCedula: string
  vocalNombre: string
  vocalCedula: string
  gerenteNombre: string
  gerenteCedula: string
}

export type CreditCommitteeVoteValue = 'A favor' | 'En contra' | 'Ausente'

export type CreditCommitteeVote = {
  nombre: string
  cedula: string
  cargo: string
  voto: CreditCommitteeVoteValue
}

export type CreditCommitteeSession = {
  numeroActa: string
  ciudad: string
  fechaReunion: string | null
  horaInicio: string
  horaFin: string
  gastosAdministrativos: string
  desgravamen: string
  descripcionPrenda: string
  autoridades: CreditCommitteeAuthorities
  votacionComite?: CreditCommitteeVote[]
  tasaInteresAplicada: string | null
  montoAprobado: string
  totalLiquidar: string
  loanNumber: string | null
}

export type MemberSolvency = {
  antiguedadMeses: number
  cumpleAntiguedad: boolean
  ahorroAcumulado: number
  aportesPendientesCount: number
  aportesAlDia: boolean
  multasPendientesCount: number
  multasPendientesTotal: number
  sinMultas: boolean
  creditosActivosCount: number
  saldoDeudaTotal: number
  cuotasVencidasCount: number
  sinMora: boolean
  dictamenAutomatico: 'APTO' | 'CON_OBSERVACIONES'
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
  memberPhone: string | null
  decisions: Array<{
    id: string
    decision: string
    stage: string
    actorRole: string | null
    actorName: string | null
    amountApproved: string | null
    reason: string
    decidedAt: string
  }>
  events: Array<{
    id: string
    fromStatus: string | null
    toStatus: string
    action: string
    actorRole: string | null
    actorName: string | null
    note: string | null
    occurredAt: string
  }>
  documentRequests: Array<{ id: string; documentType: string; note: string | null; status: string; requestedAt: string; fulfilledAt: string | null }>
  documents: CreditApplicationDocument[]
  signedDocument?: CreditSignedDocument | null
  signedDocumentUrl?: string | null
  signedDocuments?: Record<CreditSignedDocumentType, CreditSignedDocument | null>
  signedDocumentsComplete?: boolean
  committeeSession?: CreditCommitteeSession | null
  memberIdentityNumber?: string | null
  descripcionPrenda?: string | null
  checklist: CreditChecklistItem[]
  checklistComplete: boolean
  loan: CreditApplicationLoan | null
  viability?: CreditViability | null
  solvencia?: MemberSolvency | null
  tasaInteresVigente?: string | null
}

export type CreditApplicationLoan = {
  id: string
  loanNumber: string
  status: string
  modalidadPago: string
  tasaInteresAplicada?: string
  disbursedOn: string | null
  maturityOn: string | null
  amortizationMethod: string
  principalOriginal: string
  principalOutstanding: string
  interestOutstanding: string
  totalOutstanding: string
}

export type CreditDecision = {
  id: string
  applicationId?: string
  decision: string
  stage: string
  actorRole: string | null
  actorName: string | null
  amountApproved: string | null
  reason: string
  decidedAt: string | null
}

export type CreditLoanSummary = {
  id: string
  loanNumber: string
  status: string
  modalidadPago?: string
  tasaInteresAplicada?: string
  disbursedOn: string | null
  maturityOn: string | null
  principalOriginal: string
  principalOutstanding: string
  interestOutstanding: string
  totalOutstanding: string
  paidPrincipal?: string
  paidInterest?: string
  totalPaid?: string
  installments?: number
  paidInstallments?: number
  overdueInstallments?: number
}

export type CreditAdminApplication = CreditApplication & {
  memberPhone?: string | null
  committeeDecision?: CreditDecision | null
  decisions?: CreditDecision[]
  signedDocument?: CreditSignedDocument | null
  documents?: CreditApplicationDocument[]
  loan?: CreditLoanSummary | null
  viability?: CreditViability | null
  tasaInteresVigente?: string | null
}

export type CreditAdminApplicationDetail = CreditApplicationDetail & {
  loan?: (CreditApplicationLoan & { paidPrincipal?: string; paidInterest?: string }) | null
}

export type CreditWindowMember = { id: string; memberCode: string; name: string; status: string }

export type CommitteeApplicationsResponse = {
  pendientes: CreditAdminApplication[]
  pendientesFirma: CreditAdminApplication[]
  historial: CreditAdminApplication[]
}

export type ManagementApplicationsResponse = {
  enRevision: CreditAdminApplication[]
  porDesembolsar: CreditAdminApplication[]
  /** Alias histórico de `porDesembolsar`. */
  aprobadas: CreditAdminApplication[]
  desembolsadas: CreditAdminApplication[]
}

export type UploadSignedDocumentInput = {
  documentType?: CreditSignedDocumentType
  fileName: string
  contentType: string
  contentBase64: string
  notes?: string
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
  /** Tasa mensual (%) congelada al crear el crédito desde Configuraciones. */
  tasaInteresAplicada: string
  ratePeriod: string
  rateConvention: string
  amortizationMethod: string
  paymentFrequencyMonths: number
  termMonths: number
  status: string
  modalidadPago: string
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
  paidPayment: string
  pendingPayment: string
  closingPrincipal: string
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
    totalPaid: string
    remainingInterest: string
    remainingPayable: string
    totalPayable: string
  }
  disbursement: {
    id: string
    reference: string | null
    method: string
    amount: string
    destinationMasked: string | null
    status: string
    executedAt: string | null
    entryNumber: string | null
  } | null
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

export type NominaCuota = {
  id: string
  loanId: string
  loanNumber: string
  loanStatus: string
  member: CreditMemberRef
  modalidadPago: string
  tasaInteresAplicada: string
  termMonths: number
  loanPrincipalOutstanding: string
  installmentNo: number
  dueOn: string
  daysUntilDue?: number
  openingPrincipal: string
  plannedPrincipal: string
  plannedInterest: string
  plannedPayment: string
  paidPrincipal: string
  paidInterest: string
  paidPayment: string
  pendingPayment: string
  closingPrincipal: string
  status: string
}

export type NominaMeta = PaginationMeta & {
  pendingAmount: string
  overdueCount: number
  overdueAmount: string
}

export const creditApi = {
  policies(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<CreditPolicy[]>>('/credit/policies', { signal })
  },
  // --------- Flujo administrativo: Comité → Gerencia ---------
  windowMembers(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<CreditWindowMember[]>>('/credit/window/members', { signal })
  },
  submitOfficialRequest(input: SubmitOfficialCreditRequestInput) {
    return apiClient.post<ApiEnvelope<OfficialCreditRequestResult>>(
      '/credit/request-form/applications',
      input,
    )
  },
  committeeApplications(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<CommitteeApplicationsResponse>>('/credit/committee/applications', { signal })
  },
  committeeReview(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditAdminApplicationDetail>>(
      `/credit/applications/${applicationId}/committee-review`,
      input,
    )
  },
  managementApplications(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<ManagementApplicationsResponse>>('/credit/management/applications', { signal })
  },
  managementReview(applicationId: string, input: Record<string, unknown>) {
    return apiClient.post<ApiEnvelope<CreditAdminApplicationDetail>>(
      `/credit/applications/${applicationId}/management-review`,
      input,
    )
  },
  uploadSignedDocument(applicationId: string, input: UploadSignedDocumentInput) {
    return apiClient.post<ApiEnvelope<CreditAdminApplicationDetail>>(
      `/credit/applications/${applicationId}/signed-document`,
      input,
    )
  },
  async applicationDocumentFile(
    applicationId: string,
    documentType: CreditSupportDocumentType,
    download = false,
  ) {
    const response = await apiClient.raw(
      `/credit/applications/${applicationId}/documents/${documentType}`,
      { query: download ? { download: 'true' } : {} },
    )
    const blob = await response.blob()
    return {
      blob,
      contentType:
        response.headers.get('Content-Type') || blob.type || 'application/octet-stream',
    }
  },
  async signedDocumentFile(
    applicationId: string,
    inline = true,
    documentType?: CreditSignedDocumentType,
  ) {
    const response = await apiClient.raw(
      `/credit/applications/${applicationId}/signed-document`,
      { query: { inline: inline ? 1 : 0, type: documentType } },
    )
    const blob = await response.blob()
    return {
      blob,
      contentType: response.headers.get('Content-Type') || blob.type || 'application/octet-stream',
    }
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
  nomina(
    params: { page: number; limit: number; status?: string; loanId?: string; memberId?: string },
    signal?: AbortSignal,
  ) {
    return apiClient.get<{ data: NominaCuota[]; meta: NominaMeta; traceId?: string }>('/credit/nomina', {
      query: params,
      signal,
    })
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
