import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { insuranceApi } from '@/features/insurance/api'
import { useQueryScope } from '@/lib/queryScope'
import { newIdempotencyKey } from '@/lib/idempotency'

export const insuranceKeys = {
  all: (scope: string) => ['insurance', scope] as const,
  coverages: (scope: string) => [...insuranceKeys.all(scope), 'coverages'] as const,
  policies: (scope: string, params: Record<string, unknown>) => [...insuranceKeys.all(scope), 'policies', params] as const,
  beneficiaries: (scope: string, params: Record<string, unknown>) => [...insuranceKeys.all(scope), 'beneficiaries', params] as const,
  claims: (scope: string, params: Record<string, unknown>) => [...insuranceKeys.all(scope), 'claims', params] as const,
  claim: (scope: string, id: string) => [...insuranceKeys.all(scope), 'claim', id] as const,
}

export function useInsuranceCoverages() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: insuranceKeys.coverages(scope),
    queryFn: ({ signal }) => insuranceApi.coverages({ includeVersions: 'true' }, signal),
    select: (response) => response.data,
  })
}

export function useInsurancePolicies(params: { page: number; limit: number; status?: string; memberId?: string }) {
  const scope = useQueryScope()
  return useQuery({ queryKey: insuranceKeys.policies(scope, params), queryFn: ({ signal }) => insuranceApi.policies(params, signal) })
}

export function useBeneficiaries(params: { memberId?: string; includeInactive?: string }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: insuranceKeys.beneficiaries(scope, params),
    queryFn: ({ signal }) => insuranceApi.beneficiaries(params, signal),
  })
}

export function useInsuranceClaims(params: { page: number; limit: number; status?: string; memberId?: string }) {
  const scope = useQueryScope()
  return useQuery({ queryKey: insuranceKeys.claims(scope, params), queryFn: ({ signal }) => insuranceApi.claims(params, signal) })
}

export function useInsuranceClaim(claimId: string | null) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: insuranceKeys.claim(scope, claimId ?? 'none'),
    queryFn: ({ signal }) => insuranceApi.claim(claimId!, signal),
    select: (response) => response.data,
    enabled: Boolean(claimId),
  })
}

function useInvalidateInsurance() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return () => {
    void client.invalidateQueries({ queryKey: insuranceKeys.all(scope) })
    void client.invalidateQueries({ queryKey: ['dashboard', scope] })
    void client.invalidateQueries({ queryKey: ['treasury', scope] })
  }
}

export function useCreateCoverage() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => insuranceApi.createCoverage(input), onSuccess: invalidate })
}

export function useSetCoverageStatus() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { active: boolean; reason?: string } }) => insuranceApi.setCoverageStatus(id, input), onSuccess: invalidate })
}

export function useCreateInsurancePolicy() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => insuranceApi.createPolicy(input), onSuccess: invalidate })
}

export function useSetPolicyStatus() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: { status: string; reason: string } }) => insuranceApi.setPolicyStatus(id, input), onSuccess: invalidate })
}

export function useCreateBeneficiary() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => insuranceApi.createBeneficiary(input), onSuccess: invalidate })
}

export function useDeleteBeneficiary() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: (beneficiaryId: string) => insuranceApi.deleteBeneficiary(beneficiaryId), onSuccess: invalidate })
}

export function useCreateClaim() {
  const invalidate = useInvalidateInsurance()
  return useMutation({ mutationFn: (input: Record<string, unknown>) => insuranceApi.createClaim(input), onSuccess: invalidate })
}

export function useClaimAction(claimId: string) {
  const invalidate = useInvalidateInsurance()
  return useMutation({
    mutationFn: (action: { type: 'advance' | 'approve' | 'reject' | 'deliver'; input: Record<string, unknown> }) => {
      if (action.type === 'advance') return insuranceApi.advanceClaim(claimId, action.input)
      if (action.type === 'approve') return insuranceApi.approveClaim(claimId, action.input)
      if (action.type === 'reject') return insuranceApi.rejectClaim(claimId, action.input)
      return insuranceApi.deliverClaim(claimId, action.input, newIdempotencyKey('claim-delivery'))
    },
    onSuccess: invalidate,
  })
}
