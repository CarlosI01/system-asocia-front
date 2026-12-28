import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { creditApi, type ReceiveCreditWindowApplicationInput } from '@/features/credit/api'
import { useQueryScope } from '@/lib/queryScope'
import { newIdempotencyKey } from '@/lib/idempotency'

export const creditKeys = {
  all: (scope: string) => ['credit', scope] as const,
  policies: (scope: string) => [...creditKeys.all(scope), 'policies'] as const,
  settings: (scope: string) => [...creditKeys.all(scope), 'settings'] as const,
  applications: (scope: string, params: Record<string, unknown>) => [...creditKeys.all(scope), 'applications', params] as const,
  application: (scope: string, id: string) => [...creditKeys.all(scope), 'application', id] as const,
  loans: (scope: string, params: Record<string, unknown>) => [...creditKeys.all(scope), 'loans', params] as const,
  nomina: (scope: string, params: Record<string, unknown>) => [...creditKeys.all(scope), 'nomina', params] as const,
  loan: (scope: string, id: string) => [...creditKeys.all(scope), 'loan', id] as const,
  schedule: (scope: string, id: string) => [...creditKeys.all(scope), 'schedule', id] as const,
  accruals: (scope: string, id: string) => [...creditKeys.all(scope), 'accruals', id] as const,
  receipts: (scope: string, id: string) => [...creditKeys.all(scope), 'receipts', id] as const,
  extensions: (scope: string, params: Record<string, unknown>) => [...creditKeys.all(scope), 'extensions', params] as const,
  windowMembers: (scope: string) => [...creditKeys.all(scope), 'window-members'] as const,
  windowApplications: (scope: string, params: Record<string, unknown>) => [...creditKeys.all(scope), 'window-applications', params] as const,
  committeeApplications: (scope: string) => [...creditKeys.all(scope), 'committee-applications'] as const,
  managementApplications: (scope: string) => [...creditKeys.all(scope), 'management-applications'] as const,
}

export function useCreditWindowMembers() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.windowMembers(scope),
    queryFn: ({ signal }) => creditApi.windowMembers(signal),
    select: (response) => response.data,
  })
}

export function useCreditWindowApplications(params: { page: number; limit: number; status?: string }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.windowApplications(scope, params),
    queryFn: ({ signal }) => creditApi.windowApplications(params, signal),
  })
}

export function useCommitteeApplications() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.committeeApplications(scope),
    queryFn: ({ signal }) => creditApi.committeeApplications(signal),
    select: (response) => response.data,
  })
}

export function useManagementApplications() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.managementApplications(scope),
    queryFn: ({ signal }) => creditApi.managementApplications(signal),
    select: (response) => response.data,
  })
}

export function useReceiveCreditWindowApplication() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: (input: ReceiveCreditWindowApplicationInput) => creditApi.receiveWindowApplication(input),
    onSuccess: invalidate,
  })
}

export function useCommitteeReview() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: ({ applicationId, input }: { applicationId: string; input: Record<string, unknown> }) =>
      creditApi.committeeReview(applicationId, input),
    onSuccess: invalidate,
  })
}

export function useManagementReview() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: ({ applicationId, input }: { applicationId: string; input: Record<string, unknown> }) =>
      creditApi.managementReview(applicationId, input),
    onSuccess: invalidate,
  })
}

export function useCreditPolicies() {
  const scope = useQueryScope()
  return useQuery({ queryKey: creditKeys.policies(scope), queryFn: ({ signal }) => creditApi.policies(signal), select: (response) => response.data })
}

export function useCreditSettings() {
  const scope = useQueryScope()
  return useQuery({ queryKey: creditKeys.settings(scope), queryFn: ({ signal }) => creditApi.settings(signal), select: (response) => response.data })
}

export function useCreditApplications(params: { page: number; limit: number; status?: string; memberId?: string }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.applications(scope, params),
    queryFn: ({ signal }) => creditApi.applications(params, signal),
  })
}

export function useCreditApplication(applicationId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.application(scope, applicationId ?? 'none'),
    queryFn: ({ signal }) => creditApi.application(applicationId!, signal),
    select: (response) => response.data,
    enabled: Boolean(applicationId),
  })
}

export function useCreditLoans(params: { page: number; limit: number; status?: string; memberId?: string }) {
  const scope = useQueryScope()
  return useQuery({ queryKey: creditKeys.loans(scope, params), queryFn: ({ signal }) => creditApi.loans(params, signal) })
}

export function useNominaCuotas(params: {
  page: number
  limit: number
  status?: string
  loanId?: string
  memberId?: string
}) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.nomina(scope, params),
    queryFn: ({ signal }) => creditApi.nomina(params, signal),
  })
}

export function useCreditLoan(loanId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.loan(scope, loanId ?? 'none'),
    queryFn: ({ signal }) => creditApi.loan(loanId!, signal),
    select: (response) => response.data,
    enabled: Boolean(loanId),
  })
}

export function useLoanSchedule(loanId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.schedule(scope, loanId ?? 'none'),
    queryFn: ({ signal }) => creditApi.schedule(loanId!, signal),
    select: (response) => response.data,
    enabled: Boolean(loanId),
  })
}

export function useLoanAccruals(loanId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.accruals(scope, loanId ?? 'none'),
    queryFn: ({ signal }) => creditApi.accruals(loanId!, signal),
    select: (response) => response.data,
    enabled: Boolean(loanId),
  })
}

export function useLoanReceipts(loanId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.receipts(scope, loanId ?? 'none'),
    queryFn: ({ signal }) => creditApi.receipts(loanId!, signal),
    select: (response) => response.data,
    enabled: Boolean(loanId),
  })
}

function useInvalidateCredit() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return () => {
    void client.invalidateQueries({ queryKey: creditKeys.all(scope) })
    void client.invalidateQueries({ queryKey: ['dashboard', scope] })
    void client.invalidateQueries({ queryKey: ['treasury', scope] })
  }
}

export function useCreateCreditPolicy() {
  const invalidate = useInvalidateCredit()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => creditApi.createPolicy(input), onSuccess: invalidate })
}

export function useUpdateCreditPolicy() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: ({ policyVersionId, input }: { policyVersionId: string; input: Record<string, unknown> }) =>
      creditApi.updatePolicy(policyVersionId, input),
    onSuccess: invalidate,
  })
}

export function useSetCreditPolicyStatus() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: ({ policyVersionId, input }: { policyVersionId: string; input: { active: boolean; reason?: string } }) =>
      creditApi.setPolicyStatus(policyVersionId, input),
    onSuccess: invalidate,
  })
}

export function useExtensionRequests(params: { page: number; limit: number; loanId?: string; status?: string }, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: creditKeys.extensions(scope, params),
    queryFn: ({ signal }) => creditApi.extensionRequests(params, signal),
    enabled,
  })
}

export function useCreateExtensionRequest() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: ({ loanId, installmentId, input }: { loanId: string; installmentId: string; input: Record<string, unknown> }) =>
      creditApi.createExtensionRequest(loanId, installmentId, input),
    onSuccess: invalidate,
  })
}

export function useReviewExtensionRequest() {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: ({ requestId, input }: { requestId: string; input: Record<string, unknown> }) =>
      creditApi.reviewExtensionRequest(requestId, input),
    onSuccess: invalidate,
  })
}

export function useEvaluateEligibility() {
  return useMutation({ mutationFn: (input: Record<string, unknown>) => creditApi.eligibility(input) })
}

export function useCreateCreditApplication() {
  const invalidate = useInvalidateCredit()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => creditApi.createApplication(input), onSuccess: invalidate })
}

export function useCreditApplicationAction(applicationId: string) {
  const invalidate = useInvalidateCredit()
  return useMutation<unknown, Error, { type: string; input?: Record<string, unknown> }>({
    mutationFn: (action) => {
      switch (action.type) {
        case 'submit':
          return creditApi.submit(applicationId)
        case 'register-document':
          return creditApi.registerDocument(applicationId, action.input ?? {})
        case 'committee-decision':
          return creditApi.committeeDecision(applicationId, action.input ?? {})
        case 'presidency-decision':
          return creditApi.presidencyDecision(applicationId, action.input ?? {})
        case 'request-documents':
          return creditApi.requestDocuments(applicationId, action.input ?? {})
        case 'evaluate':
          return creditApi.evaluate(applicationId, action.input ?? {})
        case 'recommendation':
          return creditApi.recommend(applicationId, action.input ?? {})
        case 'decision':
          return creditApi.decide(applicationId, action.input ?? {})
        case 'disburse':
          return creditApi.disburse(applicationId, action.input ?? {}, newIdempotencyKey('disbursement'))
        default:
          throw new Error('Acción de solicitud no soportada.')
      }
    },
    onSuccess: invalidate,
  })
}

export function usePayLoan(loanId: string) {
  const invalidate = useInvalidateCredit()
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => creditApi.payLoan(loanId, input, newIdempotencyKey('loan-payment')),
    onSuccess: invalidate,
  })
}

export function useSimulateAccruals(loanId: string) {
  const invalidate = useInvalidateCredit()
  return useMutation({ mutationFn: (input: { cutoffDate: string }) => creditApi.simulateAccruals(loanId, input), onSuccess: invalidate })
}
